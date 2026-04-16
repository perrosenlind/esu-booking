import { getAllBookings } from "@/lib/actions/admin-actions";
import { auth } from "@/lib/auth";
import type { BookingOptionValueWithDefinition } from "@/lib/types";
import type { BookingStatus } from "@prisma/client";
import { Suspense } from "react";
import { BookingStatusFilter } from "./_components/BookingStatusFilter";
import { BookingSortToggle } from "./_components/BookingSortToggle";
import { CancelBookingButton } from "./_components/CancelBookingButton";
import { ApproveRejectButtons } from "./_components/ApproveRejectButtons";
import { MarkShippedButton } from "./_components/MarkShippedButton";

const statusBadge: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  COMPLETED: "bg-blue-50 text-blue-700 ring-blue-200",
  CANCELLED: "bg-gray-100 text-gray-500 ring-gray-200",
};

function formatDate(date: Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatOptionValues(
  values: BookingOptionValueWithDefinition[] | undefined
): string | null {
  if (!values || values.length === 0) return null;
  return values
    .map((v) => `${v.categoryOption.label}: ${v.value}`)
    .join("; ");
}

interface PageProps {
  searchParams: Promise<{ status?: string; sort?: string }>;
}

export default async function AdminBookingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const session = await auth();

  const statusFilter =
    params.status && params.status !== "ALL"
      ? (params.status as BookingStatus)
      : undefined;

  const sortOrder = params.sort === "asc" ? "asc" : "desc";

  const result = await getAllBookings(
    statusFilter ? { status: statusFilter } : undefined
  );

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load bookings</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const bookings = [...result.data].sort((a, b) => {
    const aTime = new Date(a.startDate).getTime();
    const bTime = new Date(b.startDate).getTime();
    return sortOrder === "desc" ? bTime - aTime : aTime - bTime;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-heading text-jet">
            Bookings Management
          </h1>
          <p className="text-gray-500 mt-1">
            {bookings.length} booking{bookings.length !== 1 ? "s" : ""} found
          </p>
        </div>
        <Suspense>
          <BookingStatusFilter />
        </Suspense>
      </div>

      {/* Table */}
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
                  User
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  <div className="flex items-center gap-2">
                    Start Date
                    <Suspense>
                      <BookingSortToggle />
                    </Suspense>
                  </div>
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  End Date
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Shipped
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Received
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bookings.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-gray-400"
                  >
                    No bookings found.
                  </td>
                </tr>
              ) : (
                bookings.map((booking) => {
                  const isPending = booking.status === "PENDING";
                  const canCancel = booking.status === "ACTIVE";

                  return (
                    <tr
                      key={booking.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-jet">
                        {booking.eventName}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        <div>{booking.asset.name}</div>
                        {(() => {
                          const summary = formatOptionValues(
                            booking.optionValues
                          );
                          if (!summary) return null;
                          return (
                            <div
                              className="text-xs text-gray-400 truncate max-w-[18rem]"
                              title={summary}
                            >
                              Options: {summary}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {booking.user.name}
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
                            statusBadge[booking.status] ?? statusBadge.CANCELLED
                          }`}
                        >
                          {booking.status.charAt(0) +
                            booking.status.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {booking.status === "ACTIVE" ? (
                          <MarkShippedButton
                            bookingId={booking.id}
                            bookedAssetId={booking.assetId}
                            bookedAssetName={booking.asset.name}
                            category={booking.asset.category}
                            isShipped={!!booking.shippedAt}
                            shippedAssetName={booking.shippedAsset?.name ?? null}
                          />
                        ) : (
                          <span className="text-xs text-gray-300">--</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {booking.confirmedAt ? (
                          booking.confirmedAssetId === booking.assetId ? (
                            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                              Confirmed
                            </span>
                          ) : (
                            <span
                              title={
                                booking.confirmedAsset
                                  ? `Received: ${booking.confirmedAsset.name}`
                                  : "Mismatch"
                              }
                              className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200"
                            >
                              Mismatch
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-gray-300">--</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {isPending && session?.user?.id ? (
                          <ApproveRejectButtons bookingId={booking.id} />
                        ) : canCancel && session?.user?.id ? (
                          <CancelBookingButton bookingId={booking.id} />
                        ) : (
                          <span className="text-xs text-gray-300">--</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
