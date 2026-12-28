import type { NextFunction, Request, Response } from 'express';
import { verifyAdminSessionToken, type AdminSessionPayload } from '../lib/adminAuth.ts';
import { adminAuth, type DecodedIdToken } from '../lib/firebase-admin.ts';
import { ADMIN_EMAIL } from '../types/scout.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  adminSession?: AdminSessionPayload;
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

  // 1) Check server-signed PostgreSQL admin session token
  const session = verifyAdminSessionToken(token);
  if (session) {
    req.adminSession = session;
    next();
    return;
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
    next();
  } catch (error) {
    console.warn('Rejected invalid or expired Firebase admin token:', error instanceof Error ? error.message : error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }
};
