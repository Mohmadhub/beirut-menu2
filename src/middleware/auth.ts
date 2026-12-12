import type { Request, Response, NextFunction } from 'express';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { userSessions, users } from '../db/schema.ts';
import { hashSessionToken } from '../utils/password.ts';

export type UserRole = 'ADMIN' | 'USER';

export interface SessionUserDTO {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  authUser?: SessionUserDTO;
  sessionTokenHash?: string;
}

export const SESSION_COOKIE_NAME = 'beirut_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function setSessionCookie(res: Response, rawToken: string): void {
  const cookieValue = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.append('Set-Cookie', cookieValue);
}

export function clearSessionCookie(res: Response): void {
  const cookieValue = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.append('Set-Cookie', cookieValue);
}

export function verifyCsrfHeaderOrOrigin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  const customHeader = req.get('x-requested-with');
  if (customHeader === 'XMLHttpRequest') {
    return next();
  }

  const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const origin = req.get('origin');
  const referer = req.get('referer');

  const candidateUrl = origin || referer;
  if (candidateUrl && host) {
    try {
      const parsed = new URL(candidateUrl);
      if (parsed.host === host) {
        return next();
      }
    } catch {
      // Fall through to 403
    }
  }

  return res.status(403).json({ error: 'طلب غير مصرح به' });
}

export async function resolveSessionUser(req: Request): Promise<{
  user: SessionUserDTO | null;
  tokenHash: string | null;
}> {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) {
    return { user: null, tokenHash: null };
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      userId: users.id,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
    })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, now)))
    .limit(1);

  if (rows.length === 0) {
    return { user: null, tokenHash };
  }

  const row = rows[0];
  return {
    user: {
      id: row.userId,
      username: row.username,
      email: row.email,
      displayName: row.displayName || row.username,
      role: row.role === 'ADMIN' ? 'ADMIN' : 'USER',
    },
    tokenHash,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { user, tokenHash } = await resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً' });
    }
    req.authUser = user;
    req.sessionTokenHash = tokenHash || undefined;
    next();
  } catch (error) {
    console.error('Session verification error:', error);
    return res.status(500).json({ error: 'تعذر التحقق من جلسة الدخول' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  await requireAuth(req, res, async () => {
    if (!req.authUser || req.authUser.role !== 'ADMIN') {
      return res.status(403).json({ error: 'ممنوع: هذه الصفحة مخصصة لإدارة المطعم فقط' });
    }
    next();
  });
};
