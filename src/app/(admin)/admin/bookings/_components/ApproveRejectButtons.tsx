"use client";

import { approveBooking, rejectBooking } from "@/lib/actions/booking-actions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface ApproveRejectButtonsProps {
  bookingId: string;
}

export function ApproveRejectButtons({
  bookingId,
}: ApproveRejectButtonsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleApprove() {
    setError(null);
    startTransition(async () => {
      const result = await approveBooking(bookingId);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  function handleReject() {
    if (!confirm("Reject this booking request? This will cancel it.")) return;
    setError(null);
    startTransition(async () => {
      const result = await rejectBooking(bookingId);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <button
          onClick={handleApprove}
          disabled={isPending}
          className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 disabled:opacity-50 transition-colors"
        >
          {isPending ? "..." : "Approve"}
        </button>
        <button
          onClick={handleReject}
          disabled={isPending}
          className="rounded-md bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50 transition-colors"
        >
          Reject
        </button>
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
