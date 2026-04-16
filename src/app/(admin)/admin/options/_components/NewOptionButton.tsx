"use client";

import type { AssetCategory } from "@prisma/client";
import { useState } from "react";
import { OptionForm } from "./OptionForm";

interface NewOptionButtonProps {
  defaultCategory?: AssetCategory;
}

export function NewOptionButton({ defaultCategory }: NewOptionButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg bg-flame px-4 py-2 text-sm font-semibold text-white hover:bg-flame-hover transition-colors"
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
        Add option
      </button>

      <OptionForm
        open={open}
        onClose={() => setOpen(false)}
        defaultCategory={defaultCategory}
      />
    </>
  );
}
