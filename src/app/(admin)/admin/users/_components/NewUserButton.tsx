"use client";

import { createUser } from "@/lib/actions/user-actions";
import type { Role } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function NewUserButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("USER");
  const [quota, setQuota] = useState(5);
  const [error, setError] = useState<string | null>(null);

  function handleOpen() {
    setOpen(true);
    setError(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("USER");
    setQuota(5);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createUser({ name, email, password, role, quota });
      if (result.success) {
        setOpen(false);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <button
        onClick={handleOpen}
        className="inline-flex items-center gap-2 rounded-lg bg-flame px-4 py-2 text-sm font-semibold text-white hover:bg-flame-hover transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        New User
      </button>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-gray-100 px-6 py-4">
              <h3 className="font-heading text-lg font-bold text-jet">
                Create new user
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-jet mb-1">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-jet mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-jet mb-1">
                  Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                  placeholder="At least 8 characters"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-jet mb-1">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                  >
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-jet mb-1">
                    Default quota per category
                  </label>
                  <input
                    type="number"
                    min={-1}
                    value={quota}
                    onChange={(e) => {
                      const n = parseInt(e.target.value, 10);
                      setQuota(Number.isNaN(n) ? 0 : n);
                    }}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Applied to all 5 categories. Use <strong>-1</strong> for
                    unlimited, <strong>0</strong> to disable. Adjust per
                    category after creation.
                  </p>
                </div>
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
                  disabled={isPending}
                  className="rounded-lg bg-flame px-4 py-2 text-sm font-semibold text-white hover:bg-flame-hover disabled:opacity-50"
                >
                  {isPending ? "Creating..." : "Create user"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
