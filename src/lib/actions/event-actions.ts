"use server";

import { prisma } from "@/lib/prisma";
import type {
  ActionResult,
  AvailabilitySnapshotEntry,
  EventBookingSummary,
  EventCategoryPick,
  EventCategoryResult,
} from "@/lib/types";
import type { AssetCategory } from "@prisma/client";
import { requireUser } from "./_utils";

// Canonical ordering for all event-wizard category outputs.
const CATEGORY_ORDER: AssetCategory[] = [
  "COMPUTER",
  "CONSOLE",
  "NETWORK",
  "CAMERA",
  "OTHER",
];

export async function getAvailabilitySnapshot(
  startDate: Date,
  endDate: Date
): Promise<ActionResult<AvailabilitySnapshotEntry[]>> {
  try {
    const sessionUser = await requireUser();
    const userId = sessionUser.id;
    const now = new Date();

    if (startDate >= endDate) {
      return { success: false, error: "Start date must be before end date" };
    }
    if (startDate < now) {
      return { success: false, error: "Start date must be in the future" };
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return { success: false, error: "User not found" };
    }

    const quotaRows = await prisma.userCategoryQuota.findMany({
      where: { userId },
    });
    const quotaByCategory = new Map(
      quotaRows.map((row) => [row.category, row.quota] as const)
    );

    // Which categories are disabled for the wizard entirely.
    const settings = await prisma.categorySetting.findMany();
    const disabledCategories = new Set(
      settings.filter((s) => !s.wizardEnabled).map((s) => s.category)
    );

    const entries: AvailabilitySnapshotEntry[] = [];

    for (const category of CATEGORY_ORDER) {
      if (disabledCategories.has(category)) continue;

      const totalInCategory = await prisma.asset.count({
        where: { category, status: "AVAILABLE", wizardEligible: true },
      });

      // Assets with an overlapping ACTIVE/PENDING booking in the requested window.
      const overlappingAssets = await prisma.asset.findMany({
        where: {
          category,
          status: "AVAILABLE",
          wizardEligible: true,
          bookings: {
            some: {
              status: { in: ["ACTIVE", "PENDING"] },
              startDate: { lt: endDate },
              endDate: { gt: startDate },
            },
          },
        },
        select: { id: true },
      });

      const available = Math.max(0, totalInCategory - overlappingAssets.length);

      const userCategoryUsed = await prisma.booking.count({
        where: {
          userId,
          status: { in: ["ACTIVE", "PENDING"] },
          asset: { category },
        },
      });

      const rowQuota = quotaByCategory.get(category);
      const effectiveQuota =
        rowQuota !== undefined ? rowQuota : user.activeBookingsQuota;

      const quotaRemaining =
        effectiveQuota === -1
          ? null
          : Math.max(0, effectiveQuota - userCategoryUsed);

      entries.push({
        category,
        totalInCategory,
        available,
        quotaRemaining,
      });
    }

    return { success: true, data: entries };
  } catch (error) {
    console.error("getAvailabilitySnapshot error:", {
      startDate,
      endDate,
      error,
    });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to fetch availability snapshot" };
  }
}

export async function bookEventAssets(input: {
  eventName: string;
  startDate: Date;
  endDate: Date;
  preferredLocation?: string;
  picks: EventCategoryPick[];
}): Promise<ActionResult<EventBookingSummary>> {
  const { eventName, startDate, endDate, preferredLocation, picks } = input;

  try {
    const sessionUser = await requireUser();
    const userId = sessionUser.id;
    const now = new Date();

    const trimmedName = eventName?.trim();
    if (!trimmedName) {
      return { success: false, error: "Event name is required" };
    }
    if (trimmedName.length > 100) {
      return {
        success: false,
        error: "Event name must be 100 characters or less",
      };
    }

    if (startDate >= endDate) {
      return { success: false, error: "Start date must be before end date" };
    }
    if (startDate < now) {
      return { success: false, error: "Start date must be in the future" };
    }

    if (!Array.isArray(picks)) {
      return { success: false, error: "Picks must be an array" };
    }
    for (const pick of picks) {
      if (!Number.isFinite(pick.count) || pick.count < 0) {
        return {
          success: false,
          error: `Invalid count for category ${pick.category}`,
        };
      }
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return { success: false, error: "User not found" };
    }

    return await prisma.$transaction(
      async (tx) => {
        const results: EventCategoryResult[] = [];
        const bookingIds: string[] = [];

        // Pre-load the user's per-category quotas once.
        const quotaRows = await tx.userCategoryQuota.findMany({
          where: { userId },
        });
        const quotaByCategory = new Map(
          quotaRows.map((row) => [row.category, row.quota] as const)
        );

        // Wizard-disabled categories are rejected outright.
        const settings = await tx.categorySetting.findMany();
        const disabledCategories = new Set(
          settings.filter((s) => !s.wizardEnabled).map((s) => s.category)
        );

        // Process picks in canonical category order for deterministic output.
        const picksByCategory = new Map<AssetCategory, EventCategoryPick>();
        for (const pick of picks) {
          picksByCategory.set(pick.category, pick);
        }

        for (const category of CATEGORY_ORDER) {
          const pick = picksByCategory.get(category);
          if (!pick || pick.count <= 0) continue;

          if (disabledCategories.has(category)) {
            results.push({
              category,
              requested: pick.count,
              assigned: 0,
              assetNames: [],
              shortfall: pick.count,
              reason: "Category disabled for wizard bookings",
            });
            continue;
          }

          const requested = pick.count;

          // Active options for validation + filtering of incoming option values.
          const activeOptions = await tx.categoryOption.findMany({
            where: { category, archived: false },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          });

          const providedMap = new Map<string, string>();
          for (const entry of pick.optionValues ?? []) {
            providedMap.set(entry.categoryOptionId, entry.value);
          }

          // Enforce required options up-front — fail fast before creating
          // partial bookings for this category.
          const missingRequired = activeOptions.find(
            (opt) =>
              opt.required &&
              (providedMap.get(opt.id) === undefined ||
                providedMap.get(opt.id)?.toString().trim() === "")
          );
          if (missingRequired) {
            return {
              success: false as const,
              error: `"${missingRequired.label}" is required for ${category}`,
            };
          }

          // Quota computation.
          const rowQuota = quotaByCategory.get(category);
          const effectiveQuota =
            rowQuota !== undefined ? rowQuota : user.activeBookingsQuota;

          const currentUsed = await tx.booking.count({
            where: {
              userId,
              status: { in: ["ACTIVE", "PENDING"] },
              asset: { category },
            },
          });

          let allowedByQuota = requested;
          let quotaShortfall = 0;
          if (effectiveQuota !== -1) {
            const remaining = Math.max(0, effectiveQuota - currentUsed);
            if (remaining < requested) {
              allowedByQuota = remaining;
              quotaShortfall = requested - remaining;
            }
          }

          if (allowedByQuota === 0) {
            results.push({
              category,
              requested,
              assigned: 0,
              assetNames: [],
              shortfall: quotaShortfall,
              reason: quotaShortfall > 0 ? "Quota limit" : undefined,
            });
            continue;
          }

          // Candidate assets: AVAILABLE, no overlapping ACTIVE/PENDING booking
          // in the requested window. Prefer preferredLocation first, then name.
          const candidates = await tx.asset.findMany({
            where: {
              category,
              status: "AVAILABLE",
              wizardEligible: true,
              bookings: {
                none: {
                  status: { in: ["ACTIVE", "PENDING"] },
                  startDate: { lt: endDate },
                  endDate: { gt: startDate },
                },
              },
            },
            orderBy: { name: "asc" },
          });

          const sortedCandidates = preferredLocation
            ? [...candidates].sort((a, b) => {
                const aMatch = a.location === preferredLocation ? 0 : 1;
                const bMatch = b.location === preferredLocation ? 0 : 1;
                if (aMatch !== bMatch) return aMatch - bMatch;
                return a.name.localeCompare(b.name);
              })
            : candidates;

          const selected = sortedCandidates.slice(0, allowedByQuota);
          const availabilityShortfall = allowedByQuota - selected.length;
          const totalShortfall = quotaShortfall + availabilityShortfall;

          let reason: string | undefined;
          if (quotaShortfall > 0 && availabilityShortfall > 0) {
            reason = "Quota limit and insufficient availability";
          } else if (quotaShortfall > 0) {
            reason = "Quota limit";
          } else if (availabilityShortfall > 0) {
            reason = "Insufficient availability";
          }

          const activeIds = new Set(activeOptions.map((o) => o.id));
          const optionValuesToCreate = (pick.optionValues ?? []).filter(
            (entry) => activeIds.has(entry.categoryOptionId)
          );

          const assetNames: string[] = [];
          for (const asset of selected) {
            const booking = await tx.booking.create({
              data: {
                userId,
                assetId: asset.id,
                eventName: trimmedName,
                startDate,
                endDate,
                status: "PENDING",
              },
            });
            bookingIds.push(booking.id);
            assetNames.push(asset.name);

            if (optionValuesToCreate.length > 0) {
              await tx.bookingOptionValue.createMany({
                data: optionValuesToCreate.map((entry) => ({
                  bookingId: booking.id,
                  categoryOptionId: entry.categoryOptionId,
                  value: entry.value,
                })),
              });
            }
          }

          results.push({
            category,
            requested,
            assigned: selected.length,
            assetNames,
            shortfall: totalShortfall,
            reason,
          });
        }

        const totalRequested = results.reduce(
          (sum, r) => sum + r.requested,
          0
        );
        const totalAssigned = results.reduce((sum, r) => sum + r.assigned, 0);

        const summary: EventBookingSummary = {
          eventName: trimmedName,
          startDate,
          endDate,
          results,
          totalRequested,
          totalAssigned,
          bookingIds,
        };

        return { success: true as const, data: summary };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    console.error("bookEventAssets error:", {
      eventName,
      startDate,
      endDate,
      preferredLocation,
      error,
    });
    if (error instanceof Error && error.message === "Not authenticated") {
      return { success: false, error: "Not authenticated" };
    }
    return { success: false, error: "Failed to book event assets" };
  }
}

