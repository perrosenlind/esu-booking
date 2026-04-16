"use client";

import { useRouter, useSearchParams } from "next/navigation";

const statuses = [
  { value: "PENDING", label: "Pending" },
  { value: "ACTIVE", label: "Active" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

export function BookingStatusFilter({ current }: { current?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleSelect(value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set("status", value);
    } else {
      params.delete("status");
    }
    router.push(`/dashboard/bookings?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap gap-2 mb-6">
      <button
        onClick={() => handleSelect(null)}
        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
          !current
            ? "bg-flame text-white"
            : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
        }`}
      >
        All
      </button>
      {statuses.map((s) => (
        <button
          key={s.value}
          onClick={() => handleSelect(s.value)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            current === s.value
              ? "bg-flame text-white"
              : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
