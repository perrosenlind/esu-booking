"use client";

import { cancelBooking } from "@/lib/actions/booking-actions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface CancelBookingButtonProps {
  bookingId: string;
}

export function CancelBookingButton({
  bookingId,
}: CancelBookingButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleCancel() {
    if (!confirm("Are you sure you want to cancel this booking?")) return;

    setError(null);
    startTransition(async () => {
      const result = await cancelBooking(bookingId);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handleCancel}
        disabled={isPending}
        className="rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50 transition-colors"
      >
        {isPending ? "Cancelling..." : "Cancel"}
      </button>
      {error && (
        <span className="text-xs text-red-600">{error}</span>
      )}
    </div>
  );
}
