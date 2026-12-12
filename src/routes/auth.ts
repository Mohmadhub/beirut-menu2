import { Router } from 'express';
import { eq, lt, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { userSessions, users } from '../db/schema.ts';
import { ensureDefaultAdminSeeded } from '../db/seed.ts';
import {
  clearSessionCookie,
  parseCookies,
  resolveSessionUser,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  setSessionCookie,
  verifyCsrfHeaderOrOrigin,
} from '../middleware/auth.ts';
import { validateLoginInput, validateSignUpInput } from '../utils/authValidation.ts';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../utils/password.ts';

export const authRouter = Router();

async function createSessionForUser(userId: string): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await db.delete(userSessions).where(lt(userSessions.expiresAt, new Date()));
  await db.insert(userSessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return rawToken;
}

authRouter.get('/me', async (req, res) => {
  try {
    await ensureDefaultAdminSeeded();
    const { user } = await resolveSessionUser(req);
    res.json({ user });
  } catch (error) {
    console.error('Failed to resolve current user:', error);
    res.status(500).json({ error: 'تعذر التحقق من الجلسة الحالية' });
  }
});

authRouter.post('/register', verifyCsrfHeaderOrOrigin, async (req, res) => {
  try {
    await ensureDefaultAdminSeeded();
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const check = validateSignUpInput(username, password);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const normalizedUsername = check.normalizedIdentifier;
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(or(eq(users.username, normalizedUsername), eq(users.email, normalizedUsername)))
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({
        error: 'اسم المستخدم مسجل مسبقاً، يرجى اختيار اسم آخر',
      });
    }

    const [created] = await db
      .insert(users)
      .values({
        username: normalizedUsername,
        email: null,
        displayName: username.trim(),
        passwordHash: hashPassword(password),
        role: 'USER',
      })
      .returning();

    const rawToken = await createSessionForUser(created.id);
    setSessionCookie(res, rawToken);

    res.status(201).json({
      user: {
        id: created.id,
        username: created.username,
        email: created.email,
        displayName: created.displayName || created.username,
        role: 'USER' as const,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'تعذر إنشاء الحساب، يرجى المحاولة مجدداً' });
  }
});

authRouter.post('/login', verifyCsrfHeaderOrOrigin, async (req, res) => {
  try {
    await ensureDefaultAdminSeeded();
    const identifier =
      typeof req.body?.identifier === 'string'
        ? req.body.identifier
        : typeof req.body?.username === 'string'
          ? req.body.username
          : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const check = validateLoginInput(identifier, password);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }

    const normalized = check.normalizedIdentifier;
    const matched = await db
      .select()
      .from(users)
      .where(or(eq(users.username, normalized), eq(users.email, normalized)))
      .limit(1);

    if (matched.length === 0 || !verifyPassword(password, matched[0].passwordHash)) {
      return res.status(401).json({
        error: 'اسم المستخدم أو كلمة المرور غير صحيحة',
      });
    }

    const user = matched[0];
    const rawToken = await createSessionForUser(user.id);
    setSessionCookie(res, rawToken);

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.displayName || user.username,
        role: user.role === 'ADMIN' ? ('ADMIN' as const) : ('USER' as const),
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'تعذر تسجيل الدخول، يرجى المحاولة مجدداً' });
  }
});

authRouter.post('/logout', verifyCsrfHeaderOrOrigin, async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (rawToken) {
      const tokenHash = hashSessionToken(rawToken);
      await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  } catch (error) {
    console.error('Logout error:', error);
    clearSessionCookie(res);
    res.json({ ok: true });
  }
});
