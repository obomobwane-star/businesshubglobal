import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, isDatabaseConfigured } from './src/db/index.ts';
import { publicInquiries } from './src/db/schema.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { notifyAdmins } from './src/server/helpers.ts';
import { adminRouter } from './src/server/routes/adminRoutes.ts';
import { aiRouter } from './src/server/routes/aiRoutes.ts';
import {
  generateSitemapXml,
  internationalRouter,
  seedInternationalMarketplaceIfEmpty,
} from './src/server/routes/internationalRoutes.ts';
import {
  marketplaceRouter,
  seedKenyaMarketplaceIfEmpty,
} from './src/server/routes/marketplaceRoutes.ts';
import { opsRouter } from './src/server/routes/opsRoutes.ts';
import { portalRouter } from './src/server/routes/portalRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

type InquiryType = 'service_quote' | 'general_contact' | 'consultation' | 'portal_waitlist';

const rateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 25;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX;
}

function cleanString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\0/g, '').slice(0, maxLength);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d\s().-]{7,24}$/;
const ALLOWED_TYPES = new Set<InquiryType>([
  'service_quote',
  'general_contact',
  'consultation',
  'portal_waitlist',
]);

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      phase: 'phase-worldwide-marketplace',
      database: isDatabaseConfigured ? 'postgresql' : 'offline_mock',
      auth: 'firebase-auth',
    });
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const base = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /admin',
        'Disallow: /portal',
        'Disallow: /dashboard',
        'Disallow: /login',
        'Disallow: /register',
        'Disallow: /client-login',
        `Sitemap: ${base}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    try {
      const base = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
      const xml = await generateSitemapXml(base);
      res.type('application/xml').send(xml);
    } catch {
      res.status(500).type('text/plain').send('Failed to generate sitemap.');
    }
  });

  // Public Phase 1 Inquiry Form — now persisted directly in PostgreSQL
  app.post('/api/inquiries', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        ok: false,
        message: 'Too many submissions received. Please wait a few minutes before trying again.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const rawType = cleanString(body.type, 40) as InquiryType;
    const type: InquiryType = ALLOWED_TYPES.has(rawType) ? rawType : 'service_quote';

    // Mandatory backend authentication rule for service quotes and consultations
    if (type === 'service_quote' || type === 'consultation') {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          ok: false,
          message: 'Please sign in or create an account before requesting a quote or consultation.',
        });
        return;
      }
      const token = authHeader.slice('Bearer '.length).trim();
      try {
        await adminAuth.verifyIdToken(token);
      } catch {
        res.status(401).json({
          ok: false,
          message: 'Your session is invalid or expired. Please sign in again.',
        });
        return;
      }
    }

    const clientName = cleanString(body.clientName, 120);
    const companyName = cleanString(body.companyName, 140);
    const email = cleanString(body.email, 160).toLowerCase();
    const phone = cleanString(body.phone, 40);
    const serviceCategory = cleanString(body.serviceCategory, 140);
    const specificService = cleanString(body.specificService, 140);
    const contractModel = cleanString(body.contractModel, 80);
    const budgetRange = cleanString(body.budgetRange, 80);
    const preferredTimeline = cleanString(body.preferredTimeline, 80);
    const projectDescription = cleanString(body.projectDescription, 2500);
    const additionalRequirements = cleanString(body.additionalRequirements, 1200);

    const fieldErrors: Record<string, string> = {};
    if (clientName.length < 2) {
      fieldErrors.clientName = 'Please enter your full name (at least 2 characters).';
    }
    if (!EMAIL_RE.test(email)) {
      fieldErrors.email = 'Please provide a valid email address.';
    }
    if (phone && !PHONE_RE.test(phone)) {
      fieldErrors.phone = 'Please enter a valid phone number (digits, spaces, or + prefix).';
    }
    if (type !== 'portal_waitlist' && projectDescription.length < 15) {
      fieldErrors.projectDescription =
        'Please share a brief description of your request (at least 15 characters).';
    }
    if (type === 'service_quote' && !serviceCategory) {
      fieldErrors.serviceCategory = 'Please select a service division.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({
        ok: false,
        message: 'Some required details are missing or need attention.',
        fieldErrors,
      });
      return;
    }

    try {
      const shortCode = crypto.randomBytes(3).toString('hex').toUpperCase();
      const referenceCode = `BHG-${shortCode}`;
      const [inserted] = await db
        .insert(publicInquiries)
        .values({
          referenceCode,
          type,
          clientName,
          companyName,
          email,
          phone,
          serviceCategory,
          specificService,
          contractModel,
          budgetRange,
          preferredTimeline,
          projectDescription:
            projectDescription || 'Client Portal Phase 2 launch notification request.',
          additionalRequirements,
          status: 'new',
        })
        .returning();

      await notifyAdmins({
        type: 'public_inquiry',
        title: `New public inquiry: ${referenceCode}`,
        body: `${clientName} (${serviceCategory || type}) submitted an inquiry.`,
        linkPath: '/admin',
      });

      res.status(201).json({
        ok: true,
        mode: 'database_persisted',
        message:
          'Your inquiry has been saved securely in BusinessHub Global. Outbound email alerts activate once SMTP credentials are configured.',
        record: {
          id: String(inserted?.id ?? shortCode),
          referenceCode,
          type,
          clientName,
          companyName,
          email,
          phone,
          serviceCategory,
          specificService,
          contractModel,
          budgetRange,
          preferredTimeline,
          projectDescription:
            projectDescription || 'Client Portal Phase 2 launch notification request.',
          additionalRequirements,
          receivedAt: inserted?.createdAt?.toISOString() ?? new Date().toISOString(),
          status: 'received_preview',
        },
      });
    } catch (err) {
      console.error('Failed to persist public inquiry:', err);
      res.status(500).json({
        ok: false,
        message: 'We could not save your inquiry right now. Please try again or use WhatsApp.',
      });
    }
  });

  // Protected Phase 2, Phase 3 & Phase 4 API routes
  app.use('/api/portal', portalRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/ops', opsRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/marketplace', marketplaceRouter);
  app.use('/api/intl', internationalRouter);

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, message: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const distSrcAssets = path.resolve(distPath, 'src/assets');
    if (fs.existsSync(distSrcAssets)) {
      app.use('/src/assets', express.static(distSrcAssets));
    }
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      if (/^\/(admin|portal|dashboard|login|register|client-login)(\/|$)/.test(req.path)) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BusinessHub Global server listening on http://localhost:${PORT}`);
    void seedKenyaMarketplaceIfEmpty();
    void seedInternationalMarketplaceIfEmpty();
  });
}

createServer().catch((err) => {
  console.error('Failed to start BusinessHub Global server:', err);
  process.exit(1);
});
