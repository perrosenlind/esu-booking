"use client";

import { createAsset, updateAsset } from "@/lib/actions/asset-actions";
import type { Asset, AssetCategory, AssetStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const categories: AssetCategory[] = [
  "COMPUTER",
  "CONSOLE",
  "NETWORK",
  "CAMERA",
  "OTHER",
];

const statuses: AssetStatus[] = ["AVAILABLE", "MAINTENANCE", "RETIRED"];

interface AssetFormProps {
  asset?: Asset;
  onClose: () => void;
}

function normalize(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function AssetForm({ asset, onClose }: AssetFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Basic info
  const [name, setName] = useState(asset?.name ?? "");
  const [description, setDescription] = useState(asset?.description ?? "");
  const [category, setCategory] = useState<AssetCategory>(
    asset?.category ?? "COMPUTER"
  );
  const [status, setStatus] = useState<AssetStatus>(
    asset?.status ?? "AVAILABLE"
  );
  const [wizardEligible, setWizardEligible] = useState<boolean>(
    asset?.wizardEligible ?? true
  );

  // CMDB
  const [serialNumber, setSerialNumber] = useState(asset?.serialNumber ?? "");
  const [location, setLocation] = useState(asset?.location ?? "");
  const [notes, setNotes] = useState(asset?.notes ?? "");

  // Hardware specs
  const [graphicsCard, setGraphicsCard] = useState(asset?.graphicsCard ?? "");
  const [caseModel, setCaseModel] = useState(asset?.caseModel ?? "");
  const [motherboard, setMotherboard] = useState(asset?.motherboard ?? "");
  const [processor, setProcessor] = useState(asset?.processor ?? "");
  const [ram, setRam] = useState(asset?.ram ?? "");
  const [storage, setStorage] = useState(asset?.storage ?? "");
  const [psu, setPsu] = useState(asset?.psu ?? "");

  const isComputer = category === "COMPUTER";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = asset
        ? await updateAsset(asset.id, {
            name: name.trim(),
            description: description.trim(),
            category,
            status,
            wizardEligible,
            serialNumber: normalizeNullable(serialNumber),
            location: normalizeNullable(location),
            notes: normalizeNullable(notes),
            graphicsCard: normalizeNullable(graphicsCard),
            caseModel: normalizeNullable(caseModel),
            motherboard: normalizeNullable(motherboard),
            processor: normalizeNullable(processor),
            ram: normalizeNullable(ram),
            storage: normalizeNullable(storage),
            psu: normalizeNullable(psu),
          })
        : await createAsset({
            name: name.trim(),
            description: description.trim(),
            category,
            status,
            wizardEligible,
            serialNumber: normalize(serialNumber),
            location: normalize(location),
            notes: normalize(notes),
            graphicsCard: normalize(graphicsCard),
            caseModel: normalize(caseModel),
            motherboard: normalize(motherboard),
            processor: normalize(processor),
            ram: normalize(ram),
            storage: normalize(storage),
            psu: normalize(psu),
          });

      if (result.success) {
        router.refresh();
        onClose();
      } else {
        setError(result.error);
      }
    });
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-jet focus:border-flame focus:ring-1 focus:ring-flame focus:outline-none";
  const labelClass = "block text-sm font-medium text-jet mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-semibold font-heading text-jet">
              {asset ? "Edit Asset" : "Add Asset"}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Configuration Management Database entry
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-gray-400 hover:text-jet transition-colors"
            aria-label="Close"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0"
        >
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Basic info */}
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3 font-heading">
                Basic Info
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className={labelClass}>
                    Name <span className="text-flame">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. Gaming PC #1"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className={labelClass}>Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    className={`${inputClass} resize-none`}
                    placeholder="Optional description..."
                  />
                </div>

                <div>
                  <label className={labelClass}>Category</label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as AssetCategory)
                    }
                    className={inputClass}
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c.charAt(0) + c.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AssetStatus)}
                    className={inputClass}
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0) + s.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wizardEligible}
                    onChange={(e) => setWizardEligible(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-flame focus:ring-flame"
                  />
                  <span className="text-sm text-jet">
                    Allocatable by event wizard
                  </span>
                </label>
                <p className="text-xs text-gray-500 mt-1 ml-6">
                  When unchecked, this asset is still bookable directly but
                  won&apos;t be auto-assigned by the event booking wizard.
                </p>
              </div>
            </section>

            {/* CMDB */}
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3 font-heading">
                CMDB
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Serial Number</label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. SN-00342-A"
                  />
                </div>

                <div>
                  <label className={labelClass}>Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. Jönköping"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className={labelClass}>Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    className={`${inputClass} resize-none`}
                    placeholder="Internal notes, quirks, accessories..."
                  />
                </div>
              </div>
            </section>

            {/* Hardware specs */}
            <section>
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 font-heading">
                  Hardware Specs
                </h3>
                {!isComputer && (
                  <span className="text-xs text-gray-400">
                    Typically used for Computer category
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Graphics Card</label>
                  <input
                    type="text"
                    value={graphicsCard}
                    onChange={(e) => setGraphicsCard(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. RTX 4070"
                  />
                </div>

                <div>
                  <label className={labelClass}>Processor</label>
                  <input
                    type="text"
                    value={processor}
                    onChange={(e) => setProcessor(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. Intel Core i7-13700K"
                  />
                </div>

                <div>
                  <label className={labelClass}>Motherboard</label>
                  <input
                    type="text"
                    value={motherboard}
                    onChange={(e) => setMotherboard(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. ASUS ROG Strix Z790"
                  />
                </div>

                <div>
                  <label className={labelClass}>Case</label>
                  <input
                    type="text"
                    value={caseModel}
                    onChange={(e) => setCaseModel(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. Fractal Design Meshify 2"
                  />
                </div>

                <div>
                  <label className={labelClass}>RAM</label>
                  <input
                    type="text"
                    value={ram}
                    onChange={(e) => setRam(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. 32 GB DDR5-6000"
                  />
                </div>

                <div>
                  <label className={labelClass}>Storage</label>
                  <input
                    type="text"
                    value={storage}
                    onChange={(e) => setStorage(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. 1 TB NVMe SSD"
                  />
                </div>

                <div>
                  <label className={labelClass}>PSU</label>
                  <input
                    type="text"
                    value={psu}
                    onChange={(e) => setPsu(e.target.value)}
                    className={inputClass}
                    placeholder="e.g. Corsair RM850x 850W"
                  />
                </div>
              </div>
            </section>
          </div>

          <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/50 rounded-b-xl">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-flame px-4 py-2 text-sm font-medium text-white hover:bg-flame-hover disabled:opacity-50 transition-colors"
            >
              {isPending
                ? "Saving..."
                : asset
                ? "Update Asset"
                : "Create Asset"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
