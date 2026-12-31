# BusinessHub Global — Phase 1, Phase 2 & Phase 3 Platform

**Tagline:** *Your Complete Digital Business Partner.*

BusinessHub Global unites the Phase 1 corporate website and 18-division service catalog (Divisions A–R), the Phase 2 Client Portal and contract management platform, and the **Phase 3 Enterprise Operations, Agency Management & Admin Control Center**.

## Architecture

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Recharts
- **Backend:** Express (`server.ts`) mounting Vite middleware in development and serving `dist/` in production
- **Database:** Cloud SQL for PostgreSQL managed with Drizzle ORM (`src/db/schema.ts`, **49 normalized tables**)
- **Authentication:** Firebase Authentication verified server-side via `firebase-admin`
  - **Google Sign-In:** Auto-configured via `/firebase-applet-config.json`
  - **Email/Password:** Implemented in the UI; enable **Email/Password** in Firebase Console (`Authentication -> Sign-in method -> Email/Password`) before using email sign-up/login in production.
- **Granular RBAC (`src/server/rbac.ts`):** 15 internal staff roles (`owner`, `administrator`, `operations_manager`, `department_manager`, `project_manager`, `web_developer`, `designer`, `social_media_manager`, `advertising_specialist`, `academic_editor`, `research_assistant`, `it_support_specialist`, `finance_officer`, `customer_support_officer`, `contractor`) plus `client`, enforced server-side across `/api/portal/*`, `/api/admin/*`, and `/api/ops/*`.

## Commands

```bash
# Install dependencies
npm install

# Run full-stack development server (port 3000)
npm run dev

# Type-check codebase
npm run lint

# Build production frontend bundle into dist/
npm run build

# Start production server serving dist/ and /api/*
npm start
```

## Phase 3 Modules (`/api/ops/*`)

- **Master Control Center:** Live DB-calculated KPIs, date filters, interactive Recharts analytics (revenue vs expenses, acquisition, projects by status, division demand, team workload), activity search, CSV & printable HTML/PDF export.
- **Departments & Team Management:** 18 default divisions (A–R) + custom expandable departments, department heads, SHA-256 hashed single-use invite-only onboarding (`#/client-login?invite=<token>`), contextual team performance metrics, and role permission matrix viewer.
- **13-Stage Project Operations & 8-Status Task Board:** Table and 13-stage pipeline views, internal health statuses, Kanban/List/Calendar task views, task comments.
- **Agency CRM & Sales Pipeline:** 9-stage lead pipeline, follow-ups, renewals/upsells/cross-sells opportunities, formula-injection-hardened CSV exports.
- **Growth & Studio Operations:**
  - *Advertising Campaigns:* Ad spend strictly separated from management fees; enforces `clientApproved && accountAuthorized` before activation; manual verified metrics only.
  - *Social Media:* Content calendars and approval workflows without storing account passwords.
  - *Creative Studio:* Versioned deliverable review history.
  - *Document & Academic Ops:* Confidentiality levels and explicit academic integrity confirmation.
  - *Application Assistance:* Client-supervised checklists; no official government/portal passwords stored.
- **Financial Control Center:** Company revenue strictly separated from client pass-through/ad-spend funds, expense ledger, gross profit/margin, project profitability, department & client revenue charts.
- **Support Tickets & Knowledge Base:** Client-facing support tickets inside `/portal/support` with internal team notes strictly hidden from clients; access-scoped SOPs, templates & policies.
- **Isolated Internal Team Comms & Announcements:** Separate channels/messages/announcements isolated from client conversations.
- **Automation Engine:** Idempotent workflow hooks on quote acceptance, contract activation, project completion, plus manual/scheduled deadline alerts and contract renewal opportunity generation.
- **Reports & CSV Exports:** Authenticated CSV exports hardened against spreadsheet formula injection (`=`, `+`, `-`, `@`).

## Database Schema (49 Tables)

- **Accounts, RBAC & Team:** `profiles`, `companies`, `company_members`, `staff_assignments`, `departments`, `staff_invitations`
- **Catalog:** `service_categories`, `services`, `service_packages`
- **Intake, CRM & Sales:** `public_inquiries`, `service_requests`, `quotations`, `quotation_items`, `crm_leads`, `sales_opportunities`
- **Contracts, Projects & Tasks:** `contracts`, `contract_documents`, `projects`, `project_members`, `project_milestones`, `project_tasks`, `task_comments`, `project_files`, `revision_requests`
- **Growth & Delivery Ops:** `ad_campaigns`, `social_accounts`, `social_posts`, `creative_deliverables`, `document_orders`, `application_assist_records`
- **Support, Comms & Knowledge:** `conversations`, `conversation_members`, `messages`, `notifications`, `support_tickets`, `support_ticket_messages`, `knowledge_documents`, `internal_channels`, `internal_messages`, `announcements`
- **Finance:** `invoices`, `invoice_items`, `payments`, `subscriptions`, `expenses`
- **Governance & Automation:** `audit_logs`, `platform_settings`, `automation_rules`, `automation_logs`

No fake client records, passwords, fabricated campaign metrics, or simulated payments are seeded. Sync divisions, catalog, default departments, automation rules, and internal channels idempotently via **Sync Catalog & Depts** (`POST /api/admin/sync-catalog`) or **Init Depts & Rules** (`POST /api/ops/bootstrap`).

## Initial Admin & Staff Onboarding

1. Optionally set `INITIAL_ADMIN_EMAIL` in your runtime environment, or let the first authenticated user claim the initial `owner` / `admin` role once via **Claim Initial Admin Role** in `/portal` (`POST /api/portal/claim-admin`).
2. Invite team members and contractors from **Admin Control Center → Departments & Team → Invitations**. Tokens are SHA-256 hashed in PostgreSQL, single-use, email-matched, and expiring.

## External Integrations Requiring Credentials

See `.env.example` for placeholder variable names (never commit secrets):

- **Firebase Email/Password Auth:** Enable in Firebase Console → Authentication → Sign-in method.
- **Transactional Email (`SMTP_*`):** Outbound quote alerts, contract notices, invitations, and invoice emails await SMTP credentials.
- **Online Payments (`MPESA_*` / Stripe):** Client-submitted payment references are recorded strictly as `pending_verification` until verified and reconciled by an administrator or finance officer.
- **Advertising & Social Platform APIs:** Official Meta/Google/TikTok/LinkedIn OAuth credentials are required before live ad metrics sync or automated publishing.
- **Formal E-Signature (`ESIGN_PROVIDER_API_KEY`):** Contract acceptance inside the portal records a timestamped acknowledgement only.
- **Object Storage (`PRIVATE_STORAGE_DIR`):** For multi-instance production deployments, migrate disk storage to Google Cloud Storage or Amazon S3 with signed URLs.

## Security & Verification Checklist

- Confirm `GET /api/health` reports `phase-4` and `postgresql`.
- Confirm unauthenticated requests to `/api/portal/*`, `/api/admin/*`, `/api/ops/*`, and `/api/ai/*` return `401`.
- Confirm `client` accounts cannot access `/api/admin/*`, `/api/ops/*`, or staff `/api/ai/*` endpoints and only see approved AI reports & shared recommendations via `/api/portal/ai-*`.
- Confirm `finance_officer` can access billing/finance endpoints and BI overview without unrelated admin settings.
- Confirm CSV exports neutralize leading formula characters and ad campaigns block `active` status without approval + authorization.
- Confirm no client social or government portal passwords are stored anywhere in the schema.
- Confirm no API key input fields appear in the browser UI; `GEMINI_API_KEY` stays strictly server-side (`ai_usage_logs` records real calls and `provider_unconfigured` errors honestly).

## Phase 4 Modules (`/api/ai/*` — 63 Total Tables)

- **AI Provider Abstraction (`src/server/aiProvider.ts`):** Uses `@google/genai` `ai.interactions.create` strictly server-side (`defaultModel: gemini-helium`, selectable `gemini-3.5-flash-lite`, `store: false`). Enforces per-user/global daily quotas, feature toggles, XML prompt-injection delimiters, and usage/latency/error logging to `ai_usage_logs`. Zero fake AI responses.
- **14 New Phase 4 Tables:** `ai_usage_logs`, `ai_assistant_threads`, `ai_assistant_messages`, `ai_client_analyses`, `ai_content_drafts`, `ai_seo_audits`, `ai_opportunity_leads`, `ai_proposal_drafts`, `ai_reports`, `external_integrations`, `integration_logs`, `ai_knowledge_chunks`, `ai_workflow_runs`, `ai_service_recommendations`.
- **Human-in-the-Loop & Isolation Gates:** Client analyses stay internal until `approved_for_client`; AI marketing campaigns save as `planning` (never auto-launch); proposals require `approved` status before converting to draft quotations; AI workflow runs queue as `pending_approval`; Client AI Assistant reads strictly that client's own records plus public catalog and approved reports.
- **External Integrations (Honest OAuth Status):** `meta_ads`, `google_ads`, `tiktok_ads`, `youtube_ads`, `google_search_console`, and `google_analytics` inspect real server environment variables (`META_ADS_*`, `GOOGLE_ADS_*`, `TIKTOK_ADS_*`, `GSC_*`, `GA4_*`) and display `credentials_required` until configured.

## Kenya Master Services Marketplace (`/api/marketplace/*` — 69 Total Tables)

- **6 New Normalized Tables:** `marketplace_categories`, `marketplace_counties`, `marketplace_services`, `marketplace_providers`, `marketplace_requests`, `marketplace_reviews`.
- **Researched Seed Catalog (`src/data/kenyaMarketplaceSeed.ts`):** Idempotently synced on startup and via **Admin Console → Kenya Marketplace → Sync Missing Catalog Items** (`POST /api/marketplace/admin/seed`):
  - **23 Categories** covering eCitizen, Civil Registration, Passports, DCI/EACC, PSC Jobs, KRA/iTax, Accounting, BRS/Permits, Tenders/AGPO/e-GP, KUCCPS/HELB/KNEC/KASNEB, Academic Integrity Editing, Careers/CVs, NTSA, Ardhisasa, SHA/NSSF, 47 Counties, Agriculture, NGO/PBORA, NEMA/NCA, M-Pesa/Daraja, Documents/PDF, Web/IT, and Marketing/AI.
  - **47 Kenyan Counties** (`001 Mombasa` to `047 Nairobi`) with honest online-readiness notes.
  - **57 Services** backed exclusively by verified `.go.ke`, `.ac.ke`, `.or.ke`, and `developer.safaricom.co.ke` links. Zero fabricated government fees, approval guarantees, search volumes, fake providers, or fake reviews.
- **Public SEO Routes:** `#/kenya`, `#/kenya/counties`, `#/kenya/counties/:slug`, `#/kenya/providers`, and `#/kenya/service/:slug` (dynamic `document.title`, meta description, and JSON-LD `Service` + `FAQPage` structured data).
- **AI Service Discovery (`POST /api/marketplace/ai-discover`):** Scores real PostgreSQL services first; uses server-side Gemini grounded strictly on matched slugs when `GEMINI_API_KEY` is configured, and honestly returns `aiMode: "catalog_match_only"` otherwise.
- **Universal CRM-Linked Requests (`POST /api/marketplace/requests`):** Automatically creates a Phase 3 `crm_leads` entry, notifies admins, and links a Phase 2 `service_requests` record for signed-in clients. Blocks accidental submission of passwords, PINs, or OTPs.
- **Provider Verification RBAC:** `marketplace.manage` controls catalog/request management; `marketplace.providers.verify` gates marking any real provider profile as `verified`.

## International Services Marketplace (`/api/intl/*` — 78 Total Tables)

- **9 New Normalized Tables:** `intl_countries`, `intl_regions`, `intl_categories`, `intl_services`, `intl_country_services`, `intl_service_packages`, `intl_research_sources`, `intl_requests`, `intl_disputes` (reusing `marketplace_providers`, `marketplace_reviews`, `profiles`, `crm_leads`, `service_requests`, `notifications`, and `audit_logs`).
- **Researched Global Catalog (`src/data/internationalMarketplaceSeed.ts`):** Idempotently seeded on startup and via **Admin Control Center → Global Marketplace → Sync Missing Global Data** (`POST /api/intl/admin/seed`):
  - **69 Markets + Worldwide Hub:** Priority launch markets (UK, USA, Canada, Australia, New Zealand, UAE, Saudi Arabia, Qatar, Kuwait, Bahrain, Oman, Ireland, Germany, France, Netherlands, India, Singapore, Philippines, South Africa, Kenya) plus Europe, Asia, Africa, and Latin America/Caribbean markets. Unverified markets are honestly labeled `awaiting_verification` with no fabricated URLs.
  - **14 Categories (A–N)**, **35 Global Master Services**, **33 Verified Country-Service Overrides**, **23 Sub-Regions**, **6 Flexible Packages**, and **27 Verified Official Government Research Sources**.
- **Public SEO Routes, Sitemap & Robots:** `#/global`, `#/global/countries`, `#/global/:countrySlug`, `#/global/service/:slug`, dynamic canonical tags, `hreflang`, JSON-LD structured data, plus server-generated `/sitemap.xml` and `/robots.txt`.
- **AI International Service Matching (`POST /api/intl/ai-match`):** Scores real PostgreSQL catalog entries and detects target countries; uses server-side Gemini strictly grounded on verified DB records when `GEMINI_API_KEY` is configured and falls back honestly to `catalog_match_only` otherwise. Blocks passwords, PINs, OTPs, and sensitive credentials.
- **Compliance & Request Lifecycle:** Enforces explicit `consentAccepted`, blocks credential submission, links public requests to Phase 3 `crm_leads` (and Phase 2 `service_requests` when signed in), supports a 16-state admin request lifecycle and `intl_disputes` tracking, and flags unconfigured live integrations (payments, SMTP, OAuth ads, e-signature) transparently.

