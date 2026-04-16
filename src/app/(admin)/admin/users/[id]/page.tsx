import { getUserHistory } from "@/lib/actions/user-actions";
import Link from "next/link";
import { UserBookingsTable } from "./_components/UserBookingsTable";

const roleBadge: Record<string, string> = {
  ADMIN: "bg-flame/10 text-flame ring-flame/30",
  USER: "bg-gray-100 text-gray-600 ring-gray-200",
};

const CATEGORY_LABELS: Record<string, string> = {
  COMPUTER: "Computer",
  CONSOLE: "Console",
  NETWORK: "Network",
  CAMERA: "Camera",
  OTHER: "Other",
};

interface PageProps {
  params: Promise<{ id: string }>;
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </p>
      <p
        className={`mt-1 text-2xl font-bold font-heading tabular-nums ${
          accent ?? "text-jet"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export default async function AdminUserDetailPage({ params }: PageProps) {
  const { id } = await params;
  const result = await getUserHistory(id);

  if (!result.success) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/users"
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
          Back to users
        </Link>
        <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
          <p className="font-medium">Failed to load user</p>
          <p className="text-sm mt-1">{result.error}</p>
        </div>
      </div>
    );
  }

  const { user, bookings, stats } = result.data;

  // Current active bookings by category
  const activeByCategory = new Map<string, number>();
  for (const booking of bookings) {
    if (booking.status === "ACTIVE") {
      const cat = booking.asset.category;
      activeByCategory.set(cat, (activeByCategory.get(cat) ?? 0) + 1);
    }
  }
  const activeCategoryRows = Array.from(activeByCategory.entries()).sort(
    (a, b) => b[1] - a[1]
  );

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        href="/admin/users"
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
        Back to users
      </Link>

      {/* Top card */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-jet text-lg font-bold text-white">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold font-heading text-jet">
              {user.name}
            </h1>
            <p className="text-sm text-gray-500">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                  roleBadge[user.role] ?? roleBadge.USER
                }`}
              >
                {user.role}
              </span>
              <span className="inline-flex items-center rounded-md bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-600 ring-1 ring-gray-200">
                Quota:{" "}
                {user.activeBookingsQuota === -1
                  ? "Unlimited"
                  : user.activeBookingsQuota}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatCard label="Total" value={stats.total} />
        <StatCard
          label="Active"
          value={stats.active}
          accent="text-emerald-600"
        />
        <StatCard
          label="Pending"
          value={stats.pending}
          accent="text-amber-600"
        />
        <StatCard
          label="Completed"
          value={stats.completed}
          accent="text-blue-600"
        />
        <StatCard
          label="Cancelled"
          value={stats.cancelled}
          accent="text-gray-500"
        />
      </div>

      {/* Per-category active usage */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="text-sm font-semibold font-heading uppercase tracking-wide text-gray-500">
          Active bookings by category
        </h2>
        {activeCategoryRows.length === 0 ? (
          <p className="mt-3 text-sm text-gray-400">No active bookings.</p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {activeCategoryRows.map(([category, count]) => (
              <div
                key={category}
                className="rounded-lg bg-gray-50 px-3 py-2"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                  {CATEGORY_LABELS[category] ?? category}
                </p>
                <p className="text-lg font-bold font-heading text-jet tabular-nums">
                  {count}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Booking history table (client component with status filter) */}
      <UserBookingsTable bookings={bookings} />
    </div>
  );
}
