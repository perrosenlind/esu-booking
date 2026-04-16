"use client";

import {
  createCategoryOption,
  updateCategoryOption,
} from "@/lib/actions/option-actions";
import type {
  CreateCategoryOptionInput,
  UpdateCategoryOptionInput,
} from "@/lib/types";
import type { AssetCategory, CategoryOption, OptionType } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

const categoryOptions: { value: AssetCategory; label: string }[] = [
  { value: "COMPUTER", label: "Computer" },
  { value: "CONSOLE", label: "Console" },
  { value: "NETWORK", label: "Network" },
  { value: "CAMERA", label: "Camera" },
  { value: "OTHER", label: "Other" },
];

const typeOptions: { value: OptionType; label: string }[] = [
  { value: "TEXT", label: "Text" },
  { value: "NUMBER", label: "Number" },
  { value: "BOOLEAN", label: "Yes / No" },
  { value: "SELECT", label: "Dropdown (Select)" },
];

interface OptionFormProps {
  open: boolean;
  onClose: () => void;
  // If defined → editing, otherwise → creating.
  option?: CategoryOption | null;
  // Default category for the create form. Ignored when editing.
  defaultCategory?: AssetCategory;
}

function parseChoices(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map((v) => String(v));
    return [];
  } catch {
    return [];
  }
}

export function OptionForm({
  open,
  onClose,
  option,
  defaultCategory,
}: OptionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!option;

  const [category, setCategory] = useState<AssetCategory>(
    option?.category ?? defaultCategory ?? "COMPUTER"
  );
  const [label, setLabel] = useState(option?.label ?? "");
  const [type, setType] = useState<OptionType>(option?.type ?? "TEXT");
  const [required, setRequired] = useState(option?.required ?? false);
  const [sortOrder, setSortOrder] = useState(option?.sortOrder ?? 0);
  const [defaultValue, setDefaultValue] = useState(option?.defaultValue ?? "");
  const [helpText, setHelpText] = useState(option?.helpText ?? "");
  const [choices, setChoices] = useState<string[]>(
    parseChoices(option?.selectChoices ?? null)
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCategory(option?.category ?? defaultCategory ?? "COMPUTER");
    setLabel(option?.label ?? "");
    setType(option?.type ?? "TEXT");
    setRequired(option?.required ?? false);
    setSortOrder(option?.sortOrder ?? 0);
    setDefaultValue(option?.defaultValue ?? "");
    setHelpText(option?.helpText ?? "");
    setChoices(parseChoices(option?.selectChoices ?? null));
  }, [open, option, defaultCategory]);

  function addChoice() {
    setChoices((prev) => [...prev, ""]);
  }

  function updateChoice(index: number, value: string) {
    setChoices((prev) => prev.map((c, i) => (i === index ? value : c)));
  }

  function removeChoice(index: number) {
    setChoices((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setError("Label is required.");
      return;
    }

    let cleanedChoices: string[] | undefined;
    if (type === "SELECT") {
      cleanedChoices = choices.map((c) => c.trim()).filter(Boolean);
      if (cleanedChoices.length < 2) {
        setError("Select options require at least 2 choices.");
        return;
      }
    }

    startTransition(async () => {
      if (isEditing && option) {
        const payload: UpdateCategoryOptionInput = {
          label: trimmedLabel,
          type,
          required,
          sortOrder,
          defaultValue,
          helpText,
        };
        if (type === "SELECT") {
          payload.selectChoices = cleanedChoices;
        }
        const result = await updateCategoryOption(option.id, payload);
        if (result.success) {
          onClose();
          router.refresh();
        } else {
          setError(result.error);
        }
      } else {
        const payload: CreateCategoryOptionInput = {
          category,
          label: trimmedLabel,
          type,
          required,
          sortOrder,
          defaultValue,
          helpText,
        };
        if (type === "SELECT") {
          payload.selectChoices = cleanedChoices;
        }
        const result = await createCategoryOption(payload);
        if (result.success) {
          onClose();
          router.refresh();
        } else {
          setError(result.error);
        }
      }
    });
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-gray-100 px-6 py-4">
          <h3 className="font-heading text-lg font-bold text-jet">
            {isEditing ? "Edit option" : "New booking option"}
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-jet mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AssetCategory)}
              disabled={isEditing}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20 disabled:bg-gray-50 disabled:text-gray-500"
            >
              {categoryOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            {isEditing && (
              <p className="text-xs text-gray-400 mt-1">
                Category is fixed after creation.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-jet mb-1">
              Label <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Operating system"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-jet mb-1">
                Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as OptionType)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
              >
                {typeOptions.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-jet mb-1">
                Sort order
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10);
                  setSortOrder(Number.isNaN(n) ? 0 : n);
                }}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-flame focus:ring-flame"
            />
            <span className="text-sm text-jet">Required field</span>
          </label>

          {type === "SELECT" && (
            <div>
              <label className="block text-sm font-medium text-jet mb-1">
                Choices <span className="text-red-500">*</span>
              </label>
              <div className="space-y-2">
                {choices.map((choice, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={choice}
                      onChange={(e) => updateChoice(i, e.target.value)}
                      placeholder={`Choice ${i + 1}`}
                      className="flex-1 rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                    />
                    <button
                      type="button"
                      onClick={() => removeChoice(i)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addChoice}
                  className="rounded-lg border border-dashed border-gray-300 px-3 py-2 text-sm font-medium text-gray-600 hover:border-flame hover:text-flame w-full"
                >
                  + Add choice
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                At least 2 choices are required.
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-jet mb-1">
              Default value
            </label>
            <input
              type="text"
              value={defaultValue}
              onChange={(e) => setDefaultValue(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-jet mb-1">
              Help text
            </label>
            <input
              type="text"
              value={helpText}
              onChange={(e) => setHelpText(e.target.value)}
              placeholder="Short explanation shown under the field"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-flame px-4 py-2 text-sm font-semibold text-white hover:bg-flame-hover disabled:opacity-50"
            >
              {isPending
                ? "Saving..."
                : isEditing
                  ? "Save changes"
                  : "Create option"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
