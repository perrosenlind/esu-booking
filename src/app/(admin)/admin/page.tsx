import Link from "next/link";
import { getAdminDashboardData } from "@/lib/actions/admin-actions";

export default async function AdminOverviewPage() {
  const result = await getAdminDashboardData();

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load dashboard data</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const data = result.data;

  const statCards = [
    {
      label: "Total Bookings",
      value: data.totalBookings,
      accent: false,
      href: "/admin/bookings",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      label: "Active Bookings",
      value: data.activeBookings,
      accent: true,
      href: "/admin/bookings?status=ACTIVE",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
    },
    {
      label: "Pending Bookings",
      value: data.pendingBookings,
      accent: false,
      href: "/admin/bookings?status=PENDING",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "Total Assets",
      value: data.totalAssets,
      accent: false,
      href: "/admin/assets",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      label: "Total Users",
      value: data.totalUsers,
      accent: false,
      href: "/admin/users",
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
  ];

  const statusColors: Record<string, { bg: string; text: string; dot: string }> = {
    AVAILABLE: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
    MAINTENANCE: { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" },
    RETIRED: { bg: "bg-gray-100", text: "text-gray-600", dot: "bg-gray-400" },
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-heading text-jet">Admin Overview</h1>
        <p className="text-gray-500 mt-1">System-wide statistics and asset status at a glance.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {statCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className={`group rounded-xl border p-5 transition-all hover:shadow-md hover:-translate-y-0.5 ${
              card.accent
                ? "bg-flame text-white border-flame hover:bg-flame-hover"
                : "bg-white border-gray-200 hover:border-flame/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`${
                  card.accent ? "text-white/70" : "text-gray-400 group-hover:text-flame"
                } transition-colors`}
              >
                {card.icon}
              </span>
              <svg
                className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity ${
                  card.accent ? "text-white/70" : "text-flame"
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
            <p
              className={`mt-3 text-3xl font-bold tabular-nums ${
                card.accent ? "text-white" : "text-jet"
              }`}
            >
              {card.value}
            </p>
            <p
              className={`text-sm mt-1 ${
                card.accent ? "text-white/80" : "text-gray-500"
              }`}
            >
              {card.label}
            </p>
          </Link>
        ))}
      </div>

      {/* Assets by status */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-semibold font-heading text-jet mb-4">
          Assets by Status
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {data.assetsByStatus.map((item) => {
            const colors = statusColors[item.status] ?? statusColors.RETIRED;
            const percentage = data.totalAssets > 0
              ? Math.round((item.count / data.totalAssets) * 100)
              : 0;

            return (
              <Link
                key={item.status}
                href={`/admin/assets?status=${item.status}`}
                className={`group rounded-lg p-4 transition-all hover:shadow-md hover:-translate-y-0.5 ${colors.bg}`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${colors.dot}`} />
                  <span className={`text-sm font-medium ${colors.text}`}>
                    {item.status.charAt(0) + item.status.slice(1).toLowerCase()}
                  </span>
                  <svg
                    className={`w-3.5 h-3.5 ml-auto opacity-0 group-hover:opacity-100 transition-opacity ${colors.text}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
                <p className={`text-2xl font-bold ${colors.text}`}>
                  {item.count}
                </p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-white/50">
                  <div
                    className={`h-1.5 rounded-full ${colors.dot} transition-all`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <p className={`text-xs mt-1 ${colors.text} opacity-70`}>
                  {percentage}% of total
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
