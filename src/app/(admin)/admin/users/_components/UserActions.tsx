"use client";

import {
  deleteUser,
  resetUserPassword,
  updateUserRole,
} from "@/lib/actions/user-actions";
import type { Role } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface UserActionsProps {
  userId: string;
  userName: string;
  currentRole: Role;
  isSelf: boolean;
}

export function UserActions({
  userId,
  userName,
  currentRole,
  isSelf,
}: UserActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleToggleRole() {
    setMenuOpen(false);
    setError(null);
    const next: Role = currentRole === "ADMIN" ? "USER" : "ADMIN";
    const confirmed = confirm(
      `Change ${userName}'s role from ${currentRole} to ${next}?`
    );
    if (!confirmed) return;

    startTransition(async () => {
      const result = await updateUserRole(userId, next);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  function handleDelete() {
    setMenuOpen(false);
    setError(null);
    const confirmed = confirm(
      `Delete user "${userName}"? This cannot be undone.`
    );
    if (!confirmed) return;

    startTransition(async () => {
      const result = await deleteUser(userId);
      if (result.success) {
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  function handleResetPassword() {
    setError(null);
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    startTransition(async () => {
      const result = await resetUserPassword(userId, newPassword);
      if (result.success) {
        setResetOpen(false);
        setNewPassword("");
        alert(`Password reset for ${userName}.`);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="relative flex items-center gap-2">
      <button
        onClick={() => setMenuOpen((v) => !v)}
        disabled={isPending}
        className="rounded-md bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 disabled:opacity-50 transition-colors"
      >
        {isPending ? "..." : "Actions"}
      </button>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute right-0 top-8 z-20 w-56 rounded-lg border border-gray-200 bg-white shadow-lg">
            <button
              onClick={() => {
                setMenuOpen(false);
                setResetOpen(true);
              }}
              className="block w-full text-left px-3 py-2 text-sm text-jet hover:bg-gray-50"
            >
              Reset password
            </button>
            <button
              onClick={handleToggleRole}
              disabled={isSelf}
              className="block w-full text-left px-3 py-2 text-sm text-jet hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              title={isSelf ? "Cannot demote yourself" : ""}
            >
              Make {currentRole === "ADMIN" ? "User" : "Admin"}
            </button>
            <button
              onClick={handleDelete}
              disabled={isSelf}
              className="block w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
              title={isSelf ? "Cannot delete yourself" : ""}
            >
              Delete user
            </button>
          </div>
        </>
      )}

      {resetOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setResetOpen(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-heading text-lg font-bold text-jet mb-3">
              Reset password for {userName}
            </h3>
            <label className="block text-sm font-medium text-jet mb-1">
              New password
            </label>
            <input
              type="text"
              autoFocus
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
              placeholder="At least 8 characters"
            />
            {error && (
              <p className="mt-2 text-xs text-red-600">{error}</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => {
                  setResetOpen(false);
                  setNewPassword("");
                  setError(null);
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleResetPassword}
                disabled={isPending}
                className="rounded-lg bg-flame px-3 py-2 text-sm font-semibold text-white hover:bg-flame-hover disabled:opacity-50"
              >
                {isPending ? "Resetting..." : "Reset password"}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && !resetOpen && (
        <span className="text-xs text-red-600">{error}</span>
      )}
    </div>
  );
}
