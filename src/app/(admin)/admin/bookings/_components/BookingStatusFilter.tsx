"use client";

import { useRouter, useSearchParams } from "next/navigation";

const statuses = ["ALL", "PENDING", "ACTIVE", "COMPLETED", "CANCELLED"] as const;

export function BookingStatusFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const current = searchParams.get("status") ?? "ALL";

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const value = e.target.value;
    const params = new URLSearchParams(searchParams.toString());
    if (value === "ALL") {
      params.delete("status");
    } else {
      params.set("status", value);
    }
    router.push(`/admin/bookings?${params.toString()}`);
  }

  return (
    <select
      value={current}
      onChange={handleChange}
      className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-jet focus:border-flame focus:ring-1 focus:ring-flame focus:outline-none"
    >
      {statuses.map((s) => (
        <option key={s} value={s}>
          {s === "ALL" ? "All Statuses" : s.charAt(0) + s.slice(1).toLowerCase()}
        </option>
      ))}
    </select>
  );
}
