"use client";

import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import {
  markBookingShipped,
  unmarkBookingShipped,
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

const CATEGORY_ICON: Record<AssetCategory, React.ReactNode> = {
  COMPUTER: (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M4 6h16v10H4zM2 20h20" />
    </svg>
  ),
  CONSOLE: (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M7 11h2m-1-1v2M14 10h.01M17 13h.01M8 19a5 5 0 01-5-5V9a3 3 0 013-3h14a3 3 0 013 3v5a5 5 0 01-5 5l-2-2h-6l-2 2z" />
    </svg>
  ),
  NETWORK: (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
    </svg>
  ),
  CAMERA: (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z M12 17a4 4 0 100-8 4 4 0 000 8z" />
    </svg>
  ),
  OTHER: (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
    </svg>
  ),
};

type Booking = PackingListEvent["bookings"][number];

interface LocationGroup {
  location: string;
  categoryGroups: {
    category: AssetCategory;
    bookings: Booking[];
    total: number;
    shipped: number;
  }[];
  total: number;
  shipped: number;
}

function groupForPacking(bookings: Booking[]): LocationGroup[] {
  const byLocation = new Map<string, Map<AssetCategory, Booking[]>>();
  for (const b of bookings) {
    const loc = b.asset.location || "Unspecified location";
    if (!byLocation.has(loc)) byLocation.set(loc, new Map());
    const byCat = byLocation.get(loc)!;
    if (!byCat.has(b.asset.category)) byCat.set(b.asset.category, []);
    byCat.get(b.asset.category)!.push(b);
  }

  // Sort within a category bucket: unshipped ACTIVE first, then others.
  function rank(b: Booking) {
    if (b.status === "ACTIVE" && !b.shippedAt) return 0;
    if (b.status === "ACTIVE" && b.shippedAt) return 1;
    if (b.status === "PENDING") return 2;
    return 3;
  }

  const result: LocationGroup[] = [];
  const locations = Array.from(byLocation.keys()).sort((a, b) => {
    if (a === "Unspecified location") return 1;
    if (b === "Unspecified location") return -1;
    return a.localeCompare(b);
  });

  for (const loc of locations) {
    const byCat = byLocation.get(loc)!;
    const categoryGroups = Array.from(byCat.entries())
      .sort(([a], [b]) => CATEGORY_ORDER[a] - CATEGORY_ORDER[b])
      .map(([category, items]) => {
        const sorted = [...items].sort((a, b) => {
          const r = rank(a) - rank(b);
          if (r !== 0) return r;
          return a.asset.name.localeCompare(b.asset.name);
        });
        const total = items.filter((b) => b.status === "ACTIVE").length;
        const shipped = items.filter((b) => b.shippedAt).length;
        return { category, bookings: sorted, total, shipped };
      });

    const total = categoryGroups.reduce((n, g) => n + g.total, 0);
    const shipped = categoryGroups.reduce((n, g) => n + g.shipped, 0);
    result.push({ location: loc, categoryGroups, total, shipped });
  }

  return result;
}

// Pull a compact one-liner of visible specs for a COMPUTER asset.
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

export function PackingList({ events }: { events: PackingListEvent[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const groupedEvents = useMemo(
    () =>
      events.map((event) => ({
        event,
        locationGroups: groupForPacking(event.bookings),
      })),
    [events]
  );

  function handleToggleShipped(
    bookingId: string,
    assetId: string,
    currentlyShipped: boolean
  ) {
    startTransition(async () => {
      const result = currentlyShipped
        ? await unmarkBookingShipped(bookingId)
        : await markBookingShipped(bookingId, assetId);
      if (!result.success) alert(result.error);
      router.refresh();
    });
  }

  function handleMarkAll(event: PackingListEvent) {
    const unshipped = event.bookings.filter(
      (b) => b.status === "ACTIVE" && !b.shippedAt
    );
    if (unshipped.length === 0) return;
    if (!confirm(`Mark ${unshipped.length} booking(s) as shipped?`)) return;

    startTransition(async () => {
      for (const booking of unshipped) {
        const result = await markBookingShipped(booking.id, booking.assetId);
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
        <p className="text-gray-400">No events to show.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {groupedEvents.map(({ event, locationGroups }) => {
        const totalActive = event.active;
        const shipped = event.shipped;
        const hasUnshipped = event.unshippedActive > 0;
        const allDone = totalActive > 0 && event.unshippedActive === 0;
        const pct =
          totalActive > 0 ? Math.round((shipped / totalActive) * 100) : 0;

        return (
          <div
            key={event.key}
            className={`rounded-xl border overflow-hidden transition-colors ${
              allDone
                ? "border-emerald-300 bg-emerald-50/40"
                : "border-gray-200 bg-white"
            }`}
          >
            {/* Event header — sticky within this card */}
            <div
              className={`sticky top-0 z-10 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b ${
                allDone
                  ? "bg-emerald-50/95 backdrop-blur border-emerald-200"
                  : "bg-white/95 backdrop-blur border-gray-100"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-heading font-bold text-lg text-jet truncate">
                    {event.eventName}
                  </h3>
                  {allDone && (
                    <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      All shipped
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
                    {shipped} / {totalActive}
                  </span>
                  <span className="text-xs text-gray-400">packed</span>
                </div>
                <div className="w-24 h-2 rounded-full bg-gray-200 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      allDone ? "bg-emerald-500" : "bg-flame"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {hasUnshipped && (
                  <button
                    onClick={() => handleMarkAll(event)}
                    disabled={isPending}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-flame text-white hover:bg-flame-hover transition-colors disabled:opacity-50"
                  >
                    Pack all
                  </button>
                )}
              </div>
            </div>

            {/* Location groups */}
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
                      {locationGroup.shipped} / {locationGroup.total} packed
                    </span>
                  </div>

                  {locationGroup.categoryGroups.map((catGroup) => (
                    <div key={catGroup.category}>
                      <div className="px-5 py-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500 bg-gray-50/30">
                        <span className="text-gray-400">
                          {CATEGORY_ICON[catGroup.category]}
                        </span>
                        <span>
                          {CATEGORY_LABEL[catGroup.category]}
                        </span>
                        <span className="text-gray-300">·</span>
                        <span className="tabular-nums text-gray-400 normal-case">
                          {catGroup.shipped} / {catGroup.total}
                        </span>
                      </div>

                      <ul>
                        {catGroup.bookings.map((booking) => {
                          const isShipped = !!booking.shippedAt;
                          const isActive = booking.status === "ACTIVE";
                          const canToggle = isActive && !isPending;
                          const shippedDifferent =
                            isShipped &&
                            booking.shippedAsset &&
                            booking.shippedAssetId !== booking.assetId;
                          const specs = computerSummary(booking.asset);

                          return (
                            <li key={booking.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!canToggle) return;
                                  handleToggleShipped(
                                    booking.id,
                                    booking.assetId,
                                    isShipped
                                  );
                                }}
                                disabled={!canToggle}
                                className={`w-full text-left px-5 py-3 flex items-center gap-4 border-l-4 transition-colors ${
                                  isShipped
                                    ? "border-emerald-400 bg-emerald-50/40 hover:bg-emerald-50/70"
                                    : isActive
                                    ? "border-flame/60 hover:bg-flame/5"
                                    : "border-gray-200 opacity-60"
                                } ${
                                  !canToggle ? "cursor-not-allowed" : "cursor-pointer"
                                }`}
                              >
                                {/* Checkbox visual */}
                                <span
                                  className={`shrink-0 flex items-center justify-center w-7 h-7 rounded-md border-2 transition-all ${
                                    isShipped
                                      ? "bg-emerald-500 border-emerald-500"
                                      : isActive
                                      ? "border-gray-300 bg-white"
                                      : "border-gray-200 bg-gray-50"
                                  }`}
                                >
                                  {isShipped && (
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

                                {/* Asset info */}
                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`font-semibold text-base truncate ${
                                      isShipped
                                        ? "text-gray-500 line-through decoration-2"
                                        : "text-jet"
                                    }`}
                                  >
                                    {booking.asset.name}
                                  </p>
                                  {specs && !isShipped && (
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

                                {/* Status badges on the right */}
                                <div className="shrink-0 flex flex-col items-end gap-1">
                                  {booking.status === "PENDING" && (
                                    <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
                                      Awaiting approval
                                    </span>
                                  )}
                                  {shippedDifferent && booking.shippedAsset && (
                                    <span
                                      className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200"
                                      title={`Actually shipped: ${booking.shippedAsset.name}`}
                                    >
                                      ≠ {booking.shippedAsset.name}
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
