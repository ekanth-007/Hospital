import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

export const AUTH_COOKIE = process.env.AUTH_COOKIE_NAME || 'hv_token';
const TOKEN_MAX_AGE_MS = 8 * 60 * 60 * 1000;

function resolveRounds() {
  const raw = Number(process.env.BCRYPT_ROUNDS || 12);
  if (!Number.isInteger(raw) || raw < 10 || raw > 14) return 12;
  return raw;
}

export async function hashPassword(password) {
  return bcrypt.hash(String(password), resolveRounds());
}

export async function verifyPassword(password, passwordHash) {
  if (typeof password !== 'string' || typeof passwordHash !== 'string' || !passwordHash) return false;
  return bcrypt.compare(password, passwordHash);
}

export function createAuthService({ jwtSecret, store, isProduction = false } = {}) {
  if (typeof jwtSecret !== 'string' || jwtSecret.trim().length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters');
  }
  const secret = jwtSecret.trim();
  const expiresIn = process.env.JWT_EXPIRES_IN || '8h';

  function signToken(user) {
    return jwt.sign({ sub: user._id, role: user.role }, secret, { algorithm: 'HS256', expiresIn });
  }

  function extractToken(req) {
    const cookieToken = req.cookies?.[AUTH_COOKIE];
    if (typeof cookieToken === 'string' && cookieToken.trim()) return cookieToken.trim();
    const header = req.get('Authorization') || '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (match && match[1].trim()) return match[1].trim();
    return null;
  }

  function setAuthCookie(res, token) {
    res.cookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: TOKEN_MAX_AGE_MS,
      path: '/api/v1'
    });
  }

  function clearAuthCookie(res) {
    res.clearCookie(AUTH_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      path: '/api/v1'
    });
  }

  async function requireAuth(req, _res, next) {
    try {
      const token = extractToken(req);
      if (!token) {
        return next(Object.assign(new Error('Authentication required'), { status: 401, code: 'UNAUTHENTICATED' }));
      }
      let payload;
      try {
        payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
      } catch {
        return next(Object.assign(new Error('Invalid or expired session'), { status: 401, code: 'UNAUTHENTICATED' }));
      }
      if (!payload || typeof payload.sub !== 'string' || !payload.sub) {
        return next(Object.assign(new Error('Invalid session payload'), { status: 401, code: 'UNAUTHENTICATED' }));
      }
      const user = await store.get('users', payload.sub);
      if (!user || user.status !== 'ACTIVE') {
        return next(Object.assign(new Error('Account is unavailable'), { status: 401, code: 'UNAUTHENTICATED' }));
      }
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  }

  function requireRole(...allowedRoles) {
    return (req, _res, next) => {
      if (!req.user) {
        return next(Object.assign(new Error('Authentication required'), { status: 401, code: 'UNAUTHENTICATED' }));
      }
      if (!allowedRoles.includes(req.user.role)) {
        return next(Object.assign(new Error('You do not have permission to perform this action'), { status: 403, code: 'FORBIDDEN' }));
      }
      next();
    };
  }

  return { signToken, setAuthCookie, clearAuthCookie, requireAuth, requireRole };
}
