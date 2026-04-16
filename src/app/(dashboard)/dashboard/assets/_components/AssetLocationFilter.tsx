"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function AssetLocationFilter({
  locations,
  current,
}: {
  locations: string[];
  current?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set("location", value);
    } else {
      params.delete("location");
    }
    router.push(`/dashboard/assets?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-2 mb-6">
      <label className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        Location
      </label>
      <select
        value={current ?? ""}
        onChange={(e) => handleChange(e.target.value)}
        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-jet focus:border-flame focus:ring-1 focus:ring-flame focus:outline-none"
      >
        <option value="">All locations</option>
        {locations.map((loc) => (
          <option key={loc} value={loc}>
            {loc}
          </option>
        ))}
      </select>
    </div>
  );
}
