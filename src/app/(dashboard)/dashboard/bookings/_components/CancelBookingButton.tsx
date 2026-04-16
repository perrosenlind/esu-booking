"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelBooking } from "@/lib/actions/booking-actions";

export function CancelBookingButton({
  bookingId,
}: {
  bookingId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  function handleCancel() {
    if (!confirming) {
      setConfirming(true);
      return;
    }

    startTransition(async () => {
      const result = await cancelBooking(bookingId);
      if (!result.success) {
        alert(result.error);
      }
      setConfirming(false);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handleCancel}
        disabled={isPending}
        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 ${
          confirming
            ? "bg-red-600 text-white hover:bg-red-700"
            : "bg-white text-red-600 border border-red-200 hover:bg-red-50"
        }`}
      >
        {isPending ? "Cancelling..." : confirming ? "Confirm Cancel" : "Cancel"}
      </button>
      {confirming && !isPending && (
        <button
          onClick={() => setConfirming(false)}
          className="text-xs text-gray-400 hover:text-gray-600"
        >
          Never mind
        </button>
      )}
    </div>
  );
}
