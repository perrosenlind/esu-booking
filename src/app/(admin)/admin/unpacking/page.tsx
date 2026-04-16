import Link from "next/link";
import { getUnpackingList } from "@/lib/actions/admin-actions";
import { UnpackingList } from "./_components/UnpackingList";

interface PageProps {
  searchParams: Promise<{ show?: string }>;
}

export default async function AdminUnpackingPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filterOutstanding = params.show === "outstanding";

  const result = await getUnpackingList(filterOutstanding ? "outstanding" : "all");

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load unpacking list</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const events = result.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-heading text-jet">Unpacking</h1>
          <p className="text-gray-500 mt-1">
            Check each unit back in as it returns from an event.{" "}
            {events.length} event{events.length !== 1 ? "s" : ""} shown.
          </p>
        </div>
      </div>

      <div className="inline-flex items-center rounded-lg border border-gray-200 bg-white p-1 text-sm">
        <Link
          href="/admin/unpacking"
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            !filterOutstanding
              ? "bg-flame text-white"
              : "text-jet hover:bg-gray-50"
          }`}
        >
          All shipped events
        </Link>
        <Link
          href="/admin/unpacking?show=outstanding"
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            filterOutstanding
              ? "bg-flame text-white"
              : "text-jet hover:bg-gray-50"
          }`}
        >
          Outstanding
        </Link>
      </div>

      <UnpackingList events={events} />
    </div>
  );
}
