"use client";

import { setAssetWizardEligible } from "@/lib/actions/asset-actions";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";

interface WizardToggleProps {
  assetId: string;
  eligible: boolean;
}

export function WizardToggle({ assetId, eligible }: WizardToggleProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(eligible);

  function handleToggle() {
    const next = !optimistic;
    startTransition(async () => {
      setOptimistic(next);
      const result = await setAssetWizardEligible(assetId, next);
      if (result.success) {
        router.refresh();
      } else {
        // Revert on error by refreshing
        router.refresh();
        alert(result.error);
      }
    });
  }

  return (
    <button
      onClick={handleToggle}
      disabled={isPending}
      title={
        optimistic
          ? "Allocatable by event wizard. Click to exclude."
          : "Excluded from wizard. Click to include."
      }
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
        optimistic ? "bg-flame" : "bg-gray-300"
      } ${isPending ? "opacity-60" : ""}`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
          optimistic ? "translate-x-5" : "translate-x-1"
        }`}
      />
    </button>
  );
}
