"use server";

import { prisma } from "@/lib/prisma";
import type {
  ActionResult,
  CategoryUsage,
  UserDashboardData,
  UserWithQuotas,
} from "@/lib/types";
import { completeStaleBookings } from "./booking-actions";
import { requireAdmin, requireUser } from "./_utils";
import {
  AssetCategory,
  type Asset,
  type Booking,
  type Role,
  type User,
  type UserCategoryQuota,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { validatePassword, normalizeEmail } from "@/lib/password";
import { writeAudit } from "@/lib/audit";

const ALL_CATEGORIES: AssetCategory[] = [
  AssetCategory.COMPUTER,
  AssetCategory.CONSOLE,
  AssetCategory.NETWORK,
  AssetCategory.CAMERA,
  AssetCategory.OTHER,
];

export async function getUsers(): Promise<ActionResult<UserWithQuotas[]>> {
  try {
    await requireAdmin();

    const users = await prisma.user.findMany({
      include: {
        _count: { select: { bookings: true } },
        categoryQuotas: true,
      },
      orderBy: { name: "asc" },
    });

    return { success: true, data: users };
  } catch (error) {
    console.error("getUsers error:", error);
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch users" };
  }
}

export async function setUserCategoryQuota(
  userId: string,
  category: AssetCategory,
  quota: number
): Promise<ActionResult<UserCategoryQuota>> {
  try {
    await requireAdmin();

    if (!Number.isInteger(quota) || quota < -1) {
      return { success: false, error: "Quota must be an integer (-1 for unlimited, 0 for disabled, N for cap)" };
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return { success: false, error: "User not found" };
    }

    const row = await prisma.userCategoryQuota.upsert({
      where: { userId_category: { userId, category } },
      update: { quota },
      create: { userId, category, quota },
    });

    return { success: true, data: row };
  } catch (error) {
    console.error("setUserCategoryQuota error:", { userId, category, quota, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to update category quota" };
  }
}

export async function updateUserQuota(
  userId: string,
  newQuota: number
): Promise<ActionResult<{ id: string; activeBookingsQuota: number }>> {
  try {
    await requireAdmin();

    if (!Number.isInteger(newQuota) || newQuota < -1) {
      return { success: false, error: "Quota must be an integer (-1 for unlimited, 0 for disabled, N for cap)" };
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return { success: false, error: "User not found" };
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { activeBookingsQuota: newQuota },
      select: { id: true, activeBookingsQuota: true },
    });

    return { success: true, data: updated };
  } catch (error) {
    console.error("updateUserQuota error:", { userId, newQuota, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to update user quota" };
  }
}

export async function createUser(
  data: { name: string; email: string; password: string; role: Role; quota: number }
): Promise<ActionResult<User>> {
  try {
    const admin = await requireAdmin();

    const name = data.name?.trim() ?? "";
    const email = normalizeEmail(data.email);
    if (!name || !email || !data.password) {
      return { success: false, error: "Name, valid email, and password are required" };
    }
    if (name.length > 100) {
      return { success: false, error: "Name too long" };
    }
    const pw = validatePassword(data.password, { email, name });
    if (!pw.ok) return { success: false, error: pw.error };
    if (!Number.isInteger(data.quota) || data.quota < -1) {
      return { success: false, error: "Quota must be an integer (-1 for unlimited, 0 for disabled, N for cap)" };
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return { success: false, error: "An account with this email already exists" };
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: data.role,
        activeBookingsQuota: data.quota,
        categoryQuotas: {
          create: ALL_CATEGORIES.map((category) => ({
            category,
            quota: data.quota,
          })),
        },
      },
    });

    await writeAudit({
      actorId: admin.id,
      action: "user.create",
      subjectType: "User",
      subjectId: user.id,
      details: { email: user.email, role: user.role, quota: data.quota },
    });

    return { success: true, data: user };
  } catch (error) {
    console.error("createUser error:", error);
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to create user" };
  }
}

export async function updateUserRole(
  userId: string,
  newRole: Role
): Promise<ActionResult<{ id: string; role: Role }>> {
  try {
    const sessionUser = await requireAdmin();

    if (userId === sessionUser.id && newRole !== "ADMIN") {
      return { success: false, error: "Cannot demote yourself" };
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return { success: false, error: "User not found" };

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role: newRole },
      select: { id: true, role: true },
    });

    await writeAudit({
      actorId: sessionUser.id,
      action: "user.role_change",
      subjectType: "User",
      subjectId: userId,
      details: { from: user.role, to: newRole },
    });

    return { success: true, data: updated };
  } catch (error) {
    console.error("updateUserRole error:", { userId, newRole, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to update user role" };
  }
}

export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<ActionResult<void>> {
  try {
    const admin = await requireAdmin();

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return { success: false, error: "User not found" };

    const pw = validatePassword(newPassword, {
      email: user.email,
      name: user.name,
    });
    if (!pw.ok) return { success: false, error: pw.error };

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: userId },
      // Reset lockout counters as a side-effect of password reset.
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });

    await writeAudit({
      actorId: admin.id,
      action: "user.password_reset",
      subjectType: "User",
      subjectId: userId,
    });

    return { success: true, data: undefined };
  } catch (error) {
    console.error("resetUserPassword error:", { userId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to reset password" };
  }
}

export async function deleteUser(userId: string): Promise<ActionResult<void>> {
  try {
    const sessionUser = await requireAdmin();

    if (userId === sessionUser.id) {
      return { success: false, error: "Cannot delete yourself" };
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return { success: false, error: "User not found" };

    // Block deletion if user has any non-cancelled bookings
    const activeBookingCount = await prisma.booking.count({
      where: {
        userId,
        status: { in: ["PENDING", "ACTIVE"] },
      },
    });

    if (activeBookingCount > 0) {
      return {
        success: false,
        error: `User has ${activeBookingCount} active/pending booking${activeBookingCount === 1 ? "" : "s"}. Cancel them first.`,
      };
    }

    await prisma.user.delete({ where: { id: userId } });
    await writeAudit({
      actorId: sessionUser.id,
      action: "user.delete",
      subjectType: "User",
      subjectId: userId,
      details: { email: user.email },
    });
    return { success: true, data: undefined };
  } catch (error) {
    console.error("deleteUser error:", { userId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to delete user" };
  }
}

export async function getUserHistory(
  userId: string
): Promise<
  ActionResult<{
    user: User;
    bookings: (Booking & { asset: Asset })[];
    stats: {
      total: number;
      active: number;
      pending: number;
      completed: number;
      cancelled: number;
    };
  }>
> {
  try {
    await requireAdmin();

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return { success: false, error: "User not found" };
    }

    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: { asset: true },
      orderBy: { startDate: "desc" },
    });

    const stats = {
      total: bookings.length,
      active: bookings.filter((b) => b.status === "ACTIVE").length,
      pending: bookings.filter((b) => b.status === "PENDING").length,
      completed: bookings.filter((b) => b.status === "COMPLETED").length,
      cancelled: bookings.filter((b) => b.status === "CANCELLED").length,
    };

    return { success: true, data: { user, bookings, stats } };
  } catch (error) {
    console.error("getUserHistory error:", { userId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch user history" };
  }
}

export async function getUserDashboardData(): Promise<
  ActionResult<UserDashboardData>
> {
  try {
    const sessionUser = await requireUser();
    await completeStaleBookings();

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      include: { categoryQuotas: true },
    });
    if (!user) {
      return { success: false, error: "User not found" };
    }

    const activeBookings = await prisma.booking.findMany({
      where: {
        userId: sessionUser.id,
        status: { in: ["ACTIVE", "PENDING"] },
      },
      include: { asset: true },
      orderBy: { startDate: "asc" },
    });

    const quotaByCategory = new Map<AssetCategory, number>(
      user.categoryQuotas.map((q) => [q.category, q.quota])
    );

    const usedByCategory = new Map<AssetCategory, number>();
    for (const booking of activeBookings) {
      const cat = booking.asset.category;
      usedByCategory.set(cat, (usedByCategory.get(cat) ?? 0) + 1);
    }

    const categoryUsage: CategoryUsage[] = ALL_CATEGORIES.map((category) => ({
      category,
      used: usedByCategory.get(category) ?? 0,
      quota: quotaByCategory.get(category) ?? user.activeBookingsQuota,
    }));

    // Strip the categoryQuotas relation so returned user matches the User type.
    const { categoryQuotas: _categoryQuotas, ...plainUser } = user;
    void _categoryQuotas;

    return {
      success: true,
      data: {
        user: plainUser,
        categoryUsage,
        totalActive: activeBookings.length,
        activeBookings,
      },
    };
  } catch (error) {
    console.error("getUserDashboardData error:", error);
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to fetch dashboard data" };
  }
}
