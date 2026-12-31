import { eq } from 'drizzle-orm';
import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export type UserRole = 'client' | 'staff' | 'admin';

export type ProfileRow = typeof profiles.$inferSelect;

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: ProfileRow;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;

    // Atomic upsert guarantees profile existence on every authenticated call
    const email = (decoded.email ?? '').toLowerCase();
    const displayName = typeof decoded.name === 'string' ? decoded.name : '';
    const initialAdminEmail = (process.env['INITIAL_ADMIN_EMAIL'] ?? '').trim().toLowerCase();

    const upserted = await db
      .insert(profiles)
      .values({
        uid: decoded.uid,
        email,
        fullName: displayName,
        role: initialAdminEmail && email === initialAdminEmail ? 'admin' : 'client',
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    let currentProfile = upserted[0];

    // If INITIAL_ADMIN_EMAIL is configured in secrets, honor it authoritatively
    if (
      currentProfile &&
      initialAdminEmail &&
      email === initialAdminEmail &&
      currentProfile.role !== 'admin'
    ) {
      const updated = await db
        .update(profiles)
        .set({ role: 'admin', staffRole: 'owner', updatedAt: new Date() })
        .where(eq(profiles.id, currentProfile.id))
        .returning();
      if (updated[0]) currentProfile = updated[0];
    }

    if (!currentProfile || !currentProfile.isActive) {
      res.status(403).json({ error: 'Account is inactive or unavailable.' });
      return;
    }

    req.profile = currentProfile;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session.' });
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const role = req.profile?.role as UserRole | undefined;
    if (!role || !allowedRoles.includes(role)) {
      res.status(403).json({ error: 'Forbidden: Insufficient permissions for this action.' });
      return;
    }
    next();
  };
};
