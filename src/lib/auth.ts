import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { writeAudit } from "@/lib/audit";

import type { Role } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      role: Role;
    };
  }

  interface User {
    role: Role;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    // Last time we refreshed the role from the DB (epoch ms). Used to
    // detect when we should re-fetch instead of hitting the DB on every
    // request.
    roleCheckedAt?: number;
  }
}

// ─── Brute-force protection ─────────────────────────────
// Lock after 10 consecutive failed attempts, for 15 minutes.
const MAX_FAILED_ATTEMPTS = 10;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

// Constant-time dummy hash used when the email doesn't exist, so we spend
// the same ~250 ms on every login attempt regardless of user validity.
// This is a bcrypt hash of a random 64-char string we'll never accept.
const DUMMY_HASH =
  "$2b$10$CwTycUXWue0Thq9StjUM0uJ8.dHw8Gq5S15Q0zXHXqf8sZbGe1kC6";

// Re-validate the user's role from the DB at most this often. Picking a
// short value means role changes (demote/promote) take effect quickly; a
// longer value saves DB round-trips. 2 minutes is a reasonable compromise
// for an internal tool.
const ROLE_REFRESH_INTERVAL_MS = 2 * 60 * 1000;

const useSecureCookies = (process.env.NEXTAUTH_URL ?? "").startsWith("https://");

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  useSecureCookies,
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = String(credentials.email).toLowerCase().trim();
        const password = String(credentials.password);

        // IP-based rate limit: 20 attempts per minute per IP. Per-email
        // lockouts (below) prevent slow-grind attacks against specific
        // accounts; this stops one IP from enumerating many accounts.
        const ip = clientIp(request?.headers ?? new Headers());
        const byIp = rateLimit(`login:ip:${ip}`, {
          limit: 20,
          windowMs: 60 * 1000,
        });
        if (!byIp.allowed) {
          return null;
        }

        // Per-email rate limit: 10 attempts per 5 minutes. Combined with
        // the 10-strikes DB lockout, this stops both fast and slow grinds.
        const byEmail = rateLimit(`login:email:${email}`, {
          limit: 10,
          windowMs: 5 * 60 * 1000,
        });
        if (!byEmail.allowed) {
          return null;
        }

        const user = await prisma.user.findUnique({ where: { email } });

        // Always run bcrypt.compare so we spend the same time whether
        // or not the email exists — defeats user-enumeration via timing.
        const isValid = await bcrypt.compare(
          password,
          user?.passwordHash ?? DUMMY_HASH
        );

        if (!user) return null;

        // Enforce lockout window.
        if (user.lockedUntil && user.lockedUntil > new Date()) {
          return null;
        }

        if (!isValid) {
          const attempts = user.failedLoginAttempts + 1;
          const locked = attempts >= MAX_FAILED_ATTEMPTS;
          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: attempts,
              lockedUntil: locked
                ? new Date(Date.now() + LOCKOUT_DURATION_MS)
                : null,
            },
          });
          if (locked) {
            await writeAudit({
              actorId: user.id,
              action: "auth.lockout",
              subjectType: "User",
              subjectId: user.id,
              details: { attempts },
              ip,
            });
          }
          return null;
        }

        // Successful login — clear any failure counters.
        if (user.failedLoginAttempts > 0 || user.lockedUntil) {
          await prisma.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: 0, lockedUntil: null },
          });
        }
        await writeAudit({
          actorId: user.id,
          action: "auth.login",
          subjectType: "User",
          subjectId: user.id,
          ip,
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // Fresh sign-in — populate from the user the provider returned.
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
        token.roleCheckedAt = Date.now();
        return token;
      }

      // Subsequent requests — periodically re-read the role from the DB
      // so that demoting/promoting a user takes effect quickly and
      // deleted users lose their session on the next refresh.
      if (token.id) {
        const age = Date.now() - (token.roleCheckedAt ?? 0);
        if (age > ROLE_REFRESH_INTERVAL_MS) {
          const fresh = await prisma.user.findUnique({
            where: { id: token.id },
            select: { id: true, role: true },
          });
          if (!fresh) {
            // User was deleted — return null to invalidate the JWT so
            // the next middleware check bounces them to /login.
            return null;
          }
          token.role = fresh.role;
          token.roleCheckedAt = Date.now();
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token.id) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
});
