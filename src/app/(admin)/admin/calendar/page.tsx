import { auth } from "@/lib/auth";
import { getCalendarBookings } from "@/lib/actions/admin-actions";
import { redirect } from "next/navigation";
import { BookingCalendar } from "./_components/BookingCalendar";

export default async function AdminCalendarPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const result = await getCalendarBookings();

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load calendar</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  // Serialize dates for client component
  const bookings = result.data.map((b) => ({
    id: b.id,
    assetId: b.assetId,
    assetName: b.asset.name,
    assetCategory: b.asset.category,
    userId: b.userId,
    userName: b.user.name,
    eventName: b.eventName,
    startDate: b.startDate.toISOString(),
    endDate: b.endDate.toISOString(),
    status: b.status,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-heading text-jet">
          Booking Calendar
        </h1>
        <p className="text-gray-500 mt-1">
          Overview of all active and pending bookings across all assets.
        </p>
      </div>

      <BookingCalendar bookings={bookings} />
    </div>
  );
}
