"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  getAvailabilitySnapshot,
  bookEventAssets,
} from "@/lib/actions/event-actions";
import { getActiveOptionsForCategory } from "@/lib/actions/option-actions";
import type {
  AvailabilitySnapshotEntry,
  EventBookingSummary,
  EventCategoryPick,
} from "@/lib/types";
import type { AssetCategory, CategoryOption } from "@prisma/client";

// ─── Constants ──────────────────────────────────────────

const CATEGORY_ORDER: AssetCategory[] = [
  "COMPUTER",
  "CONSOLE",
  "NETWORK",
  "CAMERA",
  "OTHER",
];

const CATEGORY_NAME: Record<AssetCategory, string> = {
  COMPUTER: "Computers",
  CONSOLE: "Consoles",
  NETWORK: "Network",
  CAMERA: "Cameras",
  OTHER: "Other",
};

const STEP_LABELS = ["Event", "Quantities", "Options", "Review"] as const;

// ─── Helpers ────────────────────────────────────────────

function parseChoices(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

function categoryIcon(category: AssetCategory) {
  const common = "w-5 h-5";
  switch (category) {
    case "COMPUTER":
      return (
        <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      );
    case "CONSOLE":
      return (
        <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case "NETWORK":
      return (
        <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
        </svg>
      );
    case "CAMERA":
      return (
        <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    case "OTHER":
    default:
      return (
        <svg className={common} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      );
  }
}

function formatDate(date: Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ─── Step indicator ─────────────────────────────────────

function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-3 mb-6 overflow-x-auto">
      {STEP_LABELS.map((label, idx) => {
        const stepNum = idx + 1;
        const active = stepNum === current;
        const done = stepNum < current;
        return (
          <li key={label} className="flex items-center gap-2 shrink-0">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                active
                  ? "bg-flame text-white"
                  : done
                  ? "bg-flame/20 text-flame"
                  : "bg-gray-200 text-gray-500"
              }`}
            >
              {stepNum}
            </span>
            <span
              className={`text-sm font-medium ${
                active ? "text-jet" : done ? "text-flame" : "text-gray-400"
              }`}
            >
              {label}
            </span>
            {idx < STEP_LABELS.length - 1 && (
              <span className="hidden sm:inline-block w-8 h-px bg-gray-200" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ─── Shared option renderer ─────────────────────────────

function OptionField({
  option,
  value,
  onChange,
}: {
  option: CategoryOption;
  value: string;
  onChange: (value: string) => void;
}) {
  const labelNode = (
    <label
      htmlFor={`option-${option.id}`}
      className="block text-sm font-medium text-gray-700 mb-1"
    >
      {option.label}
      {option.required && <span className="text-red-500"> *</span>}
    </label>
  );

  const inputClasses =
    "w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-jet focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors";

  if (option.type === "TEXT") {
    return (
      <div>
        {labelNode}
        <input
          id={`option-${option.id}`}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={option.required}
          className={inputClasses}
        />
        {option.helpText && (
          <p className="mt-1 text-xs text-gray-500">{option.helpText}</p>
        )}
      </div>
    );
  }

  if (option.type === "NUMBER") {
    return (
      <div>
        {labelNode}
        <input
          id={`option-${option.id}`}
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={option.required}
          className={inputClasses}
        />
        {option.helpText && (
          <p className="mt-1 text-xs text-gray-500">{option.helpText}</p>
        )}
      </div>
    );
  }

  if (option.type === "BOOLEAN") {
    const checked = value === "true";
    return (
      <div>
        <label className="flex items-center gap-2 select-none">
          <input
            id={`option-${option.id}`}
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked ? "true" : "false")}
            className="h-4 w-4 rounded border-gray-300 text-flame focus:ring-flame"
          />
          <span className="text-sm text-jet">
            {option.label}
            {option.required && <span className="text-red-500"> *</span>}
          </span>
        </label>
        {option.helpText && (
          <p className="mt-1 text-xs text-gray-500">{option.helpText}</p>
        )}
      </div>
    );
  }

  if (option.type === "SELECT") {
    const choices = parseChoices(option.selectChoices);
    return (
      <div>
        {labelNode}
        <select
          id={`option-${option.id}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={option.required}
          className={`${inputClasses} bg-white`}
        >
          {!option.required && <option value="">-- Select --</option>}
          {choices.map((choice) => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
        {option.helpText && (
          <p className="mt-1 text-xs text-gray-500">{option.helpText}</p>
        )}
      </div>
    );
  }

  return null;
}

// ─── Types for wizard state ─────────────────────────────

interface EventDetails {
  name: string;
  startDate: string;
  endDate: string;
  preferredLocation: string;
}

type OptionValuesByCategory = Partial<
  Record<AssetCategory, Record<string, string>>
>;

type CategoryOptionsMap = Partial<Record<AssetCategory, CategoryOption[]>>;

// ─── Wizard ─────────────────────────────────────────────

export function EventWizard() {
  const [step, setStep] = useState(1);

  // Step 1 state
  const tomorrow = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  }, []);

  const [details, setDetails] = useState<EventDetails>({
    name: "",
    startDate: "",
    endDate: "",
    preferredLocation: "",
  });

  // Step 2 state
  const [snapshot, setSnapshot] = useState<
    AvailabilitySnapshotEntry[] | null
  >(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Partial<Record<AssetCategory, number>>>(
    {}
  );

  // Step 3 state
  const [categoryOptions, setCategoryOptions] = useState<CategoryOptionsMap>(
    {}
  );
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionValues, setOptionValues] = useState<OptionValuesByCategory>({});

  // Step 4 state
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [summary, setSummary] = useState<EventBookingSummary | null>(null);
  const [isPending, startTransition] = useTransition();

  // ── Step 1 validation ──
  const step1Valid = useMemo(() => {
    const name = details.name.trim();
    if (!name || name.length > 100) return false;
    if (!details.startDate || !details.endDate) return false;
    if (details.startDate < tomorrow) return false;
    if (details.endDate < details.startDate) return false;
    return true;
  }, [details, tomorrow]);

  // ── Fetch availability when entering step 2 ──
  useEffect(() => {
    if (step !== 2) return;
    if (!step1Valid) return;

    let cancelled = false;
    setSnapshotLoading(true);
    setSnapshotError(null);

    const start = new Date(details.startDate + "T00:00:00");
    const end = new Date(details.endDate + "T23:59:59");

    getAvailabilitySnapshot(start, end)
      .then((result) => {
        if (cancelled) return;
        if (result.success) {
          setSnapshot(result.data);
        } else {
          setSnapshotError(result.error);
        }
      })
      .finally(() => {
        if (!cancelled) setSnapshotLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // ── Picked categories (count > 0) ──
  const pickedCategories = useMemo(() => {
    return CATEGORY_ORDER.filter((c) => (counts[c] ?? 0) > 0);
  }, [counts]);

  const totalPicked = useMemo(
    () =>
      CATEGORY_ORDER.reduce((sum, c) => sum + (counts[c] ?? 0), 0),
    [counts]
  );

  // ── Fetch options when entering step 3 ──
  useEffect(() => {
    if (step !== 3) return;
    if (pickedCategories.length === 0) return;

    let cancelled = false;
    setOptionsLoading(true);

    Promise.all(
      pickedCategories.map(async (category) => {
        const result = await getActiveOptionsForCategory(category);
        return [category, result] as const;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        const next: CategoryOptionsMap = {};
        for (const [category, result] of entries) {
          if (result.success) {
            next[category] = result.data;
          } else {
            next[category] = [];
          }
        }
        setCategoryOptions(next);

        // Initialize values from defaults
        setOptionValues((prev) => {
          const updated: OptionValuesByCategory = { ...prev };
          for (const [category, result] of entries) {
            if (!result.success) continue;
            const existing = updated[category] ?? {};
            const perCategory: Record<string, string> = { ...existing };
            for (const opt of result.data) {
              if (perCategory[opt.id] === undefined) {
                if (opt.defaultValue !== null && opt.defaultValue !== undefined) {
                  perCategory[opt.id] = opt.defaultValue;
                } else if (opt.type === "BOOLEAN") {
                  perCategory[opt.id] = "false";
                } else {
                  perCategory[opt.id] = "";
                }
              }
            }
            updated[category] = perCategory;
          }
          return updated;
        });
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const hasAnyOptions = useMemo(() => {
    return pickedCategories.some(
      (c) => (categoryOptions[c]?.length ?? 0) > 0
    );
  }, [pickedCategories, categoryOptions]);

  // ── Handlers ──

  function updateCount(category: AssetCategory, raw: string) {
    const entry = snapshot?.find((e) => e.category === category);
    if (!entry) return;
    const max =
      entry.quotaRemaining === null
        ? entry.available
        : Math.min(entry.available, entry.quotaRemaining);
    const parsed = Number.parseInt(raw, 10);
    const value = Number.isFinite(parsed) ? Math.max(0, Math.min(max, parsed)) : 0;
    setCounts((prev) => ({ ...prev, [category]: value }));
  }

  function setOptionValue(
    category: AssetCategory,
    optionId: string,
    value: string
  ) {
    setOptionValues((prev) => {
      const existing = prev[category] ?? {};
      return {
        ...prev,
        [category]: { ...existing, [optionId]: value },
      };
    });
  }

  function validateOptionsStep(): string | null {
    for (const category of pickedCategories) {
      const opts = categoryOptions[category] ?? [];
      const values = optionValues[category] ?? {};
      for (const opt of opts) {
        if (!opt.required) continue;
        const raw = values[opt.id] ?? "";
        if (!raw || raw.trim() === "") {
          return `"${opt.label}" is required for ${CATEGORY_NAME[category]}`;
        }
      }
    }
    return null;
  }

  function buildPicks(): EventCategoryPick[] {
    const picks: EventCategoryPick[] = [];
    for (const category of pickedCategories) {
      const count = counts[category] ?? 0;
      const opts = categoryOptions[category] ?? [];
      const values = optionValues[category] ?? {};
      const optionValuesPayload: { categoryOptionId: string; value: string }[] = [];
      for (const opt of opts) {
        const raw = values[opt.id] ?? "";
        if (!opt.required && raw.trim() === "") continue;
        if (raw === "" && !opt.required) continue;
        optionValuesPayload.push({ categoryOptionId: opt.id, value: raw });
      }
      picks.push({
        category,
        count,
        optionValues:
          optionValuesPayload.length > 0 ? optionValuesPayload : undefined,
      });
    }
    return picks;
  }

  function handleSubmit() {
    setSubmitError(null);
    const optError = validateOptionsStep();
    if (optError) {
      setSubmitError(optError);
      return;
    }

    const start = new Date(details.startDate + "T00:00:00");
    const end = new Date(details.endDate + "T23:59:59");

    startTransition(async () => {
      const result = await bookEventAssets({
        eventName: details.name.trim(),
        startDate: start,
        endDate: end,
        preferredLocation: details.preferredLocation.trim() || undefined,
        picks: buildPicks(),
      });
      if (result.success) {
        setSummary(result.data);
      } else {
        setSubmitError(result.error);
      }
    });
  }

  // ── Success screen ──
  if (summary) {
    return <EventBookedSuccess summary={summary} />;
  }

  return (
    <div>
      <StepIndicator current={step} />

      {step === 1 && (
        <Step1Details
          details={details}
          setDetails={setDetails}
          tomorrow={tomorrow}
          canAdvance={step1Valid}
          onNext={() => setStep(2)}
        />
      )}

      {step === 2 && (
        <Step2Quantities
          snapshot={snapshot}
          loading={snapshotLoading}
          error={snapshotError}
          counts={counts}
          updateCount={updateCount}
          totalPicked={totalPicked}
          onBack={() => setStep(1)}
          onNext={() => setStep(3)}
        />
      )}

      {step === 3 && (
        <Step3Options
          pickedCategories={pickedCategories}
          counts={counts}
          categoryOptions={categoryOptions}
          optionValues={optionValues}
          loading={optionsLoading}
          setOptionValue={setOptionValue}
          hasAnyOptions={hasAnyOptions}
          onBack={() => setStep(2)}
          onNext={() => {
            const err = validateOptionsStep();
            if (err) {
              setSubmitError(err);
              return;
            }
            setSubmitError(null);
            setStep(4);
          }}
          error={submitError}
        />
      )}

      {step === 4 && (
        <Step4Review
          details={details}
          pickedCategories={pickedCategories}
          counts={counts}
          categoryOptions={categoryOptions}
          optionValues={optionValues}
          error={submitError}
          isPending={isPending}
          onBack={() => setStep(3)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}

// ─── Step 1 ─────────────────────────────────────────────

function Step1Details({
  details,
  setDetails,
  tomorrow,
  canAdvance,
  onNext,
}: {
  details: EventDetails;
  setDetails: (d: EventDetails) => void;
  tomorrow: string;
  canAdvance: boolean;
  onNext: () => void;
}) {
  const inputClasses =
    "w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm text-jet focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors";

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-jet">
          Event details
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Tell us about the event you need assets for.
        </p>
      </div>

      <div>
        <label
          htmlFor="eventName"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Event name
        </label>
        <input
          id="eventName"
          type="text"
          value={details.name}
          onChange={(e) => setDetails({ ...details, name: e.target.value })}
          maxLength={100}
          required
          placeholder="e.g. Regional LAN tournament"
          className={inputClasses}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="startDate"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Start date
          </label>
          <input
            id="startDate"
            type="date"
            min={tomorrow}
            value={details.startDate}
            onChange={(e) =>
              setDetails({ ...details, startDate: e.target.value })
            }
            required
            className={inputClasses}
          />
        </div>
        <div>
          <label
            htmlFor="endDate"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            End date
          </label>
          <input
            id="endDate"
            type="date"
            min={details.startDate || tomorrow}
            value={details.endDate}
            onChange={(e) =>
              setDetails({ ...details, endDate: e.target.value })
            }
            required
            className={inputClasses}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="preferredLocation"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Preferred location <span className="text-gray-400">(optional)</span>
        </label>
        <input
          id="preferredLocation"
          type="text"
          value={details.preferredLocation}
          onChange={(e) =>
            setDetails({ ...details, preferredLocation: e.target.value })
          }
          placeholder="e.g. Jönköping, Värnamo"
          className={inputClasses}
        />
        <p className="mt-1 text-xs text-gray-500">
          If set, assets at this location will be preferred when available.
        </p>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onNext}
          disabled={!canAdvance}
          className="px-6 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
    </div>
  );
}

// ─── Step 2 ─────────────────────────────────────────────

function Step2Quantities({
  snapshot,
  loading,
  error,
  counts,
  updateCount,
  totalPicked,
  onBack,
  onNext,
}: {
  snapshot: AvailabilitySnapshotEntry[] | null;
  loading: boolean;
  error: string | null;
  counts: Partial<Record<AssetCategory, number>>;
  updateCount: (category: AssetCategory, raw: string) => void;
  totalPicked: number;
  onBack: () => void;
  onNext: () => void;
}) {
  const canAdvance = totalPicked > 0;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-jet">
          Pick quantities
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">
          How many of each asset category do you need?
        </p>
      </div>

      {loading && (
        <div className="py-8 text-center text-sm text-gray-400">
          Loading availability...
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && snapshot && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {snapshot.map((entry) => {
            const max =
              entry.quotaRemaining === null
                ? entry.available
                : Math.min(entry.available, entry.quotaRemaining);
            const disabled = max === 0;
            const current = counts[entry.category] ?? 0;
            return (
              <div
                key={entry.category}
                className={`rounded-lg border p-4 ${
                  disabled
                    ? "border-gray-200 bg-gray-50"
                    : "border-gray-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-2 mb-2 text-jet">
                  {categoryIcon(entry.category)}
                  <span className="font-semibold text-sm">
                    {CATEGORY_NAME[entry.category]}
                  </span>
                </div>
                <div className="text-xs text-gray-500 space-y-0.5 mb-3">
                  <p>
                    <span className="tabular-nums font-medium text-jet">
                      {entry.available}
                    </span>{" "}
                    available
                  </p>
                  <p>
                    Your remaining quota:{" "}
                    <span className="tabular-nums font-medium text-jet">
                      {entry.quotaRemaining === null
                        ? "unlimited"
                        : entry.quotaRemaining}
                    </span>
                  </p>
                </div>
                <input
                  type="number"
                  min={0}
                  max={max}
                  value={current}
                  disabled={disabled}
                  onChange={(e) => updateCount(entry.category, e.target.value)}
                  className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-sm text-jet tabular-nums focus:ring-2 focus:ring-flame focus:border-flame outline-none disabled:bg-gray-100 disabled:text-gray-400"
                />
                {disabled && (
                  <p className="mt-1 text-xs text-gray-400">Unavailable</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
        <p className="text-sm text-gray-600">
          Total picked:{" "}
          <span className="tabular-nums font-semibold text-jet">
            {totalPicked}
          </span>
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 bg-white text-jet font-semibold text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
          >
            Back
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!canAdvance}
            className="px-6 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Step 3 ─────────────────────────────────────────────

function Step3Options({
  pickedCategories,
  counts,
  categoryOptions,
  optionValues,
  loading,
  setOptionValue,
  hasAnyOptions,
  onBack,
  onNext,
  error,
}: {
  pickedCategories: AssetCategory[];
  counts: Partial<Record<AssetCategory, number>>;
  categoryOptions: CategoryOptionsMap;
  optionValues: OptionValuesByCategory;
  loading: boolean;
  setOptionValue: (
    category: AssetCategory,
    optionId: string,
    value: string
  ) => void;
  hasAnyOptions: boolean;
  onBack: () => void;
  onNext: () => void;
  error: string | null;
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-jet">
          Additional options
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Extra details required for the picked asset categories.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && (
        <div className="py-8 text-center text-sm text-gray-400">
          Loading options...
        </div>
      )}

      {!loading && !hasAnyOptions && (
        <div className="rounded-lg bg-flame/5 border border-flame/20 p-3 text-sm text-jet">
          No additional options required for your selection.
        </div>
      )}

      {!loading && hasAnyOptions && (
        <div className="space-y-6">
          {pickedCategories.map((category) => {
            const opts = categoryOptions[category] ?? [];
            if (opts.length === 0) return null;
            const values = optionValues[category] ?? {};
            const count = counts[category] ?? 0;
            return (
              <div
                key={category}
                className="rounded-lg border border-gray-200 p-4 space-y-4"
              >
                <div className="flex items-center gap-2 text-jet">
                  {categoryIcon(category)}
                  <h3 className="font-semibold text-sm">
                    {CATEGORY_NAME[category]}{" "}
                    <span className="text-xs text-gray-500 font-normal">
                      (applies to all {count} booking{count !== 1 ? "s" : ""})
                    </span>
                  </h3>
                </div>
                <div className="space-y-4">
                  {opts.map((opt) => (
                    <OptionField
                      key={opt.id}
                      option={opt}
                      value={values[opt.id] ?? ""}
                      onChange={(v) => setOptionValue(category, opt.id, v)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 bg-white text-jet font-semibold text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={loading}
          className="px-6 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
    </div>
  );
}

// ─── Step 4 ─────────────────────────────────────────────

function Step4Review({
  details,
  pickedCategories,
  counts,
  categoryOptions,
  optionValues,
  error,
  isPending,
  onBack,
  onSubmit,
}: {
  details: EventDetails;
  pickedCategories: AssetCategory[];
  counts: Partial<Record<AssetCategory, number>>;
  categoryOptions: CategoryOptionsMap;
  optionValues: OptionValuesByCategory;
  error: string | null;
  isPending: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-5">
      <div>
        <h2 className="font-heading text-lg font-semibold text-jet">
          Review your booking
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Double-check the details before submitting.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <dl className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm space-y-1">
        <div className="flex gap-2">
          <dt className="text-gray-500 w-28 shrink-0">Event</dt>
          <dd className="font-medium text-jet">{details.name}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-gray-500 w-28 shrink-0">Dates</dt>
          <dd className="font-medium text-jet">
            {formatDate(new Date(details.startDate))} —{" "}
            {formatDate(new Date(details.endDate))}
          </dd>
        </div>
        {details.preferredLocation.trim() && (
          <div className="flex gap-2">
            <dt className="text-gray-500 w-28 shrink-0">Location</dt>
            <dd className="font-medium text-jet">
              {details.preferredLocation}
            </dd>
          </div>
        )}
      </dl>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-jet">Requested assets</h3>
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {pickedCategories.map((category) => {
            const count = counts[category] ?? 0;
            const opts = categoryOptions[category] ?? [];
            const values = optionValues[category] ?? {};
            const optLines = opts
              .map((opt) => {
                const raw = values[opt.id] ?? "";
                if (!raw) return null;
                return `${opt.label}: ${raw}`;
              })
              .filter(Boolean);
            return (
              <li key={category} className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-jet">
                    {categoryIcon(category)}
                    <span className="font-medium text-sm">
                      <span className="tabular-nums">{count}</span> ×{" "}
                      {category}
                    </span>
                  </div>
                </div>
                {optLines.length > 0 && (
                  <ul className="mt-1 ml-7 text-xs text-gray-500 list-disc list-inside">
                    {optLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={onBack}
          disabled={isPending}
          className="px-5 py-2.5 bg-white text-jet font-semibold text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={isPending}
          className="px-6 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isPending ? "Booking..." : "Book event"}
        </button>
      </div>
    </div>
  );
}

// ─── Success screen ─────────────────────────────────────

function EventBookedSuccess({ summary }: { summary: EventBookingSummary }) {
  const hasShortfalls = summary.results.some((r) => r.shortfall > 0);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-4">
        <h2 className="font-heading text-lg font-bold text-emerald-800">
          Event booked!
        </h2>
        <p className="text-sm text-emerald-700 mt-0.5">
          {summary.totalAssigned} of {summary.totalRequested} requested asset
          {summary.totalRequested !== 1 ? "s" : ""} reserved for{" "}
          <span className="font-medium">{summary.eventName}</span>.
        </p>
      </div>

      {hasShortfalls && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 text-sm text-amber-800">
          Some categories could not be fully fulfilled. Review the details
          below.
        </div>
      )}

      <ul className="divide-y divide-gray-100">
        {summary.results.map((result) => (
          <ResultRow key={result.category} result={result} />
        ))}
      </ul>

      <div className="px-6 py-4 border-t border-gray-100 flex justify-end">
        <Link
          href="/dashboard/bookings"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors"
        >
          Go to my bookings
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
              d="M14 5l7 7m0 0l-7 7m7-7H3"
            />
          </svg>
        </Link>
      </div>
    </div>
  );
}

function ResultRow({
  result,
}: {
  result: EventBookingSummary["results"][number];
}) {
  const [expanded, setExpanded] = useState(false);
  const shortfall = result.shortfall > 0;

  return (
    <li className="px-6 py-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-jet">
          {categoryIcon(result.category)}
          <span className="font-medium text-sm">
            {CATEGORY_NAME[result.category]}
          </span>
        </div>
        <span className="text-sm text-gray-600 tabular-nums">
          {result.assigned} / {result.requested} assigned
        </span>
      </div>

      {shortfall && (
        <div className="mt-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
          Shortfall of {result.shortfall}
          {result.reason ? ` — ${result.reason}` : ""}.
        </div>
      )}

      {result.assetNames.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="text-xs font-medium text-flame hover:text-flame-hover"
          >
            {expanded ? "Hide" : "Show"} assigned assets (
            {result.assetNames.length})
          </button>
          {expanded && (
            <ul className="mt-1 ml-4 text-xs text-gray-600 list-disc space-y-0.5">
              {result.assetNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
