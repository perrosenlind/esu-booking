"use server";

import { prisma } from "@/lib/prisma";
import type {
  ActionResult,
  AdminDashboardData,
  BookingFilters,
  BookingWithRelations,
  PackingListEvent,
} from "@/lib/types";
import type { Prisma } from "@prisma/client";
import { completeStaleBookings } from "./booking-actions";
import { requireAdmin } from "./_utils";

export async function getAuditLogs(opts?: {
  limit?: number;
  actorId?: string;
  subjectType?: string;
  subjectId?: string;
}): Promise<
  ActionResult<
    Array<{
      id: string;
      actorId: string | null;
      actorName: string | null;
      action: string;
      subjectType: string | null;
      subjectId: string | null;
      details: string | null;
      ip: string | null;
      createdAt: Date;
    }>
  >
> {
  try {
    await requireAdmin();
    const limit = Math.min(Math.max(opts?.limit ?? 100, 1), 500);

    const rows = await prisma.auditLog.findMany({
      where: {
        actorId: opts?.actorId,
        subjectType: opts?.subjectType,
        subjectId: opts?.subjectId,
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { actor: { select: { name: true } } },
    });

    return {
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        actorId: r.actorId,
        actorName: r.actor?.name ?? null,
        action: r.action,
        subjectType: r.subjectType,
        subjectId: r.subjectId,
        details: r.details,
        ip: r.ip,
        createdAt: r.createdAt,
      })),
    };
  } catch (error) {
    console.error("getAuditLogs error:", error);
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to fetch audit logs" };
  }
}

export async function getAdminDashboardData(): Promise<
  ActionResult<AdminDashboardData>
> {
  try {
    await requireAdmin();
    await completeStaleBookings();

    const [
      totalBookings,
      activeBookings,
      pendingBookings,
      totalAssets,
      totalUsers,
      availableAssets,
      maintenanceAssets,
      retiredAssets,
    ] = await Promise.all([
      prisma.booking.count(),
      prisma.booking.count({ where: { status: "ACTIVE" } }),
      prisma.booking.count({ where: { status: "PENDING" } }),
      prisma.asset.count(),
      prisma.user.count(),
      prisma.asset.count({ where: { status: "AVAILABLE" } }),
      prisma.asset.count({ where: { status: "MAINTENANCE" } }),
      prisma.asset.count({ where: { status: "RETIRED" } }),
    ]);

    return {
      success: true,
      data: {
        totalBookings,
        activeBookings,
        pendingBookings,
        assetsByStatus: [
          { status: "AVAILABLE", count: availableAssets },
          { status: "MAINTENANCE", count: maintenanceAssets },
          { status: "RETIRED", count: retiredAssets },
        ],
        totalAssets,
        totalUsers,
      },
    };
  } catch (error) {
    console.error("getAdminDashboardData error:", error);
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch admin dashboard data" };
  }
}

export async function getCalendarBookings(): Promise<
  ActionResult<BookingWithRelations[]>
> {
  try {
    await requireAdmin();
    await completeStaleBookings();

    const bookings = await prisma.booking.findMany({
      where: { status: { in: ["ACTIVE", "PENDING"] } },
      include: {
        user: true,
        asset: true,
        confirmedAsset: true,
        shippedAsset: true,
        returnedAsset: true,
        optionValues: { include: { categoryOption: true } },
      },
      orderBy: { startDate: "asc" },
    });

    return { success: true, data: bookings };
  } catch (error) {
    console.error("getCalendarBookings error:", error);
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch calendar bookings" };
  }
}

export async function getAllBookings(
  filters?: BookingFilters
): Promise<ActionResult<BookingWithRelations[]>> {
  try {
    await requireAdmin();
    await completeStaleBookings();

    const where: Prisma.BookingWhereInput = {};

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.startDate || filters?.endDate) {
      where.startDate = {};
      if (filters.startDate) {
        where.startDate.gte = filters.startDate;
      }
      if (filters.endDate) {
        where.startDate.lte = filters.endDate;
      }
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        user: true,
        asset: true,
        confirmedAsset: true,
        shippedAsset: true,
        returnedAsset: true,
        optionValues: { include: { categoryOption: true } },
      },
      orderBy: { startDate: "desc" },
    });

    return { success: true, data: bookings };
  } catch (error) {
    console.error("getAllBookings error:", { filters, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch bookings" };
  }
}

export async function getUnpackingList(
  status: "all" | "outstanding" = "all"
): Promise<ActionResult<PackingListEvent[]>> {
  try {
    await requireAdmin();
    await completeStaleBookings();

    // Unpacking is about bookings that were shipped out and need to come back.
    // Include COMPLETED too (bookings whose endDate has passed) so events stay
    // visible while you receive the gear back.
    const bookings = await prisma.booking.findMany({
      where: {
        status: { in: ["ACTIVE", "COMPLETED"] },
        shippedAt: { not: null },
      },
      include: {
        user: true,
        asset: true,
        confirmedAsset: true,
        shippedAsset: true,
        returnedAsset: true,
        optionValues: { include: { categoryOption: true } },
      },
      orderBy: { endDate: "asc" },
    });

    const groups = new Map<string, PackingListEvent>();

    for (const booking of bookings) {
      const key = `${booking.eventName}__${booking.userId}__${booking.startDate.getTime()}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          eventName: booking.eventName,
          startDate: booking.startDate,
          endDate: booking.endDate,
          user: booking.user,
          bookings: [],
          pending: 0,
          active: 0,
          shipped: 0,
          unshippedActive: 0,
          returned: 0,
          unreturnedShipped: 0,
        };
        groups.set(key, group);
      }

      group.bookings.push(booking);
      if (booking.endDate > group.endDate) {
        group.endDate = booking.endDate;
      }

      if (booking.status === "PENDING") group.pending += 1;
      if (booking.status === "ACTIVE") group.active += 1;
      if (booking.shippedAt) group.shipped += 1;
      if (booking.status === "ACTIVE" && !booking.shippedAt) {
        group.unshippedActive += 1;
      }
      if (booking.returnedAt) group.returned += 1;
      if (booking.shippedAt && !booking.returnedAt) {
        group.unreturnedShipped += 1;
      }
    }

    let events = Array.from(groups.values());
    if (status === "outstanding") {
      events = events.filter((event) => event.unreturnedShipped > 0);
    }

    // Sort: events with items still out first (by endDate), then fully returned.
    events.sort((a, b) => {
      const aOut = a.unreturnedShipped > 0 ? 0 : 1;
      const bOut = b.unreturnedShipped > 0 ? 0 : 1;
      if (aOut !== bOut) return aOut - bOut;
      return a.endDate.getTime() - b.endDate.getTime();
    });

    return { success: true, data: events };
  } catch (error) {
    console.error("getUnpackingList error:", { status, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to fetch unpacking list" };
  }
}

export async function getPackingList(
  status: "all" | "unshipped" = "all"
): Promise<ActionResult<PackingListEvent[]>> {
  try {
    await requireAdmin();
    await completeStaleBookings();

    const bookings = await prisma.booking.findMany({
      where: { status: { in: ["ACTIVE", "PENDING"] } },
      include: {
        user: true,
        asset: true,
        confirmedAsset: true,
        shippedAsset: true,
        returnedAsset: true,
        optionValues: { include: { categoryOption: true } },
      },
      orderBy: { startDate: "asc" },
    });

    // Group by eventName + userId + startDate (same event, same owner, same start).
    const groups = new Map<string, PackingListEvent>();

    for (const booking of bookings) {
      const key = `${booking.eventName}__${booking.userId}__${booking.startDate.getTime()}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          eventName: booking.eventName,
          startDate: booking.startDate,
          endDate: booking.endDate,
          user: booking.user,
          bookings: [],
          pending: 0,
          active: 0,
          shipped: 0,
          unshippedActive: 0,
          returned: 0,
          unreturnedShipped: 0,
        };
        groups.set(key, group);
      }

      group.bookings.push(booking);
      if (booking.endDate > group.endDate) {
        group.endDate = booking.endDate;
      }

      if (booking.status === "PENDING") group.pending += 1;
      if (booking.status === "ACTIVE") group.active += 1;
      if (booking.shippedAt) {
        group.shipped += 1;
      }
      if (booking.status === "ACTIVE" && !booking.shippedAt) {
        group.unshippedActive += 1;
      }
      if (booking.returnedAt) {
        group.returned += 1;
      }
      if (booking.shippedAt && !booking.returnedAt) {
        group.unreturnedShipped += 1;
      }
    }

    let events = Array.from(groups.values());
    if (status === "unshipped") {
      events = events.filter((event) => event.unshippedActive > 0);
    }

    events.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

    return { success: true, data: events };
  } catch (error) {
    console.error("getPackingList error:", { status, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Admin access required" };
      }
    }
    return { success: false, error: "Failed to fetch packing list" };
  }
}
