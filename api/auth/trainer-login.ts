/**
 * SR CODE LABS FitCore Gym Management SaaS
 * Serverless Authentication Handler: Trainer User ID + Password Login
 * 
 * Production Security Enhancements:
 * 1. Explicit CORS allowlist: rejects unapproved browser origins with 403; allows non-browser requests without CORS.
 * 2. Fail-Closed Rate Limiting: any Firestore rate-limiter check or update error halts authentication with HTTP 503.
 * 3. Verified Client IP: prevents X-Forwarded-For spoofing by trusting proxy headers only in verified deployments.
 * 4. Generic credential errors (401) to eliminate user enumeration.
 * 5. Zero sensitive credential logging.
 */

import {
  authenticateTrainer,
  checkRateLimit,
  recordFailedAttempt,
  clearRateLimit,
  getVerifiedClientIp,
} from '../../server/trainerAuth.js';

// Approved origins: local development + production GymStack & FitCore domains
const APPROVED_ORIGINS = new Set([
  'https://gymstack.srcodelab.space',
  'https://fitcore-gym-saas.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://sr-code-labs-gym-saas.vercel.app',
  'https://fitcore.srcodelabs.com',
]);

// Dynamically augment allowlist if explicit production URLs configured in environment
if (process.env.APP_URL) {
  try {
    APPROVED_ORIGINS.add(new URL(process.env.APP_URL).origin);
  } catch {}
}
if (process.env.ALLOWED_ORIGINS) {
  process.env.ALLOWED_ORIGINS.split(',').forEach((o: string) => {
    const trimmed = o.trim();
    if (trimmed) APPROVED_ORIGINS.add(trimmed);
  });
}

export default async function handler(req: any, res: any) {
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // 1. Explicit CORS Validation
  const origin = req.headers?.origin;

  if (origin) {
    if (!APPROVED_ORIGINS.has(origin)) {
      // Reject unapproved browser origins immediately
      return res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
    }

    // Set explicit allowed origin (never wildcard '*')
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
  }

  // Handle Preflight OPTIONS
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  // 2. Validate HTTP Method
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[TrainerLogin Dev] Processing POST /api/auth/trainer-login from origin: ${origin || 'direct'}`);
  }

  // 3. Validate Request Body Structure
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Malformed JSON payload.' });
    }
  }

  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Invalid request payload.' });
  }

  const { username, password } = body;

  // Validate types & length constraints
  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    username.trim().length < 3 ||
    username.trim().length > 30 ||
    password.length < 6 ||
    password.length > 128
  ) {
    return res.status(400).json({
      error: 'Please enter a valid Trainer User ID (3-30 chars) and password (6-128 chars).',
    });
  }

  const normalizedUser = username.trim().toUpperCase();

  // 4. Extract Verified Client IP (Protects against X-Forwarded-For spoofing)
  const clientIp = getVerifiedClientIp(req);
  const cleanIp = clientIp.replace(/[^a-zA-Z0-9.:_-]/g, '').slice(0, 45);

  const ipRateLimitKey = `rate_ip_${cleanIp}`;
  const userRateLimitKey = `rate_user_${normalizedUser.replace(/[^A-Z0-9_-]/g, '_')}`;

  // 5. Check Shared Server-Side Rate Limits (FAIL CLOSED ON ERROR)
  let ipLimit, userLimit;
  try {
    [ipLimit, userLimit] = await Promise.all([
      checkRateLimit(ipRateLimitKey, 10, 15 * 60 * 1000), // Max 10 attempts per IP per 15 min
      checkRateLimit(userRateLimitKey, 5, 15 * 60 * 1000), // Max 5 attempts per Trainer ID per 15 min
    ]);
  } catch (rateLimitErr: any) {
    // Server-side logging without exposing client secrets or credentials
    console.error('[RateLimiter Check Error]:', rateLimitErr?.message || 'Rate limit store unavailable');
    // FAIL CLOSED: If the rate limiter is unavailable or returns an error, do NOT continue authentication
    return res.status(503).json({
      error: 'Authentication service rate limiter is temporarily unavailable. Please try again later.',
    });
  }

  if (ipLimit.isRateLimited || userLimit.isRateLimited) {
    const retryAfter = Math.max(ipLimit.retryAfterSeconds || 0, userLimit.retryAfterSeconds || 0, 60);
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      error: 'Too many failed login attempts. Please wait 15 minutes before trying again.',
    });
  }

  // 6. Execute Authentication via Server-Side Service
  try {
    const result = await authenticateTrainer(normalizedUser, password);

    // Clear rate limit counters upon successful authentication
    try {
      await Promise.all([
        clearRateLimit(ipRateLimitKey),
        clearRateLimit(userRateLimitKey),
      ]);
    } catch {
      // Non-blocking for successful auth
    }

    // Return genuine custom token and minimal safe profile
    return res.status(200).json({
      success: true,
      customToken: result.customToken,
      user: {
        uid: result.user.uid,
        username: result.user.username,
        displayName: result.user.displayName,
        gymId: result.user.gymId,
        role: result.user.role,
      },
    });
  } catch (err: any) {
    // FAIL CLOSED on failed attempt recording: must record attempt
    try {
      await Promise.all([
        recordFailedAttempt(ipRateLimitKey, 15 * 60 * 1000),
        recordFailedAttempt(userRateLimitKey, 15 * 60 * 1000),
      ]);
    } catch (recordErr: any) {
      // Server-side logging without exposing client secrets or credentials
      console.error('[RateLimiter Record Error]:', recordErr?.message || 'Rate limit update failed');
      // Fail closed with 503 if failed attempt could not be recorded
      return res.status(503).json({
        error: 'Authentication service rate limiter is temporarily unavailable. Please try again later.',
      });
    }

    const msg = err.message || '';

    if (msg.includes('disabled')) {
      return res.status(403).json({
        error: 'Your account is currently disabled. Contact your gym administrator.',
      });
    }

    if (msg.includes('temporarily unavailable') || msg.includes('not configured')) {
      return res.status(503).json({
        error: 'Authentication service is temporarily unavailable. Please try again later.',
      });
    }

    // Generic response for incorrect password or unknown username (prevents enumeration)
    return res.status(401).json({
      error: 'Invalid credentials. Please verify your Trainer ID and password.',
    });
  }
}
