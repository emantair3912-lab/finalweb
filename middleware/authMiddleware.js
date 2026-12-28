/**
 * Security Helpers & Express Middleware (middleware/authMiddleware.js)
 * Uses Node.js built-in 'crypto' (zero extra packages):
 * - scryptSync + randomBytes for salted password hashing
 * - HMAC-SHA256 signed tokens for stateless session auth
 */
const crypto = require('crypto');

const SECRET = process.env.JWT_SECRET || 'powershift_lab_secret';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, originalHash] = (stored || '').split(':');
  if (!salt || !originalHash) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

function createToken(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 24 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  const [data, sig] = (token || '').split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  return parsed.exp > Date.now() ? parsed : null;
}

// Express middleware: verifies Bearer token on protected endpoints
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const user = verifyToken(token);
  if (!user) return res.status(401).json({ message: 'Unauthorized. Please sign in.' });
  req.user = user;
  next();
}

// Express middleware: restricts route to Administrator role only
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden. Administrator access required.' });
  }
  next();
}

module.exports = { hashPassword, verifyPassword, createToken, requireAuth, requireAdmin };

