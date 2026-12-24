import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, '../dist');
const isProduction = process.env.NODE_ENV === 'production';
const allowedOrigins = (process.env.APP_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean);
app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    if (!origin || !allowedOrigins.length || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  methods: ['GET', 'HEAD', 'OPTIONS'],
}));
app.use(express.json({ limit: '64kb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isProduction) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.get('/api/health', (_req, res) => res.status(200).json({
  status: 'ok', service: 'marketpilot-web', release: '1.5.0',
  database: process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY ? 'supabase_configured' : 'not_configured',
}));
app.get('/api/readiness', (_req, res) => {
  const supabaseConfigured = Boolean(process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY);
  res.status(supabaseConfigured ? 200 : 503).json({
    product: 'MarketPilot', release: '1.5.0', ready: supabaseConfigured,
    authentication: 'supabase_auth', workspacePersistence: 'workspace_id_scoped_jsonb_with_rls', teamWorkspaces: 'migration_required', subscriptions: 'billing_not_configured',
    liveSocialMessaging: false, liveSocialResearch: false, liveAiExecution: false,
    livePaymentVerification: false, automationQueue: 'database/migrations/003_autonomous_marketing_engine.sql', automationWorker: 'separate_render_background_worker_required', liveSocialPublishing: false, liveLeadMessaging: false,
    note: 'Apply migrations 002 and 003, then deploy the separate paid background worker with server-only service-role credentials. Social publishing, lead messaging and billing remain unavailable until official integrations are configured and tested.',
  });
});

if (isProduction) {
  app.use(express.static(distPath, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}
app.use((err, _req, res, _next) => {
  const status = err.message === 'Origin is not allowed by CORS' ? 403 : 500;
  res.status(status).json({ error: status === 403 ? 'Origin not allowed' : 'Internal server error' });
});
const port = Number(process.env.PORT || 4000);
app.listen(port, '0.0.0.0', () => console.log(`MarketPilot listening on ${port}`));
