"use server";

import { prisma } from "@/lib/prisma";
import type { ActionResult, BookingWithAsset, BookingWithRelations } from "@/lib/types";
import type { Booking } from "@prisma/client";
import { requireAdmin, requireUser } from "./_utils";
import { writeAudit } from "@/lib/audit";

// Internal helper: transitions ACTIVE bookings whose endDate < now to COMPLETED.
// Called before any read action that returns bookings, so the UI always shows fresh status.
export async function completeStaleBookings() {
  await prisma.booking.updateMany({
    where: { status: "ACTIVE", endDate: { lt: new Date() } },
    data: { status: "COMPLETED" },
  });
}

export async function createBooking(
  assetId: string,
  startDate: Date,
  endDate: Date,
  eventName: string,
  optionValues?: { categoryOptionId: string; value: string }[]
): Promise<ActionResult<Booking>> {
  try {
    const sessionUser = await requireUser();
    const userId = sessionUser.id;
    const now = new Date();

    // Validation: event name
    const trimmedName = eventName?.trim();
    if (!trimmedName) {
      return { success: false, error: "Event name is required" };
    }
    if (trimmedName.length > 100) {
      return { success: false, error: "Event name must be 100 characters or less" };
    }

    // Validation: dates
    if (startDate >= endDate) {
      return { success: false, error: "Start date must be before end date" };
    }
    if (startDate < now) {
      return { success: false, error: "Start date must be in the future" };
    }

    // Validation: asset exists and is available
    const asset = await prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) {
      return { success: false, error: "Asset not found" };
    }
    if (asset.status !== "AVAILABLE") {
      return {
        success: false,
        error: `Asset is currently ${asset.status.toLowerCase()} and cannot be booked`,
      };
    }

    // Validation: required per-category options.
    // Load active (non-archived) options for this asset's category so we can
    // both enforce required fields and filter the incoming values to only
    // those belonging to the category.
    const activeOptions = await prisma.categoryOption.findMany({
      where: { category: asset.category, archived: false },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    const providedMap = new Map<string, string>();
    for (const entry of optionValues ?? []) {
      providedMap.set(entry.categoryOptionId, entry.value);
    }

    for (const option of activeOptions) {
      if (!option.required) continue;
      const raw = providedMap.get(option.id);
      if (raw === undefined || raw === null || raw.toString().trim() === "") {
        return {
          success: false,
          error: `"${option.label}" is required`,
        };
      }
    }

    // Per-category quota enforcement
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return { success: false, error: "User not found" };
    }

    const categoryBookingsCount = await prisma.booking.count({
      where: {
        userId,
        status: { in: ["ACTIVE", "PENDING"] },
        asset: { category: asset.category },
      },
    });

    const categoryQuotaRow = await prisma.userCategoryQuota.findUnique({
      where: {
        userId_category: { userId, category: asset.category },
      },
    });

    const effectiveQuota =
      categoryQuotaRow?.quota ?? user.activeBookingsQuota;

    // Quota convention: -1 = unlimited, 0 = disabled, N>0 = max concurrent
    if (effectiveQuota !== -1 && categoryBookingsCount >= effectiveQuota) {
      return {
        success: false,
        error: `Quota reached for ${asset.category} (${categoryBookingsCount}/${effectiveQuota}). Cancel an existing booking or ask an admin to raise your quota.`,
      };
    }

    // Availability check: no overlapping ACTIVE/PENDING bookings for this asset
    const overlapping = await prisma.booking.findFirst({
      where: {
        assetId,
        status: { in: ["ACTIVE", "PENDING"] },
        startDate: { lt: endDate },
        endDate: { gt: startDate },
      },
    });

    if (overlapping) {
      return {
        success: false,
        error: "Asset is already booked during the requested time period",
      };
    }

    const booking = await prisma.booking.create({
      data: {
        userId,
        assetId,
        eventName: trimmedName,
        startDate,
        endDate,
        status: "PENDING",
      },
    });

    // Persist option values. Silently drop entries that don't map to an
    // active option for this category, logging them for diagnostics.
    if (optionValues && optionValues.length > 0) {
      const activeIds = new Set(activeOptions.map((o) => o.id));
      const toCreate: {
        bookingId: string;
        categoryOptionId: string;
        value: string;
      }[] = [];
      const ignored: { categoryOptionId: string; value: string }[] = [];

      for (const entry of optionValues) {
        if (activeIds.has(entry.categoryOptionId)) {
          toCreate.push({
            bookingId: booking.id,
            categoryOptionId: entry.categoryOptionId,
            value: entry.value,
          });
        } else {
          ignored.push(entry);
        }
      }

      if (ignored.length > 0) {
        console.warn("createBooking: ignored option values not matching category", {
          bookingId: booking.id,
          category: asset.category,
          ignored,
        });
      }

      if (toCreate.length > 0) {
        await prisma.bookingOptionValue.createMany({ data: toCreate });
      }
    }

    return { success: true, data: booking };
  } catch (error) {
    console.error("createBooking error:", {
      assetId,
      startDate,
      endDate,
      error,
    });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to create booking" };
  }
}

export async function cancelBooking(
  bookingId: string
): Promise<ActionResult<Booking>> {
  try {
    const sessionUser = await requireUser();

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true },
    });

    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Ownership or admin check — admins can cancel anyone's booking, users only their own.
    if (booking.userId !== sessionUser.id && sessionUser.role !== "ADMIN") {
      return { success: false, error: "Not authorized to cancel this booking" };
    }

    if (booking.status === "CANCELLED") {
      return { success: false, error: "Booking is already cancelled" };
    }

    if (booking.status === "COMPLETED") {
      return { success: false, error: "Cannot cancel a completed booking" };
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED" },
    });

    return { success: true, data: updated };
  } catch (error) {
    console.error("cancelBooking error:", { bookingId, error });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to cancel booking" };
  }
}

export async function approveBooking(
  bookingId: string
): Promise<ActionResult<Booking>> {
  try {
    const admin = await requireAdmin();

    const result = await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findUnique({ where: { id: bookingId } });
        if (!booking) {
          return { success: false as const, error: "Booking not found" };
        }
        if (booking.status !== "PENDING") {
          return {
            success: false as const,
            error: `Booking is ${booking.status.toLowerCase()}, only PENDING bookings can be approved`,
          };
        }

        // Re-check availability inside the transaction: no overlapping ACTIVE bookings for this asset
        const overlapping = await tx.booking.findFirst({
          where: {
            assetId: booking.assetId,
            id: { not: bookingId },
            status: "ACTIVE",
            startDate: { lt: booking.endDate },
            endDate: { gt: booking.startDate },
          },
        });

        if (overlapping) {
          return {
            success: false as const,
            error: "Another booking has already been approved for this time period",
          };
        }

        const updated = await tx.booking.update({
          where: { id: bookingId },
          data: { status: "ACTIVE" },
        });

        return { success: true as const, data: updated };
      },
      { isolationLevel: "Serializable" }
    );

    if (result.success) {
      await writeAudit({
        actorId: admin.id,
        action: "booking.approve",
        subjectType: "Booking",
        subjectId: bookingId,
      });
    }
    return result;
  } catch (error) {
    console.error("approveBooking error:", { bookingId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Not authorized to approve bookings" };
      }
    }
    return { success: false, error: "Failed to approve booking" };
  }
}

export async function rejectBooking(
  bookingId: string
): Promise<ActionResult<Booking>> {
  try {
    const admin = await requireAdmin();

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }
    if (booking.status !== "PENDING") {
      return {
        success: false,
        error: `Booking is ${booking.status.toLowerCase()}, only PENDING bookings can be rejected`,
      };
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED" },
    });

    await writeAudit({
      actorId: admin.id,
      action: "booking.reject",
      subjectType: "Booking",
      subjectId: bookingId,
    });

    return { success: true, data: updated };
  } catch (error) {
    console.error("rejectBooking error:", { bookingId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") {
        return { success: false, error: "Not authenticated" };
      }
      if (error.message === "Admin access required") {
        return { success: false, error: "Not authorized to reject bookings" };
      }
    }
    return { success: false, error: "Failed to reject booking" };
  }
}

export async function markBookingShipped(
  bookingId: string,
  shippedAssetId: string,
  note?: string
): Promise<ActionResult<Booking>> {
  try {
    const admin = await requireAdmin();

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { asset: true },
    });
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }
    if (booking.status !== "ACTIVE") {
      return {
        success: false,
        error: `Only active bookings can be shipped (current status: ${booking.status.toLowerCase()})`,
      };
    }

    const shippedAsset = await prisma.asset.findUnique({
      where: { id: shippedAssetId },
    });
    if (!shippedAsset) {
      return { success: false, error: "Shipped asset not found" };
    }
    if (shippedAsset.category !== booking.asset.category) {
      return {
        success: false,
        error: `Shipped asset category (${shippedAsset.category}) does not match booked category (${booking.asset.category})`,
      };
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        shippedAt: new Date(),
        shippedAssetId,
        shippedByUserId: admin.id,
        shipmentNote: note?.trim() || null,
      },
    });

    return { success: true, data: updated };
  } catch (error) {
    console.error("markBookingShipped error:", { bookingId, shippedAssetId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to mark booking shipped" };
  }
}

export async function unmarkBookingShipped(
  bookingId: string
): Promise<ActionResult<Booking>> {
  try {
    await requireAdmin();
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) return { success: false, error: "Booking not found" };
    if (!booking.shippedAt) return { success: false, error: "Booking was not marked shipped" };

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        shippedAt: null,
        shippedAssetId: null,
        shippedByUserId: null,
        shipmentNote: null,
      },
    });
    return { success: true, data: updated };
  } catch (error) {
    console.error("unmarkBookingShipped error:", { bookingId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to unmark shipment" };
  }
}

export async function markBookingReturned(
  bookingId: string,
  returnedAssetId: string,
  note?: string
): Promise<ActionResult<Booking>> {
  try {
    const admin = await requireAdmin();

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { asset: true },
    });
    if (!booking) return { success: false, error: "Booking not found" };
    if (!booking.shippedAt) {
      return {
        success: false,
        error: "Booking hasn't been shipped yet — nothing to return",
      };
    }
    if (!["ACTIVE", "COMPLETED"].includes(booking.status)) {
      return {
        success: false,
        error: `Cannot return a ${booking.status.toLowerCase()} booking`,
      };
    }

    const returnedAsset = await prisma.asset.findUnique({
      where: { id: returnedAssetId },
    });
    if (!returnedAsset) {
      return { success: false, error: "Returned asset not found" };
    }
    if (returnedAsset.category !== booking.asset.category) {
      return {
        success: false,
        error: `Returned asset category (${returnedAsset.category}) does not match booked category (${booking.asset.category})`,
      };
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        returnedAt: new Date(),
        returnedAssetId,
        returnedByUserId: admin.id,
        returnNote: note?.trim() || null,
      },
    });
    return { success: true, data: updated };
  } catch (error) {
    console.error("markBookingReturned error:", { bookingId, returnedAssetId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to mark booking returned" };
  }
}

export async function unmarkBookingReturned(
  bookingId: string
): Promise<ActionResult<Booking>> {
  try {
    await requireAdmin();
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) return { success: false, error: "Booking not found" };
    if (!booking.returnedAt) return { success: false, error: "Booking was not marked returned" };

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        returnedAt: null,
        returnedAssetId: null,
        returnedByUserId: null,
        returnNote: null,
      },
    });
    return { success: true, data: updated };
  } catch (error) {
    console.error("unmarkBookingReturned error:", { bookingId, error });
    if (error instanceof Error) {
      if (error.message === "Not authenticated") return { success: false, error: "Not authenticated" };
      if (error.message === "Admin access required") return { success: false, error: "Admin access required" };
    }
    return { success: false, error: "Failed to unmark return" };
  }
}

export async function confirmBookingReceipt(
  bookingId: string,
  receivedAssetId: string,
  note?: string
): Promise<ActionResult<Booking>> {
  try {
    const sessionUser = await requireUser();

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { asset: true },
    });
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }
    if (booking.userId !== sessionUser.id && sessionUser.role !== "ADMIN") {
      return { success: false, error: "Not authorized to confirm this booking" };
    }
    if (booking.status !== "ACTIVE") {
      return {
        success: false,
        error: `Only active bookings can be confirmed (current status: ${booking.status.toLowerCase()})`,
      };
    }
    if (booking.confirmedAt) {
      return { success: false, error: "This booking has already been confirmed" };
    }

    const receivedAsset = await prisma.asset.findUnique({
      where: { id: receivedAssetId },
    });
    if (!receivedAsset) {
      return { success: false, error: "Received asset not found" };
    }
    if (receivedAsset.category !== booking.asset.category) {
      return {
        success: false,
        error: `Received asset category (${receivedAsset.category}) does not match booked category (${booking.asset.category})`,
      };
    }

    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        confirmedAt: new Date(),
        confirmedAssetId: receivedAssetId,
        confirmationNote: note?.trim() || null,
      },
    });

    return { success: true, data: updated };
  } catch (error) {
    console.error("confirmBookingReceipt error:", { bookingId, receivedAssetId, error });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to confirm booking receipt" };
  }
}

export async function getUserBookings(): Promise<
  ActionResult<BookingWithAsset[]>
> {
  try {
    const sessionUser = await requireUser();
    await completeStaleBookings();

    const bookings = await prisma.booking.findMany({
      where: { userId: sessionUser.id },
      include: {
        asset: true,
        confirmedAsset: true,
        shippedAsset: true,
        optionValues: { include: { categoryOption: true } },
      },
      orderBy: { startDate: "desc" },
    });

    return { success: true, data: bookings };
  } catch (error) {
    console.error("getUserBookings error:", error);
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to fetch bookings" };
  }
}

export async function getBookingById(
  bookingId: string
): Promise<ActionResult<BookingWithRelations>> {
  try {
    const sessionUser = await requireUser();
    await completeStaleBookings();

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        user: true,
        asset: true,
        confirmedAsset: true,
        shippedAsset: true,
        optionValues: { include: { categoryOption: true } },
      },
    });

    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Only the owner or an admin may view the booking.
    if (booking.userId !== sessionUser.id && sessionUser.role !== "ADMIN") {
      return { success: false, error: "Not authorized to view this booking" };
    }

    return { success: true, data: booking };
  } catch (error) {
    console.error("getBookingById error:", { bookingId, error });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to fetch booking" };
  }
}
