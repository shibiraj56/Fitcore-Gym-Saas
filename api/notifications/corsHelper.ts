/**
 * GymStack Serverless API Shared Utilities
 * CORS Allowlist & Authorization Verification
 */

export const APPROVED_ORIGINS = new Set([
  'https://gymstack.srcodelab.space',
  'https://fitcore-gym-saas.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://sr-code-labs-gym-saas.vercel.app',
  'https://fitcore.srcodelabs.com',
]);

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

export function handleCors(req: any, res: any, allowedMethods = 'GET, POST, OPTIONS'): boolean {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const origin = req.headers?.origin;

  if (origin) {
    if (!APPROVED_ORIGINS.has(origin)) {
      res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
      return false;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', allowedMethods);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Cron-Secret');
    res.setHeader('Access-Control-Max-Age', '86400');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }

  return true;
}
