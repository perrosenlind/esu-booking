"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createBooking } from "@/lib/actions/booking-actions";
import type { CategoryOption } from "@prisma/client";

function parseChoices(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

function initialValuesFor(options: CategoryOption[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const option of options) {
    if (option.defaultValue !== null && option.defaultValue !== undefined) {
      out[option.id] = option.defaultValue;
    } else if (option.type === "BOOLEAN") {
      out[option.id] = "false";
    } else {
      out[option.id] = "";
    }
  }
  return out;
}

export function BookingForm({
  assetId,
  options,
}: {
  assetId: string;
  options: CategoryOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [eventName, setEventName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const initialValues = useMemo(() => initialValuesFor(options), [options]);
  const [optionValues, setOptionValues] =
    useState<Record<string, string>>(initialValues);

  // Minimum date is tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split("T")[0];

  function setOption(id: string, value: string) {
    setOptionValues((prev) => ({ ...prev, [id]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedEventName = eventName.trim();
    if (!trimmedEventName) {
      setError("Please enter an event name.");
      return;
    }
    if (trimmedEventName.length > 100) {
      setError("Event name must be 100 characters or less.");
      return;
    }

    if (!startDate || !endDate) {
      setError("Please select both start and end dates.");
      return;
    }

    const start = new Date(startDate + "T00:00:00");
    const end = new Date(endDate + "T23:59:59");

    if (start >= end) {
      setError("End date must be after start date.");
      return;
    }

    // Validate required options client-side for instant feedback.
    // Backend treats any non-empty value as present, so we mirror that here.
    for (const option of options) {
      if (!option.required) continue;
      const raw = optionValues[option.id];
      if (!raw || raw.trim() === "") {
        setError(`"${option.label}" is required.`);
        return;
      }
    }

    // Build payload — skip empty strings for non-required options.
    const payload: { categoryOptionId: string; value: string }[] = [];
    for (const option of options) {
      const raw = optionValues[option.id] ?? "";
      if (!option.required && raw.trim() === "") continue;
      payload.push({ categoryOptionId: option.id, value: raw });
    }

    startTransition(async () => {
      const result = await createBooking(
        assetId,
        start,
        end,
        trimmedEventName,
        payload.length ? payload : undefined
      );

      if (!result.success) {
        setError(result.error);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="eventName"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Event Name
        </label>
        <input
          id="eventName"
          type="text"
          value={eventName}
          onChange={(e) => setEventName(e.target.value)}
          required
          maxLength={100}
          placeholder="e.g. LAN tournament, practice session"
          className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors"
        />
        <p className="mt-1 text-xs text-gray-500">
          What is this booking for?
        </p>
      </div>

      {options.length > 0 && (
        <div className="space-y-4 pt-2 border-t border-gray-100">
          <div>
            <h3 className="text-sm font-semibold text-jet">
              Additional details
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Extra information required for this asset category.
            </p>
          </div>

          {options.map((option) => {
            const value = optionValues[option.id] ?? "";
            const labelNode = (
              <label
                htmlFor={`option-${option.id}`}
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                {option.label}
                {option.required && (
                  <span className="text-red-500"> *</span>
                )}
              </label>
            );

            if (option.type === "TEXT") {
              return (
                <div key={option.id}>
                  {labelNode}
                  <input
                    id={`option-${option.id}`}
                    type="text"
                    value={value}
                    onChange={(e) => setOption(option.id, e.target.value)}
                    required={option.required}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors"
                  />
                  {option.helpText && (
                    <p className="mt-1 text-xs text-gray-500">
                      {option.helpText}
                    </p>
                  )}
                </div>
              );
            }

            if (option.type === "NUMBER") {
              return (
                <div key={option.id}>
                  {labelNode}
                  <input
                    id={`option-${option.id}`}
                    type="number"
                    value={value}
                    onChange={(e) => setOption(option.id, e.target.value)}
                    required={option.required}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors"
                  />
                  {option.helpText && (
                    <p className="mt-1 text-xs text-gray-500">
                      {option.helpText}
                    </p>
                  )}
                </div>
              );
            }

            if (option.type === "BOOLEAN") {
              const checked = value === "true";
              return (
                <div key={option.id}>
                  <label className="flex items-center gap-2 select-none">
                    <input
                      id={`option-${option.id}`}
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setOption(
                          option.id,
                          e.target.checked ? "true" : "false"
                        )
                      }
                      className="h-4 w-4 rounded border-gray-300 text-flame focus:ring-flame"
                    />
                    <span className="text-sm text-jet">
                      {option.label}
                      {option.required && (
                        <span className="text-red-500"> *</span>
                      )}
                    </span>
                  </label>
                  {option.helpText && (
                    <p className="mt-1 text-xs text-gray-500">
                      {option.helpText}
                    </p>
                  )}
                </div>
              );
            }

            if (option.type === "SELECT") {
              const choices = parseChoices(option.selectChoices);
              return (
                <div key={option.id}>
                  {labelNode}
                  <select
                    id={`option-${option.id}`}
                    value={value}
                    onChange={(e) => setOption(option.id, e.target.value)}
                    required={option.required}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors"
                  >
                    {!option.required && (
                      <option value="">-- Select --</option>
                    )}
                    {choices.map((choice) => (
                      <option key={choice} value={choice}>
                        {choice}
                      </option>
                    ))}
                  </select>
                  {option.helpText && (
                    <p className="mt-1 text-xs text-gray-500">
                      {option.helpText}
                    </p>
                  )}
                </div>
              );
            }

            return null;
          })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="startDate"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Start Date
          </label>
          <input
            id="startDate"
            type="date"
            min={minDate}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors"
          />
        </div>
        <div>
          <label
            htmlFor="endDate"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            End Date
          </label>
          <input
            id="endDate"
            type="date"
            min={startDate || minDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-flame focus:border-flame outline-none transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={isPending}
          className="px-6 py-2.5 bg-flame text-white font-semibold text-sm rounded-lg hover:bg-flame-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isPending ? "Booking..." : "Confirm Booking"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="px-6 py-2.5 bg-white text-gray-600 font-semibold text-sm rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
