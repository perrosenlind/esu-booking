import { auth } from "@/lib/auth";
import { getAssetById } from "@/lib/actions/asset-actions";
import { getActiveOptionsForCategory } from "@/lib/actions/option-actions";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BookingForm } from "./BookingForm";

type SpecEntry = { label: string; value?: string | null };

function SpecGrid({ specs }: { specs: SpecEntry[] }) {
  const visible = specs.filter(
    (s) => s.value && s.value.trim().length > 0
  );
  if (visible.length === 0) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
      {visible.map((spec) => (
        <div key={spec.label} className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
            {spec.label}
          </span>
          <span className="text-sm text-jet">{spec.value}</span>
        </div>
      ))}
    </div>
  );
}

export default async function BookAssetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const result = await getAssetById(id);

  if (!result.success) {
    return (
      <div className="max-w-2xl mx-auto text-center py-12">
        <p className="text-red-600 mb-4">Asset not found.</p>
        <Link
          href="/dashboard/assets"
          className="text-flame hover:text-flame-hover font-medium"
        >
          Back to Assets
        </Link>
      </div>
    );
  }

  const asset = result.data;

  if (asset.status !== "AVAILABLE") {
    return (
      <div className="max-w-2xl mx-auto text-center py-12">
        <p className="text-gray-600 mb-4">
          This asset is currently <strong>{asset.status.toLowerCase()}</strong> and
          cannot be booked.
        </p>
        <Link
          href="/dashboard/assets"
          className="text-flame hover:text-flame-hover font-medium"
        >
          Back to Assets
        </Link>
      </div>
    );
  }

  const optionsResult = await getActiveOptionsForCategory(asset.category);
  const options = optionsResult.success ? optionsResult.data : [];

  const specs: SpecEntry[] = [
    { label: "Processor", value: asset.processor },
    { label: "Graphics Card", value: asset.graphicsCard },
    { label: "RAM", value: asset.ram },
    { label: "Storage", value: asset.storage },
    { label: "Motherboard", value: asset.motherboard },
    { label: "Case", value: asset.caseModel },
    { label: "PSU", value: asset.psu },
  ];

  const hasAnySpec = specs.some(
    (s) => s.value && s.value.trim().length > 0
  );

  return (
    <div className="max-w-2xl mx-auto">
      <Link
        href="/dashboard/assets"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-flame mb-6 transition-colors"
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
            d="M15 19l-7-7 7-7"
          />
        </svg>
        Back to Assets
      </Link>

      {/* Asset details */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex items-start justify-between mb-2">
          <h1 className="font-heading text-2xl font-bold text-jet">
            {asset.name}
          </h1>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
            {asset.status}
          </span>
        </div>
        <p className="text-sm text-gray-500 uppercase tracking-wide mb-3">
          {asset.category}
        </p>
        {asset.description && (
          <p className="text-gray-600 mb-4">{asset.description}</p>
        )}

        {/* CMDB meta row */}
        {(asset.location || asset.serialNumber) && (
          <div className="flex flex-wrap gap-4 pt-3 border-t border-gray-100 text-sm">
            {asset.location && (
              <div className="flex items-center gap-1.5">
                <svg
                  className="w-4 h-4 text-flame"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <span className="text-gray-500">Location</span>
                <span className="font-medium text-jet">{asset.location}</span>
              </div>
            )}
            {asset.serialNumber && (
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500">Serial</span>
                <span className="font-mono text-xs text-jet">
                  {asset.serialNumber}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Specs */}
      {hasAnySpec && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="font-heading text-sm font-semibold text-jet mb-4 uppercase tracking-wide">
            Hardware Specs
          </h2>
          <SpecGrid specs={specs} />
        </div>
      )}

      {/* Booking form */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="font-heading text-lg font-semibold text-jet mb-4">
          Book This Asset
        </h2>
        <BookingForm assetId={asset.id} options={options} />
      </div>
    </div>
  );
}
