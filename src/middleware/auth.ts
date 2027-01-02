import type { NextFunction, Request, Response } from 'express';
import { getAdminCredentialByUsername, getMemberCredentialByUsername } from '../db/queries.ts';
import {
  verifyAdminSessionToken,
  verifyMemberSessionToken,
  type AdminSessionPayload,
  type MemberSessionPayload,
} from '../lib/adminAuth.ts';
import { adminAuth, type DecodedIdToken } from '../lib/firebase-admin.ts';
import { ADMIN_EMAIL } from '../types/scout.ts';
import { hasAnyRole, normalizeStaffRole, type StaffRole } from '../utils/rbac.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  adminSession?: AdminSessionPayload;
  memberSession?: MemberSessionPayload;
  staffRole?: StaffRole;
  staffUsername?: string;
  scopeBranch?: string;
  scopeTroop?: string;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  // 1) Check server-signed PostgreSQL staff/admin session token
  const session = verifyAdminSessionToken(token);
  if (session) {
    try {
      const account = await getAdminCredentialByUsername(session.sub);
      if (!account) {
        res.status(401).json({ error: 'Unauthorized: Account no longer exists' });
        return;
      }
      const role = normalizeStaffRole(account.role);
      req.adminSession = {
        ...session,
        role,
        scopeBranch: account.scopeBranch || undefined,
        scopeTroop: account.scopeTroop || undefined,
      };
      req.staffRole = role;
      req.staffUsername = account.username;
      req.scopeBranch = account.scopeBranch || '';
      req.scopeTroop = account.scopeTroop || '';
      next();
      return;
    } catch (error) {
      console.error('Error verifying admin account state:', error);
      res.status(500).json({ error: 'Unable to verify admin session' });
      return;
    }
  }

  // 2) Fallback: check Firebase ID token (3-segment JWT) for verified ADMIN_EMAIL
  if (token.split('.').length !== 3) {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email?.toLowerCase();
    const isVerified = Boolean(decoded.email_verified);
    if (!isVerified || email !== ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({ error: 'Forbidden: Admin access required' });
      return;
    }
    req.user = decoded;
    req.staffRole = 'general_director';
    req.staffUsername = email;
    req.scopeBranch = '';
    req.scopeTroop = '';
    next();
  } catch (error) {
    console.warn('Rejected invalid or expired Firebase admin token:', error instanceof Error ? error.message : error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }
};

export function requireRoles(...allowed: StaffRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.staffRole || !hasAnyRole(req.staffRole, allowed)) {
      res.status(403).json({ error: 'Forbidden: Insufficient role permissions' });
      return;
    }
    next();
  };
}

export const requireMember = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  const session = verifyMemberSessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired member session' });
    return;
  }

  try {
    const account = await getMemberCredentialByUsername(session.sub);
    if (!account || !account.isActive || account.status !== 'active' || account.trackingCode !== session.trackingCode) {
      res.status(403).json({ error: 'Forbidden: Member account is not active' });
      return;
    }
    req.memberSession = session;
    next();
  } catch (error) {
    console.error('Error verifying member account state:', error);
    res.status(500).json({ error: 'Unable to verify member session' });
  }
};
