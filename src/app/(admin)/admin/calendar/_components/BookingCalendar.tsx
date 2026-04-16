"use client";

import { approveBooking, rejectBooking } from "@/lib/actions/booking-actions";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

interface CalendarBooking {
  id: string;
  assetId: string;
  assetName: string;
  assetCategory: string;
  userId: string;
  userName: string;
  eventName: string;
  startDate: string;
  endDate: string;
  status: string;
}

interface BookingCalendarProps {
  bookings: CalendarBooking[];
}

interface EventGroup {
  eventName: string;
  bookings: CalendarBooking[];
  categoryCounts: Map<string, number>;
  hasPending: boolean;
}

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const CATEGORY_PLURALS: Record<string, string> = {
  COMPUTER: "computers",
  CONSOLE: "consoles",
  NETWORK: "network devices",
  CAMERA: "cameras",
  OTHER: "items",
};

function categoryPlural(category: string) {
  return CATEGORY_PLURALS[category] ?? "items";
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Monday-first weekday index (0 = Monday, 6 = Sunday)
function mondayIndex(date: Date) {
  const jsDay = date.getDay();
  return (jsDay + 6) % 7;
}

function formatDateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayTitle(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function groupByEvent(bookings: CalendarBooking[]): EventGroup[] {
  const groups = new Map<string, EventGroup>();
  for (const b of bookings) {
    let group = groups.get(b.eventName);
    if (!group) {
      group = {
        eventName: b.eventName,
        bookings: [],
        categoryCounts: new Map<string, number>(),
        hasPending: false,
      };
      groups.set(b.eventName, group);
    }
    group.bookings.push(b);
    group.categoryCounts.set(
      b.assetCategory,
      (group.categoryCounts.get(b.assetCategory) ?? 0) + 1
    );
    if (b.status === "PENDING") group.hasPending = true;
  }
  return Array.from(groups.values());
}

function summarizeGroup(group: EventGroup): string {
  const count = group.bookings.length;
  if (group.categoryCounts.size === 1) {
    const category = group.categoryCounts.keys().next().value as string;
    return `${group.eventName} \u00B7 ${count} ${categoryPlural(category)}`;
  }
  return `${group.eventName} \u00B7 ${count} items`;
}

function categoryBreakdown(group: EventGroup): string {
  const parts: string[] = [];
  for (const [cat, n] of group.categoryCounts.entries()) {
    parts.push(`${n} ${categoryPlural(cat)}`);
  }
  return parts.join(", ");
}

export function BookingCalendar({ bookings }: BookingCalendarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const today = startOfDay(new Date());

  // Build a map of dateKey -> bookings that cover that day
  const bookingsByDay = useMemo(() => {
    const map = new Map<string, CalendarBooking[]>();
    for (const b of bookings) {
      const start = startOfDay(new Date(b.startDate));
      const end = startOfDay(new Date(b.endDate));
      const cursor = new Date(start);
      while (cursor <= end) {
        const key = formatDateKey(cursor);
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(b);
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    return map;
  }, [bookings]);

  // Build the grid of days to display (6 rows x 7 cols)
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(currentMonth);
    const startOffset = mondayIndex(firstOfMonth);
    const gridStart = new Date(firstOfMonth);
    gridStart.setDate(gridStart.getDate() - startOffset);

    const days: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }, [currentMonth]);

  function prevMonth() {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  }
  function nextMonth() {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  }
  function goToday() {
    const now = new Date();
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  const selectedBookings = selectedDay
    ? bookingsByDay.get(formatDateKey(selectedDay)) || []
    : [];

  const selectedEventGroups = useMemo(() => {
    const groups = groupByEvent(selectedBookings);
    // Pending events first, then active, each by count desc
    groups.sort((a, b) => {
      if (a.hasPending !== b.hasPending) return a.hasPending ? -1 : 1;
      return b.bookings.length - a.bookings.length;
    });
    return groups;
  }, [selectedBookings]);

  function handleApprove(bookingId: string) {
    setActionError(null);
    startTransition(async () => {
      const result = await approveBooking(bookingId);
      if (result.success) {
        router.refresh();
      } else {
        setActionError(result.error);
      }
    });
  }

  function handleReject(bookingId: string) {
    if (!confirm("Reject this booking? This will cancel it.")) return;
    setActionError(null);
    startTransition(async () => {
      const result = await rejectBooking(bookingId);
      if (result.success) {
        router.refresh();
      } else {
        setActionError(result.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-flame" />
          <span>Active booking</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-400" />
          <span>Pending approval</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm ring-2 ring-flame" />
          <span>Today</span>
        </div>
      </div>

      {/* Calendar container */}
      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50/50">
          <div className="flex items-center gap-2">
            <button
              onClick={prevMonth}
              className="rounded-md p-1.5 text-gray-500 hover:bg-gray-200 hover:text-jet transition-colors"
              aria-label="Previous month"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="font-heading text-lg font-semibold text-jet min-w-[180px] text-center">
              {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
            </h2>
            <button
              onClick={nextMonth}
              className="rounded-md p-1.5 text-gray-500 hover:bg-gray-200 hover:text-jet transition-colors"
              aria-label="Next month"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          <button
            onClick={goToday}
            className="text-xs font-medium rounded-md bg-white px-3 py-1.5 text-jet ring-1 ring-gray-200 hover:bg-gray-50 transition-colors"
          >
            Today
          </button>
        </div>

        {/* Week day headers */}
        <div className="grid grid-cols-7 border-b border-gray-200">
          {WEEK_DAYS.map((day) => (
            <div
              key={day}
              className="px-2 py-2 text-xs font-semibold text-gray-500 text-center uppercase tracking-wide"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7">
          {calendarDays.map((day, idx) => {
            const inMonth = day.getMonth() === currentMonth.getMonth();
            const isToday = isSameDay(day, today);
            const dayBookings = bookingsByDay.get(formatDateKey(day)) || [];
            const isSelected = selectedDay && isSameDay(day, selectedDay);

            const eventGroups = groupByEvent(dayBookings).sort(
              (a, b) => b.bookings.length - a.bookings.length
            );
            const visibleGroups = eventGroups.slice(0, 2);
            const remainingGroups = eventGroups.length - visibleGroups.length;

            return (
              <button
                key={idx}
                onClick={() => setSelectedDay(day)}
                className={`min-h-[96px] border-r border-b border-gray-100 p-2 text-left transition-colors ${
                  inMonth ? "bg-white" : "bg-gray-50/50"
                } ${isSelected ? "ring-2 ring-flame ring-inset" : ""} hover:bg-gray-50`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 text-xs font-medium rounded-full ${
                      isToday
                        ? "bg-flame text-white"
                        : inMonth
                        ? "text-jet"
                        : "text-gray-400"
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>
                <div className="space-y-1">
                  {visibleGroups.map((group, gi) => (
                    <div
                      key={`${group.eventName}:${gi}`}
                      className={`text-[10px] leading-tight rounded px-1.5 py-0.5 truncate ${
                        group.hasPending
                          ? "bg-amber-400/90 text-amber-950"
                          : "bg-flame/90 text-white"
                      }`}
                      title={`${group.eventName} — ${categoryBreakdown(group)}`}
                    >
                      {summarizeGroup(group)}
                    </div>
                  ))}
                  {remainingGroups > 0 && (
                    <div className="text-[10px] text-gray-400 px-1.5">
                      +{remainingGroups} more events
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day detail panel */}
      {selectedDay && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading text-lg font-semibold text-jet">
              {formatDayTitle(selectedDay)}
            </h3>
            <button
              onClick={() => setSelectedDay(null)}
              className="text-sm text-gray-400 hover:text-jet transition-colors"
            >
              Close
            </button>
          </div>

          {actionError && (
            <div className="mb-3 rounded-md bg-red-50 border border-red-200 p-2 text-xs text-red-700">
              {actionError}
            </div>
          )}

          {selectedEventGroups.length === 0 ? (
            <p className="text-sm text-gray-400 py-6 text-center">
              No bookings on this day.
            </p>
          ) : (
            <div className="space-y-5">
              {selectedEventGroups.map((group, gi) => (
                <section key={`${group.eventName}:${gi}`} className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-heading font-semibold text-jet">
                      {group.eventName}
                    </h4>
                    {group.hasPending && (
                      <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">
                        Pending
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    {group.bookings.length} booking
                    {group.bookings.length === 1 ? "" : "s"}: {categoryBreakdown(group)}
                  </p>
                  <ul className="divide-y divide-gray-100 rounded-lg ring-1 ring-gray-100">
                    {group.bookings.map((b) => (
                      <li
                        key={b.id}
                        className="py-3 px-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-jet">{b.assetName}</p>
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                                b.status === "ACTIVE"
                                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                  : "bg-amber-50 text-amber-700 ring-amber-200"
                              }`}
                            >
                              {b.status === "ACTIVE" ? "Active" : "Awaiting Approval"}
                            </span>
                          </div>
                          <p className="text-sm text-gray-500 mt-0.5">
                            Booked by <span className="text-jet">{b.userName}</span> &middot;{" "}
                            {formatShortDate(b.startDate)} &mdash; {formatShortDate(b.endDate)}
                          </p>
                        </div>

                        {b.status === "PENDING" && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleApprove(b.id)}
                              disabled={isPending}
                              className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50 transition-colors"
                            >
                              {isPending ? "..." : "Approve"}
                            </button>
                            <button
                              onClick={() => handleReject(b.id)}
                              disabled={isPending}
                              className="rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50 transition-colors"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
