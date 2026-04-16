import { getAssets } from "@/lib/actions/asset-actions";
import { AssetTableClient } from "./_components/AssetTableClient";

export default async function AdminAssetsPage() {
  const result = await getAssets();

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load assets</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const assets = result.data;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold font-heading text-jet">Asset CMDB</h1>
        <p className="text-gray-500 mt-1">
          Configuration Management Database — all physical assets and their
          specs.
        </p>
        <p className="text-xs text-gray-400 mt-1">
          {assets.length} asset{assets.length !== 1 ? "s" : ""} registered
        </p>
      </div>

      <AssetTableClient assets={assets} />
    </>
  );
}
