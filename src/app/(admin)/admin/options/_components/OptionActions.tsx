"use client";

import {
  archiveCategoryOption,
  deleteCategoryOption,
  updateCategoryOption,
} from "@/lib/actions/option-actions";
import type { CategoryOption } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { OptionForm } from "./OptionForm";

interface OptionActionsProps {
  option: CategoryOption;
  referenceCount: number;
}

export function OptionActions({ option, referenceCount }: OptionActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isArchived = option.archived;
  const canDelete = referenceCount === 0;

  function handleArchiveToggle() {
    setMenuOpen(false);
    setError(null);
    const verb = isArchived ? "unarchive" : "archive";
    const confirmed = confirm(`${verb === "archive" ? "Archive" : "Unarchive"} "${option.label}"?`);
    if (!confirmed) return;

    startTransition(async () => {
      const result = isArchived
        ? await updateCategoryOption(option.id, { archived: false })
        : await archiveCategoryOption(option.id);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  function handleDelete() {
    setMenuOpen(false);
    setError(null);
    if (!canDelete) {
      setError("Option is used by one or more bookings — archive it instead.");
      return;
    }
    const confirmed = confirm(
      `Delete "${option.label}"? This cannot be undone.`
    );
    if (!confirmed) return;

    startTransition(async () => {
      const result = await deleteCategoryOption(option.id);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="relative flex items-center gap-2">
      <button
        onClick={() => {
          setMenuOpen(false);
          setEditOpen(true);
        }}
        disabled={isPending}
        className="rounded-md bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 disabled:opacity-50 transition-colors"
      >
        Edit
      </button>
      <button
        onClick={() => setMenuOpen((v) => !v)}
        disabled={isPending}
        className="rounded-md bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 disabled:opacity-50 transition-colors"
      >
        {isPending ? "..." : "More"}
      </button>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute right-0 top-8 z-20 w-56 rounded-lg border border-gray-200 bg-white shadow-lg">
            <button
              onClick={handleArchiveToggle}
              className="block w-full text-left px-3 py-2 text-sm text-jet hover:bg-gray-50"
            >
              {isArchived ? "Unarchive" : "Archive"}
            </button>
            <button
              onClick={handleDelete}
              disabled={!canDelete}
              title={
                canDelete
                  ? ""
                  : "Referenced by existing bookings — archive instead"
              }
              className="block w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Delete
            </button>
          </div>
        </>
      )}

      <OptionForm
        open={editOpen}
        onClose={() => setEditOpen(false)}
        option={option}
      />

      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
