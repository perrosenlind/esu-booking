// Audit-log writer. Fire-and-forget from any server action / API route
// that mutates data. Never throws — an audit-log failure must never
// block the underlying action from succeeding.

import { prisma } from "@/lib/prisma";

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  subjectType?: string;
  subjectId?: string;
  details?: Record<string, unknown>;
  ip?: string;
}

export async function writeAudit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        action: entry.action,
        subjectType: entry.subjectType ?? null,
        subjectId: entry.subjectId ?? null,
        details: entry.details ? JSON.stringify(entry.details) : null,
        ip: entry.ip ?? null,
      },
    });
  } catch (error) {
    console.error("writeAudit failed (swallowed):", { entry, error });
  }
}
