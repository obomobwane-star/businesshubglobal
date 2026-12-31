import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { and, eq, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  auditLogs,
  notifications,
  profiles,
  projectMembers,
  projects,
  staffAssignments,
} from '../db/schema.ts';
import type { ProfileRow } from '../middleware/auth.ts';

export const PRIVATE_STORAGE_ROOT = path.resolve(
  process.env['PRIVATE_STORAGE_DIR'] || path.join(process.cwd(), 'storage', 'private')
);

export function ensureStorageDir(): void {
  if (!fs.existsSync(PRIVATE_STORAGE_ROOT)) {
    fs.mkdirSync(PRIVATE_STORAGE_ROOT, { recursive: true });
  }
}

export function resolveSafeStoragePath(storageKey: string): string {
  const safeName = path.basename(storageKey);
  if (!safeName || safeName !== storageKey || storageKey.includes('..')) {
    throw new Error('Invalid file reference.');
  }
  const resolved = path.resolve(PRIVATE_STORAGE_ROOT, safeName);
  if (!resolved.startsWith(PRIVATE_STORAGE_ROOT + path.sep)) {
    throw new Error('Access outside private storage is prohibited.');
  }
  return resolved;
}

export function makeRef(prefix: string): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

export function parsePositiveInt(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0) return raw;
  if (typeof raw === 'string' && /^\d+$/.test(raw)) {
    const n = Number.parseInt(raw, 10);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  return null;
}

export function toMoneyString(val: unknown): string {
  const num = typeof val === 'number' ? val : Number.parseFloat(String(val ?? '0'));
  if (!Number.isFinite(num) || num < 0) return '0.00';
  return num.toFixed(2);
}

export function cleanText(val: unknown, maxLen = 2000): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\0/g, '').slice(0, maxLen);
}

export function safeUrl(val: unknown): string {
  const trimmed = cleanText(val, 500);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export async function recordAuditLog(params: {
  actor?: ProfileRow;
  action: string;
  entityType: string;
  entityId?: string | number;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorId: params.actor?.id ?? null,
      actorEmail: params.actor?.email ?? '',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId !== undefined ? String(params.entityId) : '',
      details: params.details ?? {},
      ipAddress: cleanText(params.ipAddress ?? '', 80),
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

export async function notifyUser(params: {
  recipientId: number;
  type: string;
  title: string;
  body: string;
  linkPath?: string;
}): Promise<void> {
  try {
    await db.insert(notifications).values({
      recipientId: params.recipientId,
      type: params.type,
      title: cleanText(params.title, 140),
      body: cleanText(params.body, 600),
      linkPath: params.linkPath || '/portal',
    });
  } catch (err) {
    console.error('Notification insert failed:', err);
  }
}

export async function notifyAdmins(params: {
  type: string;
  title: string;
  body: string;
  linkPath?: string;
}): Promise<void> {
  try {
    const admins = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.role, 'admin'));
    if (admins.length === 0) return;
    await db.insert(notifications).values(
      admins.map((admin) => ({
        recipientId: admin.id,
        type: params.type,
        title: cleanText(params.title, 140),
        body: cleanText(params.body, 600),
        linkPath: params.linkPath || '/admin',
      }))
    );
  } catch (err) {
    console.error('Admin notification failed:', err);
  }
}

export async function canStaffAccessProject(
  profile: ProfileRow,
  projectId: number
): Promise<boolean> {
  if (profile.role === 'admin') return true;
  if (profile.role !== 'staff') return false;

  const [proj] = await db
    .select({ id: projects.id, managerId: projects.managerId, clientId: projects.clientId })
    .from(projects)
    .where(eq(projects.id, projectId));
  if (!proj) return false;
  if (proj.managerId === profile.id) return true;

  const member = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.profileId, profile.id)));
  if (member.length > 0) return true;

  const assigned = await db
    .select({ id: staffAssignments.id })
    .from(staffAssignments)
    .where(
      and(
        eq(staffAssignments.staffId, profile.id),
        or(eq(staffAssignments.projectId, projectId), eq(staffAssignments.clientId, proj.clientId))
      )
    );
  return assigned.length > 0;
}

export async function canProfileAccessProject(
  profile: ProfileRow,
  projectId: number
): Promise<{ allowed: boolean; projectClientId?: number }> {
  const [proj] = await db
    .select({ id: projects.id, clientId: projects.clientId, managerId: projects.managerId })
    .from(projects)
    .where(eq(projects.id, projectId));
  if (!proj) return { allowed: false };
  if (profile.role === 'admin') return { allowed: true, projectClientId: proj.clientId };
  if (profile.role === 'client' && proj.clientId === profile.id) {
    return { allowed: true, projectClientId: proj.clientId };
  }
  if (profile.role === 'staff') {
    const ok = await canStaffAccessProject(profile, projectId);
    return { allowed: ok, projectClientId: proj.clientId };
  }
  return { allowed: false };
}

export function handleRouteError(res: { status: (code: number) => { json: (body: unknown) => void } }, label: string, err: unknown) {
  console.error(`${label}:`, err);
  res.status(500).json({ error: 'Something went wrong while processing your request. Please try again.' });
}
