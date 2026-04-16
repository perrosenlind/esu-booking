"use client";

import { setCategoryWizardEnabled } from "@/lib/actions/settings-actions";
import type { AssetCategory } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const CATEGORY_NAME: Record<AssetCategory, string> = {
  COMPUTER: "Computers",
  CONSOLE: "Consoles",
  NETWORK: "Network",
  CAMERA: "Cameras",
  OTHER: "Other",
};

interface CategoryWizardTogglesProps {
  settings: { category: AssetCategory; wizardEnabled: boolean }[];
}

export function CategoryWizardToggles({ settings }: CategoryWizardTogglesProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [local, setLocal] = useState(settings);

  function toggle(category: AssetCategory) {
    const current = local.find((s) => s.category === category);
    const next = !(current?.wizardEnabled ?? true);
    setLocal((prev) =>
      prev.map((s) =>
        s.category === category ? { ...s, wizardEnabled: next } : s
      )
    );
    startTransition(async () => {
      const result = await setCategoryWizardEnabled(category, next);
      if (!result.success) {
        alert(result.error);
        setLocal((prev) =>
          prev.map((s) =>
            s.category === category ? { ...s, wizardEnabled: !next } : s
          )
        );
      }
      router.refresh();
    });
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div>
          <h2 className="font-heading text-sm font-semibold text-jet">
            Event wizard categories
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Categories with the toggle off are hidden from the event booking
            wizard entirely. Assets can still be booked individually.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {local.map((s) => (
          <button
            key={s.category}
            onClick={() => toggle(s.category)}
            disabled={isPending}
            className={`flex items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors ${
              s.wizardEnabled
                ? "border-flame/30 bg-flame/5 hover:bg-flame/10"
                : "border-gray-200 bg-gray-50 hover:bg-gray-100"
            } disabled:opacity-60`}
          >
            <span className="text-sm font-medium text-jet">
              {CATEGORY_NAME[s.category]}
            </span>
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors shrink-0 ${
                s.wizardEnabled ? "bg-flame" : "bg-gray-300"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  s.wizardEnabled ? "translate-x-5" : "translate-x-1"
                }`}
              />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
