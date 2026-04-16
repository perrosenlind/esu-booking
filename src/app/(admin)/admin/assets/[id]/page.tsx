import { getAssetHistory } from "@/lib/actions/asset-actions";
import Link from "next/link";

const categoryBadge: Record<string, string> = {
  COMPUTER: "bg-violet-50 text-violet-700 ring-violet-200",
  CONSOLE: "bg-blue-50 text-blue-700 ring-blue-200",
  NETWORK: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  CAMERA: "bg-pink-50 text-pink-700 ring-pink-200",
  OTHER: "bg-gray-100 text-gray-600 ring-gray-200",
};

const statusBadge: Record<string, string> = {
  AVAILABLE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  MAINTENANCE: "bg-amber-50 text-amber-700 ring-amber-200",
  RETIRED: "bg-gray-100 text-gray-500 ring-gray-200",
};

const bookingStatusBadge: Record<string, string> = {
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

function SpecCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </span>
      <span className="text-sm text-jet">{value}</span>
    </div>
  );
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminAssetDetailPage({ params }: PageProps) {
  const { id } = await params;
  const result = await getAssetHistory(id);

  if (!result.success) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/assets"
          className="inline-flex items-center gap-1 text-sm text-flame hover:text-flame-hover"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Back to assets
        </Link>
        <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
          <p className="font-medium">Failed to load asset</p>
          <p className="text-sm mt-1">{result.error}</p>
        </div>
      </div>
    );
  }

  const { asset, bookings, lastUser } = result.data;

  const specs: Array<[string, string | null]> = [
    ["Processor", asset.processor],
    ["Graphics Card", asset.graphicsCard],
    ["RAM", asset.ram],
    ["Storage", asset.storage],
    ["PSU", asset.psu],
    ["Motherboard", asset.motherboard],
    ["Case", asset.caseModel],
  ];
  const visibleSpecs = specs.filter(
    ([, value]) => value && value.trim().length > 0
  ) as Array<[string, string]>;

  const lastBooking = bookings.length > 0 ? bookings[0] : null;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/admin/assets"
        className="inline-flex items-center gap-1 text-sm text-flame hover:text-flame-hover"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 19l-7-7 7-7"
          />
        </svg>
        Back to assets
      </Link>

      {/* Top card */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold font-heading text-jet">
              {asset.name}
            </h1>
            {asset.description && (
              <p className="mt-1 text-sm text-gray-500">{asset.description}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                  categoryBadge[asset.category] ?? categoryBadge.OTHER
                }`}
              >
                {asset.category.charAt(0) + asset.category.slice(1).toLowerCase()}
              </span>
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                  statusBadge[asset.status] ?? statusBadge.RETIRED
                }`}
              >
                {asset.status.charAt(0) + asset.status.slice(1).toLowerCase()}
              </span>
              {asset.location && (
                <span className="inline-flex items-center rounded-md bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-gray-200">
                  {asset.location}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Hardware specs */}
      {visibleSpecs.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="text-sm font-semibold font-heading uppercase tracking-wide text-gray-500">
            Hardware specs
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {visibleSpecs.map(([label, value]) => (
              <SpecCell key={label} label={label} value={value} />
            ))}
          </div>
        </div>
      )}

      {/* Notes + serial */}
      {(asset.notes || asset.serialNumber) && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
          {asset.serialNumber && (
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                Serial Number
              </span>
              <p className="mt-1 font-mono text-sm text-jet">
                {asset.serialNumber}
              </p>
            </div>
          )}
          {asset.notes && (
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                Notes
              </span>
              <p className="mt-1 text-sm text-jet whitespace-pre-wrap">
                {asset.notes}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Last booked by */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="text-sm font-semibold font-heading uppercase tracking-wide text-gray-500">
          Last booked by
        </h2>
        {lastUser && lastBooking ? (
          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-jet text-sm font-bold text-white">
              {lastUser.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <Link
                href={`/admin/users/${lastUser.id}`}
                className="text-sm font-medium text-jet hover:text-flame"
              >
                {lastUser.name}
              </Link>
              <p className="text-xs text-gray-500">{lastUser.email}</p>
              <p className="text-xs text-gray-400 tabular-nums mt-0.5">
                Booking ended {formatDate(lastBooking.endDate)}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-gray-400">Never booked</p>
        )}
      </div>

      {/* Booking history */}
      <div>
        <h2 className="text-lg font-semibold font-heading text-jet mb-3">
          Booking history
          <span className="ml-2 text-xs font-normal text-gray-400">
            {bookings.length} booking{bookings.length !== 1 ? "s" : ""}
          </span>
        </h2>
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50/50">
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    Event
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    User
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
                {bookings.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-12 text-center text-gray-400"
                    >
                      No bookings for this asset yet.
                    </td>
                  </tr>
                ) : (
                  bookings.map((booking) => (
                    <tr
                      key={booking.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-jet">
                        {booking.eventName}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/users/${booking.user.id}`}
                          className="text-gray-600 hover:text-flame"
                        >
                          {booking.user.name}
                        </Link>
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
    </div>
  );
}
