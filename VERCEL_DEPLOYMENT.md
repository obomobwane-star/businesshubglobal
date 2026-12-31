# BusinessHub Global — Vercel Production Deployment Guide

This guide explains how to deploy **BusinessHub Global** reliably to Vercel using this repository's exact architecture.

## Architecture Overview

- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (clean browser-history URLs, no `#` hashes)
- **Primary Backend (Spark-Plan Friendly):** Firebase Authentication + Cloud Firestore (`gen-lang-client-0004561926`, database ID `ai-studio-businesshubgloba-44cc31d5-aee5-4fcd-ad56-7d0e1940803f`), optional Firebase App Check
- **Optional Extended API:** Express (`server.ts`) for `/api/inquiries` ID-token verification, `/sitemap.xml`, and optional PostgreSQL/AI features when configured
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Vercel Config:** `/vercel.json` (already included with clean SPA rewrites, immutable asset caching, security headers, and `X-Robots-Tag: noindex, nofollow` for private routes)

> **Important Production Note:** Core authentication, service catalog management, orders, quotes, projects, messages, documents metadata, invoices, payments, notifications, reviews, and support tickets run directly against **Firebase Authentication + Cloud Firestore** from the Vite SPA (`dist/`), so they work cleanly on Vercel without requiring paid APIs or Blaze-only features. If you also deploy the optional Express server (`server.ts`) on a Node.js host (Cloud Run, Railway, Render, or Fly.io), set `VITE_API_BASE_URL` in Vercel to point to that origin.

---

## 1. Prepare the Project

1. Confirm dependencies install and the build passes locally:
   ```bash
   npm install
   npm run lint
   npm run build
   ```
2. Verify `/dist` contains `index.html`, `robots.txt`, `assets/`, and `src/assets/images/`.
3. Update placeholder company contact details (`hello@businesshubglobal.example`, phone, WhatsApp number) inside `src/config/siteConfig.ts`.
4. Confirm `.env` and any real credentials are listed in `.gitignore` and **never** committed.

## 2. Upload or Push the Code to GitHub

1. Create a new GitHub repository (private or public).
2. From your project root:
   ```bash
   git init
   git add .
   git commit -m "BusinessHub Global redesign, clean URLs, SEO, and Vercel readiness"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/businesshub-global.git
   git push -u origin main
   ```

## 3. Import the Repository into Vercel

1. Sign in to [vercel.com](https://vercel.com) and click **Add New → Project**.
2. Connect your GitHub account if not already linked.
3. Select the `businesshub-global` repository and click **Import**.

## 4. Identify the Correct Framework Preset

- Select **Vite** (auto-detected from `package.json` and `vercel.json`).
- Do **not** select Next.js or Create React App.

## 5. Configure the Build Command

- **Install Command:** `npm install`
- **Build Command:** `npm run build`

## 6. Configure the Output Directory

- **Output Directory:** `dist`
- Root Directory: `./` (leave default).

## 7. Add Environment Variables

In **Vercel Project → Settings → Environment Variables**, add ONLY **public `VITE_*` variables** to the frontend project:

| Variable | Purpose | Required |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase Web Client API key | Recommended (falls back to `firebase-applet-config.json`) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain | Recommended |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Project ID | Recommended |
| `VITE_FIREBASE_DATABASE_ID` | Cloud Firestore Database ID (`ai-studio-businesshubgloba-44cc31d5-aee5-4fcd-ad56-7d0e1940803f` for the provisioned DB) | Recommended when using a named database |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket (only if Storage is enabled later) | Optional |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase sender ID | Recommended |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID | Recommended |
| `VITE_RECAPTCHA_SITE_KEY` | reCAPTCHA v3 / Enterprise site key to enable Firebase App Check | Optional |
| `VITE_API_BASE_URL` | Base origin of your deployed optional Express API (no trailing slash) | Optional |

**Never** prefix secrets with `VITE_`. Server-only credentials (`GEMINI_API_KEY`, `SQL_*`, `SMTP_*`, `MPESA_*`, `ESIGN_PROVIDER_API_KEY`, ad platform tokens) belong only in a backend host's secret manager—never in Vercel frontend variables or client code.

See `.env.example` for the complete documented variable list.

## 8. Deploy

1. Click **Deploy** in Vercel.
2. Vercel runs `npm install`, executes `npm run build`, publishes `dist/`, and applies all rewrites and headers from `vercel.json`.

## 9. Inspect Build Logs

- Open **Deployments → [Latest Deployment] → Building** to review TypeScript/Vite compilation output.
- Confirm there are no missing image paths, import errors, or warnings about leaked secrets.

## 10. Fix Common Deployment Errors

- **404 on Refresh (e.g., `/services/united-kingdom`):** Confirm `vercel.json` is committed at the repository root and includes the SPA `rewrites` rule.
- **Images Failing to Load:** Ensure `vite.config.ts` retains the `copy-unbundled-src-assets` plugin so `/src/assets/images/*` is copied into `dist/src/assets/images/*`.
- **API Calls Returning HTML / 404:** Set `VITE_API_BASE_URL` to your deployed Express backend URL and redeploy Vercel (Vite bakes `VITE_*` values at build time).
- **Firebase Google / Email Sign-In Blocked:**
  1. In **Firebase Console → Authentication → Sign-in method**, ensure **Email/Password** and **Google** providers are enabled.
  2. Under **Authentication → Settings → Authorized domains**, add your Vercel preview/production domain (e.g., `businesshubglobal.com`).
- **Firestore Security Rules & Local Testing:** Deploy and review `firestore.rules` before broad launch. Run the Emulator Suite tests defined in `firestore.rules.test.ts` locally with Java + Firebase CLI.
- **Build Fails Due to TypeScript Errors:** Run `npm run lint` locally to catch type mismatches before pushing.

## 11. Connect a Custom Domain

1. In Vercel, open **Project → Settings → Domains**.
2. Enter `businesshubglobal.com` (and optionally `www.businesshubglobal.com`).
3. Choose whether `www` redirects to the apex domain (recommended for clean canonical SEO).

## 12. Configure DNS

At your domain registrar (e.g., Cloudflare, Namecheap, GoDaddy), add the records Vercel displays:

- **Apex domain (`@`):** `A` record pointing to `76.76.21.21` (or the current IP shown in your Vercel Domains screen).
- **`www` subdomain:** `CNAME` record pointing to `cname.vercel-dns.com`.

Allow DNS propagation (typically a few minutes to 24 hours).

## 13. Enable HTTPS

Vercel automatically provisions and renews **Let's Encrypt TLS/HTTPS certificates** once DNS verification completes. No manual certificate upload is required.

## 14. Test Production Routes

After deployment, verify each route via direct browser visit AND full page refresh:

- `/` — Homepage
- `/services` — 18-division catalog
- `/services/web-software-development` — Division detail page
- `/services/united-kingdom` — UK country landing page
- `/services/united-states` — US country landing page
- `/global` and `/global/countries` — Worldwide marketplace
- `/kenya`, `/kenya/counties`, `/kenya/providers` — Kenya hub
- `/about`, `/contact`, `/pricing`, `/portfolio`, `/industries`, `/faq`
- `/request-service` — Service quote intake
- `/login` and `/register` — Auth screens (verify `X-Robots-Tag: noindex, nofollow`)
- `/dashboard` and `/admin` — Protected workspaces (verify redirect when signed out and `noindex`)
- `/this-page-does-not-exist` — Custom 404 page
- `/robots.txt` and `/sitemap.xml` — Search engine crawler endpoints

## 15. Redeploy After Updates

- Any push to the `main` branch automatically triggers a new production build and deployment on Vercel.
- Pull requests and secondary branches generate isolated Preview Deployments automatically.
- Whenever you add or change `VITE_*` environment variables, trigger **Deployments → Redeploy** so Vite embeds the updated values.

## SEO Limitations & Next Steps for Client-Rendered SPA

This project currently uses a Vite-built client-rendered React SPA with clean History API URLs, dynamic `<title>`, meta descriptions, canonical links, Open Graph/Twitter cards, JSON-LD structured data, `robots.txt`, and `sitemap.xml`. Modern search engines such as Google execute JavaScript and index clean SPA URLs reliably, **however**:

- Social scrapers (WhatsApp, LinkedIn, Slack, X) do not always execute JavaScript and read the initial static `index.html` tags.
- For full **per-route server-rendered HTML and instant social cards** on every country/service slug, consider adding a prerendering step at build time or migrating public marketing/marketplace routes to SSR in a future phase.
