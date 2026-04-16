"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function BookingSortToggle() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentSort = searchParams.get("sort") ?? "desc";

  function toggle() {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", currentSort === "desc" ? "asc" : "desc");
    router.push(`/admin/bookings?${params.toString()}`);
  }

  return (
    <button
      onClick={toggle}
      className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-jet transition-colors"
      title={`Sorted ${currentSort === "desc" ? "newest first" : "oldest first"}`}
    >
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {currentSort === "desc" ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
        )}
      </svg>
      {currentSort === "desc" ? "Newest" : "Oldest"}
    </button>
  );
}
