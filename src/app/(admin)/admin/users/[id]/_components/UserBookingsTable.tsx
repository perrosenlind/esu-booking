"use client";

import type { Asset, Booking } from "@prisma/client";
import Link from "next/link";
import { useMemo, useState } from "react";

const bookingStatusBadge: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  COMPLETED: "bg-blue-50 text-blue-700 ring-blue-200",
  CANCELLED: "bg-gray-100 text-gray-500 ring-gray-200",
};

const categoryBadge: Record<string, string> = {
  COMPUTER: "bg-violet-50 text-violet-700 ring-violet-200",
  CONSOLE: "bg-blue-50 text-blue-700 ring-blue-200",
  NETWORK: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  CAMERA: "bg-pink-50 text-pink-700 ring-pink-200",
  OTHER: "bg-gray-100 text-gray-600 ring-gray-200",
};

function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type BookingRow = Booking & { asset: Asset };

const ALL = "ALL";

interface Props {
  bookings: BookingRow[];
}

export function UserBookingsTable({ bookings }: Props) {
  const [statusFilter, setStatusFilter] = useState<string>(ALL);

  const filtered = useMemo(() => {
    if (statusFilter === ALL) return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
        <h2 className="text-lg font-semibold font-heading text-jet">
          Booking history
          <span className="ml-2 text-xs font-normal text-gray-400">
            {filtered.length} of {bookings.length} booking
            {bookings.length !== 1 ? "s" : ""}
          </span>
        </h2>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-jet focus:border-flame focus:ring-1 focus:ring-flame focus:outline-none"
          >
            <option value={ALL}>All</option>
            <option value="PENDING">Pending</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/50">
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Event
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Asset
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Category
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Start
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  End
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-gray-400"
                  >
                    {bookings.length === 0
                      ? "No bookings for this user yet."
                      : "No bookings match the selected filter."}
                  </td>
                </tr>
              ) : (
                filtered.map((booking) => (
                  <tr
                    key={booking.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-jet">
                      {booking.eventName}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/assets/${booking.asset.id}`}
                        className="text-gray-600 hover:text-flame"
                      >
                        {booking.asset.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                          categoryBadge[booking.asset.category] ??
                          categoryBadge.OTHER
                        }`}
                      >
                        {booking.asset.category.charAt(0) +
                          booking.asset.category.slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 tabular-nums">
                      {formatDate(booking.startDate)}
                    </td>
                    <td className="px-4 py-3 text-gray-600 tabular-nums">
                      {formatDate(booking.endDate)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                          bookingStatusBadge[booking.status] ??
                          bookingStatusBadge.CANCELLED
                        }`}
                      >
                        {booking.status.charAt(0) +
                          booking.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
