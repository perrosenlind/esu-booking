import { auth } from "@/lib/auth";
import { getAssets } from "@/lib/actions/asset-actions";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { AssetCategory } from "@prisma/client";
import { AssetCategoryFilter } from "./_components/AssetCategoryFilter";
import { AssetLocationFilter } from "./_components/AssetLocationFilter";

const categoryConfig: Record<
  string,
  { label: string; color: string; icon: string }
> = {
  COMPUTER: { label: "Computer", color: "bg-blue-100 text-blue-800", icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
  CONSOLE: { label: "Console", color: "bg-purple-100 text-purple-800", icon: "M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" },
  NETWORK: { label: "Network", color: "bg-green-100 text-green-800", icon: "M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" },
  CAMERA: { label: "Camera", color: "bg-amber-100 text-amber-800", icon: "M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z M15 13a3 3 0 11-6 0 3 3 0 016 0z" },
  OTHER: { label: "Other", color: "bg-gray-100 text-gray-800", icon: "M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" },
};

function statusColor(status: string) {
  switch (status) {
    case "AVAILABLE":
      return "bg-green-100 text-green-800";
    case "IN_USE":
      return "bg-yellow-100 text-yellow-800";
    case "MAINTENANCE":
      return "bg-red-100 text-red-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; location?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const params = await searchParams;
  const categoryFilter = params.category as AssetCategory | undefined;
  const locationFilter = params.location;

  // We fetch without location filter so we can build the dropdown from all
  // available locations, then filter in memory by location.
  const result = await getAssets(
    categoryFilter ? { category: categoryFilter } : undefined
  );

  if (!result.success) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">Failed to load assets: {result.error}</p>
      </div>
    );
  }

  const allAssets = result.data;

  const uniqueLocations = Array.from(
    new Set(
      allAssets
        .map((a) => a.location)
        .filter((loc): loc is string => !!loc && loc.trim().length > 0)
    )
  ).sort((a, b) => a.localeCompare(b));

  const assets = locationFilter
    ? allAssets.filter((a) => a.location === locationFilter)
    : allAssets;

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-jet">Asset Catalog</h1>
        <p className="text-gray-500 mt-1">
          Browse available equipment and book what you need.
        </p>
      </div>

      {/* Category filter */}
      <AssetCategoryFilter
        categories={Object.entries(categoryConfig).map(([key, val]) => ({
          value: key,
          label: val.label,
        }))}
        current={categoryFilter}
      />

      {/* Location filter */}
      {uniqueLocations.length > 0 && (
        <AssetLocationFilter
          locations={uniqueLocations}
          current={locationFilter}
        />
      )}

      {/* Asset grid */}
      {assets.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <p className="text-gray-400">
            No assets found
            {categoryFilter || locationFilter ? " matching your filters" : ""}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((asset) => {
            const cat = categoryConfig[asset.category] || categoryConfig.OTHER;
            const specHighlights = [
              asset.processor,
              asset.graphicsCard,
            ].filter((s): s is string => !!s && s.trim().length > 0);
            return (
              <div
                key={asset.id}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  {/* Category + Status */}
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${cat.color}`}
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={cat.icon} />
                      </svg>
                      {cat.label}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${statusColor(asset.status)}`}
                    >
                      {asset.status.replace("_", " ")}
                    </span>
                  </div>

                  {/* Name + description */}
                  <h3 className="font-heading font-semibold text-jet text-lg mb-1">
                    {asset.name}
                  </h3>
                  {asset.description && (
                    <p className="text-sm text-gray-500 line-clamp-2 mb-3">
                      {asset.description}
                    </p>
                  )}

                  {/* Location */}
                  {asset.location && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-3">
                      <svg
                        className="w-3.5 h-3.5 text-flame"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.244-4.243a8 8 0 1111.314 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                      <span className="font-medium text-jet">
                        {asset.location}
                      </span>
                    </div>
                  )}

                  {/* Key specs */}
                  {specHighlights.length > 0 && (
                    <ul className="space-y-1 mb-4 text-xs text-gray-600">
                      {asset.processor && (
                        <li className="flex gap-1.5">
                          <span className="text-gray-400 w-14 shrink-0">
                            CPU
                          </span>
                          <span className="truncate text-jet">
                            {asset.processor}
                          </span>
                        </li>
                      )}
                      {asset.graphicsCard && (
                        <li className="flex gap-1.5">
                          <span className="text-gray-400 w-14 shrink-0">
                            GPU
                          </span>
                          <span className="truncate text-jet">
                            {asset.graphicsCard}
                          </span>
                        </li>
                      )}
                    </ul>
                  )}

                  {specHighlights.length === 0 && !asset.description && (
                    <div className="mb-4" />
                  )}
                </div>

                {/* Book button */}
                {asset.status === "AVAILABLE" ? (
                  <Link
                    href={`/dashboard/assets/${asset.id}/book`}
                    className="mt-auto inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Book Now
                  </Link>
                ) : (
                  <div className="mt-auto w-full px-4 py-2.5 bg-gray-100 text-gray-400 font-semibold text-sm rounded-lg text-center cursor-not-allowed">
                    Unavailable
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
