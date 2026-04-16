import { auth } from "@/lib/auth";
import { getUserDashboardData } from "@/lib/actions/user-actions";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { BookingWithAsset, CategoryUsage } from "@/lib/types";
import type { AssetCategory } from "@prisma/client";

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const CATEGORY_ORDER: AssetCategory[] = [
  "COMPUTER",
  "CONSOLE",
  "NETWORK",
  "CAMERA",
  "OTHER",
];

const CATEGORY_NAME: Record<AssetCategory, string> = {
  COMPUTER: "Computers",
  CONSOLE: "Consoles",
  NETWORK: "Network",
  CAMERA: "Cameras",
  OTHER: "Other",
};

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

function CategoryQuotaBar({ usage }: { usage: CategoryUsage }) {
  const { category, used, quota } = usage;
  const unlimited = quota === -1;
  const disabled = quota === 0;
  const atOrOver = unlimited ? false : quota > 0 ? used >= quota : used > 0;
  const percent = unlimited ? 0 : quota > 0 ? Math.min((used / quota) * 100, 100) : 0;

  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1">
        <span className="font-medium text-jet">{CATEGORY_NAME[category]}</span>
        <span
          className={`tabular-nums text-xs ${
            atOrOver ? "text-red-600 font-semibold" : disabled ? "text-gray-400" : "text-gray-500"
          }`}
        >
          {unlimited
            ? `${used} / ∞`
            : disabled
            ? "disabled"
            : `${used} / ${quota}`}
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-1.5">
        <div
          className={`h-1.5 rounded-full transition-all duration-500 ${
            unlimited ? "bg-emerald-500" : atOrOver ? "bg-red-500" : "bg-flame"
          }`}
          style={{ width: unlimited ? "100%" : `${percent}%` }}
        />
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const result = await getUserDashboardData();

  if (!result.success) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">Failed to load dashboard data: {result.error}</p>
      </div>
    );
  }

  const { user, categoryUsage, totalActive, activeBookings } = result.data;

  const usageByCategory = new Map<AssetCategory, CategoryUsage>();
  for (const row of categoryUsage) {
    usageByCategory.set(row.category, row);
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-heading text-2xl font-bold text-jet">
          Welcome back, {user.name}
        </h1>
        <p className="text-gray-500 mt-1">
          Here is an overview of your asset bookings.
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {/* Quota card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 col-span-1 sm:col-span-2">
          <h2 className="font-heading text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
            Booking Quota
          </h2>
          <div className="space-y-3">
            {CATEGORY_ORDER.map((category) => {
              const usage =
                usageByCategory.get(category) ?? {
                  category,
                  used: 0,
                  quota: 0,
                };
              return <CategoryQuotaBar key={category} usage={usage} />;
            })}
          </div>
        </div>

        {/* Quick count */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 flex flex-col items-center justify-center">
          <p className="text-4xl font-bold text-flame">{totalActive}</p>
          <p className="text-sm text-gray-500 mt-1">Active Bookings</p>
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-3 mb-8">
        <Link
          href="/dashboard/assets"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          Browse Assets
        </Link>
        <Link
          href="/dashboard/bookings"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-jet font-semibold text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          View All Bookings
        </Link>
        <Link
          href="/dashboard/book-event"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-jet font-semibold text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          Book event
        </Link>
      </div>

      {/* Active bookings list */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-heading text-lg font-semibold text-jet">
            Active &amp; Upcoming Bookings
          </h2>
        </div>

        {activeBookings.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-gray-400">No active bookings yet.</p>
            <Link
              href="/dashboard/assets"
              className="text-flame hover:text-flame-hover font-medium text-sm mt-2 inline-block"
            >
              Browse assets to get started
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {activeBookings.map((booking: BookingWithAsset) => (
              <li key={booking.id} className="px-5 py-4 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-jet truncate">{booking.eventName}</p>
                  <p className="text-sm text-gray-500 truncate">
                    {booking.asset.name} &middot; {formatDate(booking.startDate)} &mdash; {formatDate(booking.endDate)}
                  </p>
                </div>
                <StatusBadge status={booking.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
