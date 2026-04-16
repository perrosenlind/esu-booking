"use client";

import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import {
  markBookingReturned,
  unmarkBookingReturned,
} from "@/lib/actions/booking-actions";
import type { PackingListEvent } from "@/lib/types";
import type { AssetCategory } from "@prisma/client";

function formatDate(date: Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const CATEGORY_LABEL: Record<AssetCategory, string> = {
  COMPUTER: "Computers",
  CONSOLE: "Consoles",
  NETWORK: "Network",
  CAMERA: "Cameras",
  OTHER: "Other",
};

const CATEGORY_ORDER: Record<AssetCategory, number> = {
  COMPUTER: 0,
  CONSOLE: 1,
  NETWORK: 2,
  CAMERA: 3,
  OTHER: 4,
};

type Booking = PackingListEvent["bookings"][number];

// Rank for sorting within a category bucket: outstanding returns first,
// then already-returned, then non-shipped / edge cases.
function rank(b: Booking): number {
  if (b.shippedAt && !b.returnedAt) return 0;
  if (b.shippedAt && b.returnedAt) return 1;
  return 2;
}

interface LocationGroup {
  location: string;
  categoryGroups: {
    category: AssetCategory;
    bookings: Booking[];
    total: number;
    returned: number;
  }[];
  total: number;
  returned: number;
}

function groupForUnpacking(bookings: Booking[]): LocationGroup[] {
  const byLocation = new Map<string, Map<AssetCategory, Booking[]>>();
  // Only include bookings that were shipped — they're the only ones that need returning.
  const shippedOnly = bookings.filter((b) => b.shippedAt);

  for (const b of shippedOnly) {
    const loc = b.asset.location || "Unspecified location";
    if (!byLocation.has(loc)) byLocation.set(loc, new Map());
    const byCat = byLocation.get(loc)!;
    if (!byCat.has(b.asset.category)) byCat.set(b.asset.category, []);
    byCat.get(b.asset.category)!.push(b);
  }

  const locations = Array.from(byLocation.keys()).sort((a, b) => {
    if (a === "Unspecified location") return 1;
    if (b === "Unspecified location") return -1;
    return a.localeCompare(b);
  });

  return locations.map((loc) => {
    const byCat = byLocation.get(loc)!;
    const categoryGroups = Array.from(byCat.entries())
      .sort(([a], [b]) => CATEGORY_ORDER[a] - CATEGORY_ORDER[b])
      .map(([category, items]) => {
        const sorted = [...items].sort((a, b) => {
          const r = rank(a) - rank(b);
          if (r !== 0) return r;
          return a.asset.name.localeCompare(b.asset.name);
        });
        return {
          category,
          bookings: sorted,
          total: items.length,
          returned: items.filter((b) => b.returnedAt).length,
        };
      });
    const total = categoryGroups.reduce((n, g) => n + g.total, 0);
    const returned = categoryGroups.reduce((n, g) => n + g.returned, 0);
    return { location: loc, categoryGroups, total, returned };
  });
}

function computerSummary(asset: Booking["asset"]): string | null {
  if (asset.category !== "COMPUTER") return null;
  const parts: string[] = [];
  if (asset.graphicsCard) parts.push(asset.graphicsCard);
  if (asset.processor) {
    const cpuShort = asset.processor.replace(/^Intel Core /, "").split(" ")[0];
    parts.push(cpuShort);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function UnpackingList({ events }: { events: PackingListEvent[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const groupedEvents = useMemo(
    () =>
      events.map((event) => ({
        event,
        locationGroups: groupForUnpacking(event.bookings),
      })),
    [events]
  );

  function handleToggleReturned(
    bookingId: string,
    shippedAssetId: string,
    currentlyReturned: boolean
  ) {
    startTransition(async () => {
      const result = currentlyReturned
        ? await unmarkBookingReturned(bookingId)
        : await markBookingReturned(bookingId, shippedAssetId);
      if (!result.success) alert(result.error);
      router.refresh();
    });
  }

  function handleReceiveAll(event: PackingListEvent) {
    const outstanding = event.bookings.filter(
      (b) => b.shippedAt && !b.returnedAt
    );
    if (outstanding.length === 0) return;
    if (!confirm(`Confirm ${outstanding.length} booking(s) as returned?`)) return;

    startTransition(async () => {
      for (const booking of outstanding) {
        const assetId = booking.shippedAssetId ?? booking.assetId;
        const result = await markBookingReturned(booking.id, assetId);
        if (!result.success) {
          alert(`${booking.asset.name}: ${result.error}`);
          break;
        }
      }
      router.refresh();
    });
  }

  if (groupedEvents.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white px-6 py-12 text-center">
        <p className="text-gray-400">No shipped events to unpack.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {groupedEvents.map(({ event, locationGroups }) => {
        const totalShipped = event.shipped;
        const returned = event.returned;
        const hasOutstanding = event.unreturnedShipped > 0;
        const allBack = totalShipped > 0 && event.unreturnedShipped === 0;
        const pct =
          totalShipped > 0 ? Math.round((returned / totalShipped) * 100) : 0;

        return (
          <div
            key={event.key}
            className={`rounded-xl border overflow-hidden transition-colors ${
              allBack
                ? "border-emerald-300 bg-emerald-50/40"
                : "border-gray-200 bg-white"
            }`}
          >
            <div
              className={`sticky top-0 z-10 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b ${
                allBack
                  ? "bg-emerald-50/95 backdrop-blur border-emerald-200"
                  : "bg-white/95 backdrop-blur border-gray-100"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-heading font-bold text-lg text-jet truncate">
                    {event.eventName}
                  </h3>
                  {allBack && (
                    <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      All returned
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-0.5">
                  <span className="font-medium text-jet">{event.user.name}</span>{" "}
                  &middot; {formatDate(event.startDate)} —{" "}
                  {formatDate(event.endDate)}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex flex-col items-end">
                  <span className="text-sm font-semibold text-jet tabular-nums">
                    {returned} / {totalShipped}
                  </span>
                  <span className="text-xs text-gray-400">returned</span>
                </div>
                <div className="w-24 h-2 rounded-full bg-gray-200 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      allBack ? "bg-emerald-500" : "bg-flame"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {hasOutstanding && (
                  <button
                    onClick={() => handleReceiveAll(event)}
                    disabled={isPending}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-flame text-white hover:bg-flame-hover transition-colors disabled:opacity-50"
                  >
                    Receive all
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-gray-100">
              {locationGroups.map((locationGroup) => (
                <section key={locationGroup.location}>
                  <div className="px-5 py-2.5 bg-gray-50/60 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        className="w-4 h-4 text-gray-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                      <span className="text-sm font-semibold text-jet">
                        {locationGroup.location}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500 tabular-nums">
                      {locationGroup.returned} / {locationGroup.total} returned
                    </span>
                  </div>

                  {locationGroup.categoryGroups.map((catGroup) => (
                    <div key={catGroup.category}>
                      <div className="px-5 py-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500 bg-gray-50/30">
                        <span>{CATEGORY_LABEL[catGroup.category]}</span>
                        <span className="text-gray-300">·</span>
                        <span className="tabular-nums text-gray-400 normal-case">
                          {catGroup.returned} / {catGroup.total}
                        </span>
                      </div>

                      <ul>
                        {catGroup.bookings.map((booking) => {
                          const isReturned = !!booking.returnedAt;
                          const shippedAssetName =
                            booking.shippedAsset?.name ?? booking.asset.name;
                          const shippedAssetId =
                            booking.shippedAssetId ?? booking.assetId;
                          const returnedDifferent =
                            isReturned &&
                            booking.returnedAssetId !== shippedAssetId &&
                            !!booking.returnedAsset;
                          const specs = computerSummary(booking.asset);

                          return (
                            <li key={booking.id}>
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleReturned(
                                    booking.id,
                                    shippedAssetId,
                                    isReturned
                                  )
                                }
                                disabled={isPending}
                                className={`w-full text-left px-5 py-3 flex items-center gap-4 border-l-4 transition-colors cursor-pointer ${
                                  isReturned
                                    ? "border-emerald-400 bg-emerald-50/40 hover:bg-emerald-50/70"
                                    : "border-flame/60 hover:bg-flame/5"
                                }`}
                              >
                                <span
                                  className={`shrink-0 flex items-center justify-center w-7 h-7 rounded-md border-2 transition-all ${
                                    isReturned
                                      ? "bg-emerald-500 border-emerald-500"
                                      : "border-gray-300 bg-white"
                                  }`}
                                >
                                  {isReturned && (
                                    <svg
                                      className="w-4 h-4 text-white"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={3}
                                        d="M5 13l4 4L19 7"
                                      />
                                    </svg>
                                  )}
                                </span>

                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`font-semibold text-base truncate ${
                                      isReturned
                                        ? "text-gray-500 line-through decoration-2"
                                        : "text-jet"
                                    }`}
                                  >
                                    {shippedAssetName}
                                  </p>
                                  {specs && !isReturned && (
                                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                                      {specs}
                                    </p>
                                  )}
                                  {booking.asset.serialNumber && (
                                    <p className="text-xs text-gray-400 font-mono truncate">
                                      SN: {booking.asset.serialNumber}
                                    </p>
                                  )}
                                </div>

                                <div className="shrink-0 flex flex-col items-end gap-1">
                                  {returnedDifferent && booking.returnedAsset && (
                                    <span
                                      className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200"
                                      title={`Returned as: ${booking.returnedAsset.name}`}
                                    >
                                      ≠ {booking.returnedAsset.name}
                                    </span>
                                  )}
                                  {booking.status === "COMPLETED" && !isReturned && (
                                    <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
                                      Overdue
                                    </span>
                                  )}
                                </div>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
