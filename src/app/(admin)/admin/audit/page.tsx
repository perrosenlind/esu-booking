import { getAuditLogs } from "@/lib/actions/admin-actions";

function formatDateTime(date: Date) {
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

const actionLabels: Record<string, { label: string; color: string }> = {
  "auth.login": { label: "Login", color: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  "auth.lockout": { label: "Account locked", color: "bg-red-50 text-red-700 ring-red-200" },
  "user.create": { label: "User created", color: "bg-blue-50 text-blue-700 ring-blue-200" },
  "user.delete": { label: "User deleted", color: "bg-red-50 text-red-700 ring-red-200" },
  "user.role_change": { label: "Role changed", color: "bg-amber-50 text-amber-700 ring-amber-200" },
  "user.password_reset": { label: "Password reset", color: "bg-amber-50 text-amber-700 ring-amber-200" },
  "booking.approve": { label: "Booking approved", color: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  "booking.reject": { label: "Booking rejected", color: "bg-red-50 text-red-700 ring-red-200" },
};

export default async function AdminAuditPage() {
  const result = await getAuditLogs({ limit: 200 });

  if (!result.success) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-red-700">
        <p className="font-medium">Failed to load audit log</p>
        <p className="text-sm mt-1">{result.error}</p>
      </div>
    );
  }

  const logs = result.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold font-heading text-jet">Audit log</h1>
        <p className="text-gray-500 mt-1">
          The last {logs.length} security-relevant events, newest first.
          Logins, lockouts, user changes, and booking approvals are tracked here.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/50">
                <th className="px-4 py-3 text-left font-medium text-gray-500">When</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Who</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Action</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Subject</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">IP</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                    No events recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const style = actionLabels[log.action] ?? {
                    label: log.action,
                    color: "bg-gray-100 text-gray-600 ring-gray-200",
                  };
                  return (
                    <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3 text-gray-600 tabular-nums whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-jet">
                        {log.actorName ?? (
                          <span className="text-gray-400 italic">deleted user</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${style.color}`}
                        >
                          {style.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                        {log.subjectType && log.subjectId ? (
                          <span>{log.subjectType}: {log.subjectId.slice(0, 8)}…</span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                        {log.ip || <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs max-w-md truncate" title={log.details ?? ""}>
                        {log.details || <span className="text-gray-300">—</span>}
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
