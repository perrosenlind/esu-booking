// Shared password-strength validator used by /api/register and
// createUser / resetUserPassword server actions.
//
// Rules:
//   - at least 12 characters
//   - must include at least one letter and one digit
//   - cannot contain the user's email local-part or name (case-insensitive)
//
// These rules reject the most common bad passwords without forcing
// arbitrary complexity (special chars, mixed case). They're tuned for a
// small internal tool — not Wells Fargo.

const MIN_LENGTH = 12;

function normalize(str: string): string {
  return str.toLowerCase().trim();
}

export interface PasswordContext {
  email?: string;
  name?: string;
}

export function validatePassword(
  password: string,
  ctx: PasswordContext = {}
): { ok: true } | { ok: false; error: string } {
  if (typeof password !== "string") {
    return { ok: false, error: "Password is required" };
  }
  if (password.length < MIN_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_LENGTH} characters`,
    };
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return {
      ok: false,
      error: "Password must contain both letters and digits",
    };
  }

  const lower = normalize(password);
  if (ctx.email) {
    const local = normalize(ctx.email).split("@")[0];
    if (local && local.length >= 3 && lower.includes(local)) {
      return {
        ok: false,
        error: "Password must not contain your email address",
      };
    }
  }
  if (ctx.name) {
    const name = normalize(ctx.name);
    if (name && name.length >= 3 && lower.includes(name)) {
      return { ok: false, error: "Password must not contain your name" };
    }
  }

  return { ok: true };
}

// Basic email format check — catches typos but keeps the regex simple.
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}
