import { getCategoryOptions } from "@/lib/actions/option-actions";
import { getCategorySettings } from "@/lib/actions/settings-actions";
import { prisma } from "@/lib/prisma";
import type { AssetCategory } from "@prisma/client";
import { CategoryTabs } from "./_components/CategoryTabs";
import { NewOptionButton } from "./_components/NewOptionButton";
import { OptionActions } from "./_components/OptionActions";
import { CategoryWizardToggles } from "./_components/CategoryWizardToggles";

const VALID_CATEGORIES: AssetCategory[] = [
  "COMPUTER",
  "CONSOLE",
  "NETWORK",
  "CAMERA",
  "OTHER",
];

const categoryLabels: Record<AssetCategory, string> = {
  COMPUTER: "Computer",
  CONSOLE: "Console",
  NETWORK: "Network",
  CAMERA: "Camera",
  OTHER: "Other",
};

const typeLabels: Record<string, string> = {
  TEXT: "Text",
  NUMBER: "Number",
  BOOLEAN: "Yes / No",
  SELECT: "Dropdown",
};

function parseChoices(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

interface PageProps {
  searchParams: Promise<{ category?: string }>;
}

async function WizardTogglesSection() {
  const result = await getCategorySettings();
  if (!result.success) return null;
  const rows = result.data.map((row) => ({
    category: row.category,
    wizardEnabled: row.wizardEnabled,
  }));
  return <CategoryWizardToggles settings={rows} />;
}

export default async function AdminOptionsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawCategory = params.category;
  const selectedCategory =
    rawCategory && VALID_CATEGORIES.includes(rawCategory as AssetCategory)
      ? (rawCategory as AssetCategory)
      : undefined;

  const result = await getCategoryOptions(selectedCategory);

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load options</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const options = result.data;

  // Fetch reference counts in one grouped query so we can disable Delete when
  // the option is referenced by bookings.
  const ids = options.map((o) => o.id);
  const counts = ids.length
    ? await prisma.bookingOptionValue.groupBy({
        by: ["categoryOptionId"],
        where: { categoryOptionId: { in: ids } },
        _count: { categoryOptionId: true },
      })
    : [];
  const refCountMap = new Map<string, number>();
  for (const row of counts) {
    refCountMap.set(row.categoryOptionId, row._count.categoryOptionId);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-heading text-jet">
            Booking Options
          </h1>
          <p className="text-gray-500 mt-1">
            Define the custom fields users fill out when booking an asset, per
            category.
          </p>
        </div>
        <NewOptionButton defaultCategory={selectedCategory} />
      </div>

      {/* Category wizard toggles */}
      <WizardTogglesSection />

      {/* Tabs */}
      <CategoryTabs current={selectedCategory ?? "ALL"} />

      {/* Table */}
      <div className="rounded-xl border border-gray-200 bg-white overflow-visible">
        <div className="overflow-x-auto overflow-y-visible">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/50">
                {!selectedCategory && (
                  <th className="px-4 py-3 text-left font-medium text-gray-500">
                    Category
                  </th>
                )}
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Label
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Type
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Required
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Choices
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Help text
                </th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {options.length === 0 ? (
                <tr>
                  <td
                    colSpan={selectedCategory ? 6 : 7}
                    className="px-4 py-12 text-center text-gray-400"
                  >
                    No options defined
                    {selectedCategory
                      ? ` for ${categoryLabels[selectedCategory]}`
                      : ""}
                    .
                  </td>
                </tr>
              ) : (
                options.map((option) => {
                  const choices = parseChoices(option.selectChoices);
                  const referenceCount = refCountMap.get(option.id) ?? 0;
                  const rowClass = option.archived
                    ? "opacity-50 bg-gray-50/30"
                    : "";
                  return (
                    <tr
                      key={option.id}
                      className={`hover:bg-gray-50/50 transition-colors ${rowClass}`}
                    >
                      {!selectedCategory && (
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                            {categoryLabels[option.category]}
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-3 font-medium text-jet">
                        <div className="flex items-center gap-2">
                          <span>{option.label}</span>
                          {option.archived && (
                            <span className="inline-flex items-center rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500 ring-1 ring-gray-200">
                              Archived
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {typeLabels[option.type] ?? option.type}
                      </td>
                      <td className="px-4 py-3">
                        {option.required ? (
                          <svg
                            className="w-4 h-4 text-emerald-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        ) : (
                          <span className="text-xs text-gray-300">--</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {option.type === "SELECT" && choices.length > 0 ? (
                          <span
                            className="text-xs"
                            title={choices.join(", ")}
                          >
                            {choices.slice(0, 3).join(", ")}
                            {choices.length > 3
                              ? ` +${choices.length - 3}`
                              : ""}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-300">--</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {option.helpText ? (
                          <span className="text-xs" title={option.helpText}>
                            {option.helpText.length > 40
                              ? option.helpText.slice(0, 40) + "..."
                              : option.helpText}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-300">--</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <OptionActions
                          option={option}
                          referenceCount={referenceCount}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
