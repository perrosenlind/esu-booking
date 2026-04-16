import { getUsers } from "@/lib/actions/user-actions";
import { auth } from "@/lib/auth";
import Link from "next/link";
import { UserQuotaEditor } from "./_components/UserQuotaEditor";
import { UserActions } from "./_components/UserActions";
import { NewUserButton } from "./_components/NewUserButton";

const roleBadge: Record<string, string> = {
  ADMIN: "bg-flame/10 text-flame ring-flame/30",
  USER: "bg-gray-100 text-gray-600 ring-gray-200",
};

export default async function AdminUsersPage() {
  const session = await auth();
  const result = await getUsers();

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load users</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const users = result.data;
  const currentUserId = session?.user?.id;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-heading text-jet">
            User Management
          </h1>
          <p className="text-gray-500 mt-1">
            {users.length} registered user{users.length !== 1 ? "s" : ""}
          </p>
        </div>
        <NewUserButton />
      </div>

      {/* Table */}
      <div className="rounded-xl border border-gray-200 bg-white overflow-visible">
        <div className="overflow-x-auto overflow-y-visible">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/50">
                <th className="px-4 py-3 text-left font-medium text-gray-500">Name</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Email</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Role</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Bookings</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500 whitespace-nowrap">Quota per category</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isSelf = user.id === currentUserId;
                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-jet text-xs font-bold text-white">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <Link
                            href={`/admin/users/${user.id}`}
                            className="font-medium text-jet hover:text-flame transition-colors"
                          >
                            {user.name}
                            {isSelf && (
                              <span className="ml-2 text-xs text-gray-400">
                                (you)
                              </span>
                            )}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{user.email}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${
                            roleBadge[user.role] ?? roleBadge.USER
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600 tabular-nums">
                        {user._count.bookings}
                      </td>
                      <td className="px-4 py-3">
                        <UserQuotaEditor
                          userId={user.id}
                          quotas={user.categoryQuotas.map((q) => ({
                            category: q.category,
                            quota: q.quota,
                          }))}
                          fallbackQuota={user.activeBookingsQuota}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <UserActions
                          userId={user.id}
                          userName={user.name}
                          currentRole={user.role}
                          isSelf={isSelf}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
