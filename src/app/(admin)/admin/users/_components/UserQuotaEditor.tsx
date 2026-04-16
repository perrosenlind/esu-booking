"use client";

import { setUserCategoryQuota } from "@/lib/actions/user-actions";
import type { AssetCategory } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

interface UserQuotaEditorProps {
  userId: string;
  quotas: { category: AssetCategory; quota: number }[];
  fallbackQuota: number;
}

const CATEGORY_ORDER: AssetCategory[] = [
  "COMPUTER",
  "CONSOLE",
  "NETWORK",
  "CAMERA",
  "OTHER",
];

const CATEGORY_LABEL: Record<AssetCategory, string> = {
  COMPUTER: "COMP",
  CONSOLE: "CONS",
  NETWORK: "NET",
  CAMERA: "CAM",
  OTHER: "OTH",
};

export function UserQuotaEditor({
  userId,
  quotas,
  fallbackQuota,
}: UserQuotaEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const initial = useMemo(() => {
    const map = {} as Record<AssetCategory, number>;
    for (const category of CATEGORY_ORDER) {
      const row = quotas.find((q) => q.category === category);
      map[category] = row ? row.quota : fallbackQuota;
    }
    return map;
  }, [quotas, fallbackQuota]);

  const [values, setValues] = useState<Record<AssetCategory, number>>(initial);

  const changedCategories = CATEGORY_ORDER.filter(
    (c) => values[c] !== initial[c]
  );
  const hasChanged = changedCategories.length > 0;

  function handleChange(category: AssetCategory, raw: string) {
    const parsed = parseInt(raw, 10);
    setValues((prev) => ({
      ...prev,
      [category]: Number.isNaN(parsed) ? 0 : parsed,
    }));
  }

  function handleSave() {
    setError(null);
    setSaved(false);

    startTransition(async () => {
      for (const category of changedCategories) {
        const result = await setUserCategoryQuota(
          userId,
          category,
          values[category]
        );
        if (!result.success) {
          setError(result.error);
          return;
        }
      }
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 2000);
    });
  }

  return (
    <div className="flex items-center gap-3">
      <div className="grid grid-cols-5 gap-1.5">
        {CATEGORY_ORDER.map((category) => {
          const v = values[category];
          const isUnlimited = v === -1;
          return (
            <div key={category} className="flex flex-col items-center">
              <label className="text-[10px] font-semibold text-gray-500 tracking-wide mb-0.5">
                {CATEGORY_LABEL[category]}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={-1}
                  value={v}
                  onChange={(e) => handleChange(category, e.target.value)}
                  title="-1 = unlimited, 0 = disabled, N = max concurrent"
                  className={`w-14 rounded-md border px-1.5 py-1 text-sm text-center focus:border-flame focus:ring-1 focus:ring-flame focus:outline-none tabular-nums ${
                    isUnlimited
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : v === 0
                      ? "border-red-200 bg-red-50 text-red-600"
                      : "border-gray-300 text-jet"
                  }`}
                />
                {isUnlimited && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 flex items-center justify-center text-base font-bold text-emerald-700"
                  >
                    ∞
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {hasChanged && (
        <button
          onClick={handleSave}
          disabled={isPending}
          className="rounded-md bg-flame px-2.5 py-1 text-xs font-medium text-white hover:bg-flame-hover disabled:opacity-50 transition-colors"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
      )}
      {saved && (
        <span className="text-xs text-emerald-600 font-medium transition-opacity duration-500">
          Saved
        </span>
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
