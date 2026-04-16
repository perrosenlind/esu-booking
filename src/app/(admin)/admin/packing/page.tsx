import Link from "next/link";
import { getPackingList } from "@/lib/actions/admin-actions";
import { PackingList } from "./_components/PackingList";

interface PageProps {
  searchParams: Promise<{ show?: string }>;
}

export default async function AdminPackingPage({ searchParams }: PageProps) {
  const params = await searchParams;
  // Default now shows everything; user can opt-in to the narrower
  // "has unshipped items" filter via the To-ship tab.
  const filterUnshipped = params.show === "unshipped";

  const result = await getPackingList(filterUnshipped ? "unshipped" : "all");

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load packing list</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const events = result.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-heading text-jet">Packing</h1>
          <p className="text-gray-500 mt-1">
            {events.length} event{events.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center rounded-lg border border-gray-200 bg-white p-1 text-sm">
        <Link
          href="/admin/packing"
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            !filterUnshipped
              ? "bg-flame text-white"
              : "text-jet hover:bg-gray-50"
          }`}
        >
          All events
        </Link>
        <Link
          href="/admin/packing?show=unshipped"
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            filterUnshipped
              ? "bg-flame text-white"
              : "text-jet hover:bg-gray-50"
          }`}
        >
          Has unshipped
        </Link>
      </div>

      <PackingList events={events} />
    </div>
  );
}
