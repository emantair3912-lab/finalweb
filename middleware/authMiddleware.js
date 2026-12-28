/**
 * Security Helpers & Express Middleware (middleware/authMiddleware.js)
 * Uses Node.js built-in 'crypto' (zero extra packages):
 * - scryptSync + randomBytes for salted password hashing
 * - HMAC-SHA256 signed tokens for stateless session auth
 */

/**
 * PowerShift Security Helpers & Express Middleware
 *
 * Uses Node.js built-in crypto module:
 * - scryptSync + randomBytes for password hashing
 * - HMAC-SHA256 for signed authentication tokens
 * - timingSafeEqual for secure comparisons
 */

const crypto = require('crypto');

// JWT Secret must be provided through environment variables
const SECRET = process.env.JWT_SECRET;

if (!SECRET || SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET is missing or too short. Set a secret of at least 32 characters.'
  );
}

// Password Hashing
function hashPassword(password) {
  if (typeof password !== 'string' || !password) {
    throw new Error('A valid password is required.');
  }

  const salt = crypto.randomBytes(16).toString('hex');

  const hash = crypto
    .scryptSync(password, salt, 64)
    .toString('hex');

  return `${salt}:${hash}`;
}

// Password Verification
function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') {
    return false;
  }

  const [salt, originalHash] = stored.split(':');

  if (
    !salt ||
    !originalHash ||
    !/^[a-f0-9]{32}$/i.test(salt) ||
    !/^[a-f0-9]{128}$/i.test(originalHash)
  ) {
    return false;
  }

  const hash = crypto
    .scryptSync(password, salt, 64)
    .toString('hex');

  return crypto.timingSafeEqual(
    Buffer.from(hash, 'hex'),
    Buffer.from(originalHash, 'hex')
  );
}

// Create Authentication Token
function createToken(payload) {
  const data = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Date.now() + 24 * 60 * 60 * 1000
    })
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', SECRET)
    .update(data)
    .digest('base64url');

  return `${data}.${sig}`;
}

// Verify Authentication Token
function verifyToken(token) {
  try {
    if (typeof token !== 'string') {
      return null;
    }

    const parts = token.split('.');

    if (parts.length !== 2) {
      return null;
    }

    const [data, sig] = parts;

    if (!data || !sig) {
      return null;
    }

    const expected = crypto
      .createHmac('sha256', SECRET)
      .update(data)
      .digest('base64url');

    const actualBuffer = Buffer.from(sig);
    const expectedBuffer = Buffer.from(expected);

    if (
      actualBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(actualBuffer, expectedBuffer)
    ) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    );

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    return parsed;

  } catch (error) {
    return null;
  }
}

// Authentication Middleware
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';

  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  const user = verifyToken(token);

  if (!user) {
    return res.status(401).json({
      message: 'Unauthorized. Please sign in.'
    });
  }

  req.user = user;

  next();
}

// Administrator Authorization Middleware
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      message: 'Forbidden. Administrator access required.'
    });
  }

  next();
}

// Export Functions
module.exports = {
  hashPassword,
  verifyPassword,
  createToken,
  verifyToken,
  requireAuth,
  requireAdmin
};
