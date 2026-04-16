"use client";

import { useRouter, useSearchParams } from "next/navigation";

interface CategoryOption {
  value: string;
  label: string;
}

export function AssetCategoryFilter({
  categories,
  current,
}: {
  categories: CategoryOption[];
  current?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleSelect(value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set("category", value);
    } else {
      params.delete("category");
    }
    router.push(`/dashboard/assets?${params.toString()}`);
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
      {categories.map((cat) => (
        <button
          key={cat.value}
          onClick={() => handleSelect(cat.value)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            current === cat.value
              ? "bg-flame text-white"
              : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          {cat.label}
        </button>
      ))}
    </div>
  );
}
