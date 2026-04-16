import { auth } from "@/lib/auth";
import { getUserBookings } from "@/lib/actions/booking-actions";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { BookingWithAsset } from "@/lib/types";
import { BookingStatusFilter } from "./_components/BookingStatusFilter";
import { CancelBookingButton } from "./_components/CancelBookingButton";
import { ConfirmReceiptButton } from "./_components/ConfirmReceiptButton";

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatOptionValues(
  values: BookingWithAsset["optionValues"]
): string | null {
  if (!values || values.length === 0) return null;
  return values
    .map((v) => `${v.categoryOption.label}: ${v.value}`)
    .join("; ");
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-yellow-100 text-yellow-800",
    ACTIVE: "bg-green-100 text-green-800",
    COMPLETED: "bg-gray-100 text-gray-600",
    CANCELLED: "bg-red-100 text-red-800",
  };

  const labels: Record<string, string> = {
    PENDING: "Awaiting Approval",
    ACTIVE: "Active",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
        styles[status] || "bg-gray-100 text-gray-600"
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const params = await searchParams;
  const statusFilter = params.status;

  const result = await getUserBookings();

  if (!result.success) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">Failed to load bookings: {result.error}</p>
      </div>
    );
  }

  let bookings = result.data;
  if (statusFilter) {
    bookings = bookings.filter((b) => b.status === statusFilter);
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading text-2xl font-bold text-jet">My Bookings</h1>
          <p className="text-gray-500 mt-1">
            Track and manage all of your asset bookings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/book-event"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-jet font-semibold text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            Book event
          </Link>
          <Link
            href="/dashboard/assets"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Booking
          </Link>
        </div>
      </div>

      {/* Info banner */}
      <div className="mb-4 flex gap-3 items-start rounded-lg bg-flame/5 border border-flame/20 p-3">
        <svg
          className="w-5 h-5 text-flame shrink-0 mt-0.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <p className="text-sm text-jet">
          New bookings require admin approval before they become active. You
          can track approval status below.
        </p>
      </div>

      {/* Status filter */}
      <BookingStatusFilter current={statusFilter} />

      {/* Bookings table */}
      {bookings.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <p className="text-gray-400 mb-2">
            No bookings found{statusFilter ? ` with status "${statusFilter}"` : ""}.
          </p>
          <Link
            href="/dashboard/assets"
            className="text-flame hover:text-flame-hover font-medium text-sm"
          >
            Browse assets
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 text-left">
                  <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Event
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Asset
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Start Date
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    End Date
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Status
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {bookings.map((booking: BookingWithAsset) => (
                  <tr key={booking.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-jet">{booking.eventName}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm text-gray-600">{booking.asset.name}</p>
                      <p className="text-xs text-gray-400">{booking.asset.category}</p>
                      {(() => {
                        const summary = formatOptionValues(booking.optionValues);
                        if (!summary) return null;
                        return (
                          <p
                            className="text-xs text-gray-400 truncate max-w-xs"
                            title={summary}
                          >
                            Options: {summary}
                          </p>
                        );
                      })()}
                      {booking.shippedAt && booking.shippedAsset && !booking.confirmedAt && (
                        <p
                          className={`text-xs mt-1 ${
                            booking.shippedAssetId === booking.assetId
                              ? "text-blue-600"
                              : "text-amber-700"
                          }`}
                        >
                          {booking.shippedAssetId === booking.assetId
                            ? "Shipped — awaiting your confirmation"
                            : `Shipped: ${booking.shippedAsset.name} — awaiting confirmation`}
                        </p>
                      )}
                      {booking.confirmedAt && booking.confirmedAsset && (
                        <p
                          className={`text-xs mt-1 ${
                            booking.confirmedAssetId === booking.assetId
                              ? "text-emerald-600"
                              : "text-amber-700"
                          }`}
                        >
                          {booking.confirmedAssetId === booking.assetId
                            ? "Received"
                            : `Received: ${booking.confirmedAsset.name}`}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">
                      {formatDate(booking.startDate)}
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-600">
                      {formatDate(booking.endDate)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={booking.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {booking.status === "ACTIVE" && !booking.confirmedAt && (
                          <ConfirmReceiptButton
                            bookingId={booking.id}
                            bookedAssetId={booking.shippedAssetId ?? booking.assetId}
                            bookedAssetName={booking.shippedAsset?.name ?? booking.asset.name}
                            category={booking.asset.category}
                          />
                        )}
                        {(booking.status === "PENDING" ||
                          booking.status === "ACTIVE") && (
                          <CancelBookingButton bookingId={booking.id} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="md:hidden divide-y divide-gray-100">
            {bookings.map((booking: BookingWithAsset) => (
              <div key={booking.id} className="px-5 py-4">
                <div className="flex items-start justify-between mb-2 gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-jet truncate">{booking.eventName}</p>
                    <p className="text-xs text-gray-500 truncate">{booking.asset.name}</p>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
                <p className="text-sm text-gray-500 mb-2">
                  {formatDate(booking.startDate)} &mdash; {formatDate(booking.endDate)}
                </p>
                {(() => {
                  const summary = formatOptionValues(booking.optionValues);
                  if (!summary) return null;
                  return (
                    <p
                      className="text-xs text-gray-400 mb-2 truncate"
                      title={summary}
                    >
                      Options: {summary}
                    </p>
                  );
                })()}
                {booking.confirmedAt && booking.confirmedAsset && (
                  <p
                    className={`text-xs mb-2 ${
                      booking.confirmedAssetId === booking.assetId
                        ? "text-emerald-600"
                        : "text-amber-700"
                    }`}
                  >
                    {booking.confirmedAssetId === booking.assetId
                      ? "Received"
                      : `Received: ${booking.confirmedAsset.name}`}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {booking.status === "ACTIVE" && !booking.confirmedAt && (
                    <ConfirmReceiptButton
                      bookingId={booking.id}
                      bookedAssetId={booking.shippedAssetId ?? booking.assetId}
                      bookedAssetName={booking.shippedAsset?.name ?? booking.asset.name}
                      category={booking.asset.category}
                    />
                  )}
                  {(booking.status === "PENDING" || booking.status === "ACTIVE") && (
                    <CancelBookingButton bookingId={booking.id} />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
