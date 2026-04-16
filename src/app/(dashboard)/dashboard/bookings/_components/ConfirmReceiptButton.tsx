"use client";

import { confirmBookingReceipt } from "@/lib/actions/booking-actions";
import { getAssetsInCategory } from "@/lib/actions/asset-actions";
import type { Asset, AssetCategory } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface ConfirmReceiptButtonProps {
  bookingId: string;
  bookedAssetId: string;
  bookedAssetName: string;
  category: AssetCategory;
}

export function ConfirmReceiptButton({
  bookingId,
  bookedAssetId,
  bookedAssetName,
  category,
}: ConfirmReceiptButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [selectedId, setSelectedId] = useState(bookedAssetId);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleOpen() {
    setOpen(true);
    setError(null);
    setSelectedId(bookedAssetId);
    setNote("");
    if (!assets) {
      const result = await getAssetsInCategory(category);
      if (result.success) {
        setAssets(result.data);
      } else {
        setError(result.error);
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await confirmBookingReceipt(bookingId, selectedId, note);
      if (result.success) {
        setOpen(false);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  const mismatch = selectedId !== bookedAssetId;

  return (
    <>
      <button
        onClick={handleOpen}
        className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 transition-colors"
      >
        Confirm receipt
      </button>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-gray-100 px-6 py-4">
              <h3 className="font-heading text-lg font-bold text-jet">
                Confirm what you received
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                Booked: <span className="text-jet font-medium">{bookedAssetName}</span>
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-4 space-y-4"
            >
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-jet mb-1">
                  Which unit did you actually receive?
                </label>
                {assets === null ? (
                  <p className="text-sm text-gray-400">Loading...</p>
                ) : (
                  <select
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                        {a.id === bookedAssetId ? " (booked)" : ""}
                      </option>
                    ))}
                  </select>
                )}
                {mismatch && (
                  <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5">
                    Selected unit differs from what was booked. This will be
                    flagged for admin review.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-jet mb-1">
                  Note (optional)
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="Any condition issues, missing accessories, etc."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || assets === null}
                  className="rounded-lg bg-flame px-4 py-2 text-sm font-semibold text-white hover:bg-flame-hover disabled:opacity-50"
                >
                  {isPending ? "Confirming..." : "Confirm receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
