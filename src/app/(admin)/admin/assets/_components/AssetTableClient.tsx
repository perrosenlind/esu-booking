"use client";

import type { Asset } from "@prisma/client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { AssetForm } from "./AssetForm";
import { DeleteAssetButton } from "./DeleteAssetButton";
import { WizardToggle } from "./WizardToggle";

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

interface AssetTableClientProps {
  assets: Asset[];
}

const ALL_LOCATIONS = "__all__";
const NO_LOCATION = "__none__";

function SpecRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </span>
      <span className="text-sm text-jet">
        {value && value.trim().length > 0 ? (
          value
        ) : (
          <span className="text-gray-300">--</span>
        )}
      </span>
    </div>
  );
}

export function AssetTableClient({ assets }: AssetTableClientProps) {
  const [showForm, setShowForm] = useState(false);
  const [editAsset, setEditAsset] = useState<Asset | undefined>(undefined);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [locationFilter, setLocationFilter] = useState<string>(ALL_LOCATIONS);

  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    for (const a of assets) {
      if (a.location && a.location.trim().length > 0) {
        set.add(a.location);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets]);

  const hasUnlocated = useMemo(
    () => assets.some((a) => !a.location || a.location.trim().length === 0),
    [assets]
  );

  const filteredAssets = useMemo(() => {
    if (locationFilter === ALL_LOCATIONS) return assets;
    if (locationFilter === NO_LOCATION) {
      return assets.filter(
        (a) => !a.location || a.location.trim().length === 0
      );
    }
    return assets.filter((a) => a.location === locationFilter);
  }, [assets, locationFilter]);

  function openCreate() {
    setEditAsset(undefined);
    setShowForm(true);
  }

  function openEdit(asset: Asset) {
    setEditAsset(asset);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditAsset(undefined);
  }

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <>
      {showForm && <AssetForm asset={editAsset} onClose={closeForm} />}

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Location
          </label>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-jet focus:border-flame focus:ring-1 focus:ring-flame focus:outline-none"
          >
            <option value={ALL_LOCATIONS}>All locations</option>
            {uniqueLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
            {hasUnlocated && (
              <option value={NO_LOCATION}>Unspecified</option>
            )}
          </select>
          <span className="text-xs text-gray-500">
            {filteredAssets.length} of {assets.length} shown
          </span>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-flame px-4 py-2 text-sm font-medium text-white hover:bg-flame-hover transition-colors"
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
              d="M12 4v16m8-8H4"
            />
          </svg>
          Add Asset
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/50">
                <th className="w-10 px-2 py-3"></th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Name
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Category
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Location
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Serial
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Wizard
                </th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-gray-400"
                  >
                    {assets.length === 0
                      ? 'No assets found. Click "Add Asset" to create one.'
                      : "No assets match the selected location."}
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  const isExpanded = expanded.has(asset.id);
                  return (
                    <Fragment key={asset.id}>
                      <tr
                        onClick={() => toggleExpanded(asset.id)}
                        className="hover:bg-gray-50/70 transition-colors cursor-pointer"
                      >
                        <td className="px-2 py-3 text-center">
                          <svg
                            className={`w-4 h-4 inline-block text-gray-400 transition-transform ${
                              isExpanded ? "rotate-90" : ""
                            }`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 5l7 7-7 7"
                            />
                          </svg>
                        </td>
                        <td
                          className="px-4 py-3 font-medium text-jet"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link
                            href={`/admin/assets/${asset.id}`}
                            className="hover:text-flame transition-colors"
                          >
                            {asset.name}
                          </Link>
                          {asset.description && (
                            <div className="text-xs text-gray-400 font-normal mt-0.5 max-w-xs truncate">
                              {asset.description}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                              categoryBadge[asset.category] ??
                              categoryBadge.OTHER
                            }`}
                          >
                            {asset.category.charAt(0) +
                              asset.category.slice(1).toLowerCase()}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-jet">
                          {asset.location || (
                            <span className="text-gray-300">--</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                          {asset.serialNumber || (
                            <span className="text-gray-300 font-sans">--</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                              statusBadge[asset.status] ?? statusBadge.RETIRED
                            }`}
                          >
                            {asset.status.charAt(0) +
                              asset.status.slice(1).toLowerCase()}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <WizardToggle
                            assetId={asset.id}
                            eligible={asset.wizardEligible}
                          />
                        </td>
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openEdit(asset)}
                              className="rounded-md bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 transition-colors"
                            >
                              Edit
                            </button>
                            <DeleteAssetButton
                              assetId={asset.id}
                              assetName={asset.name}
                            />
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-gray-50/60">

                          <td colSpan={8} className="px-6 py-5">
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                              <SpecRow
                                label="Processor"
                                value={asset.processor}
                              />
                              <SpecRow
                                label="Graphics Card"
                                value={asset.graphicsCard}
                              />
                              <SpecRow label="RAM" value={asset.ram} />
                              <SpecRow label="Storage" value={asset.storage} />
                              <SpecRow
                                label="Motherboard"
                                value={asset.motherboard}
                              />
                              <SpecRow label="Case" value={asset.caseModel} />
                              <SpecRow label="PSU" value={asset.psu} />
                              <SpecRow
                                label="Serial Number"
                                value={asset.serialNumber}
                              />
                            </div>
                            {asset.notes && (
                              <div className="mt-5 border-t border-gray-200 pt-4">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                                  Notes
                                </span>
                                <p className="text-sm text-jet whitespace-pre-wrap mt-1">
                                  {asset.notes}
                                </p>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
