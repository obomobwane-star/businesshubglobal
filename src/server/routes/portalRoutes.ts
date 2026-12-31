import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { and, count, desc, eq, gt, ne, sql } from 'drizzle-orm';
import { Router, type Response } from 'express';
import multer from 'multer';
import { db } from '../../db/index.ts';
import {
  aiClientAnalyses,
  aiServiceRecommendations,
  companies,
  contractDocuments,
  contracts,
  conversationMembers,
  conversations,
  invoiceItems,
  invoices,
  messages,
  notifications,
  payments,
  profiles,
  projectFiles,
  projectMilestones,
  projects,
  projectTasks,
  quotationItems,
  quotations,
  revisionRequests,
  servicePackages,
  serviceRequests,
  staffInvitations,
  subscriptions,
  supportTicketMessages,
  supportTickets,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import {
  triggerContractActivatedAutomation,
  triggerQuotationAcceptedAutomation,
} from '../automation.ts';
import {
  canProfileAccessProject,
  cleanText,
  ensureStorageDir,
  handleRouteError,
  makeRef,
  notifyAdmins,
  notifyUser,
  parsePositiveInt,
  PRIVATE_STORAGE_ROOT,
  recordAuditLog,
  resolveSafeStoragePath,
  safeUrl,
  toMoneyString,
} from '../helpers.ts';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'application/zip',
]);

ensureStorageDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureStorageDir();
    cb(null, PRIVATE_STORAGE_ROOT);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 10);
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB cap
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type. Allowed: PDF, images, Office docs, TXT, ZIP.'));
      return;
    }
    cb(null, true);
  },
});

export const portalRouter = Router();
portalRouter.use(requireAuth);

// --- Profile & One-Time Admin Claim ---
portalRouter.get('/me', async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const [{ value: adminCount }] = await db
      .select({ value: count() })
      .from(profiles)
      .where(eq(profiles.role, 'admin'));

    res.json({
      profile,
      canClaimInitialAdmin: Number(adminCount) === 0,
      emailVerified: Boolean(req.user?.email_verified),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/me', err);
  }
});

portalRouter.patch('/me', async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const body = req.body as Record<string, unknown>;
    const [updated] = await db
      .update(profiles)
      .set({
        fullName: cleanText(body.fullName, 140) || profile.fullName,
        phone: cleanText(body.phone, 40),
        country: cleanText(body.country, 80),
        companyName: cleanText(body.companyName, 160),
        businessCategory: cleanText(body.businessCategory, 120),
        website: safeUrl(body.website),
        businessDescription: cleanText(body.businessDescription, 1200),
        contactPreference: ['email', 'phone', 'whatsapp'].includes(String(body.contactPreference))
          ? String(body.contactPreference)
          : 'email',
        isIndividual: Boolean(body.isIndividual),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, profile.id))
      .returning();

    await recordAuditLog({
      actor: profile,
      action: 'profile.updated',
      entityType: 'profile',
      entityId: profile.id,
      ipAddress: req.ip,
    });

    res.json({ profile: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/portal/me', err);
  }
});

portalRouter.post('/claim-admin', async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const updated = await db.transaction(async (tx) => {
      const [{ value: adminCount }] = await tx
        .select({ value: count() })
        .from(profiles)
        .where(eq(profiles.role, 'admin'));
      if (Number(adminCount) > 0) {
        return null;
      }
      const [promoted] = await tx
        .update(profiles)
        .set({
          role: 'admin',
          staffRole: 'owner',
          employmentType: 'full_time',
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, profile.id))
        .returning();
      return promoted;
    });

    if (!updated) {
      res.status(409).json({
        error: 'An administrator account already exists. Ask an administrator to adjust roles.',
      });
      return;
    }

    await recordAuditLog({
      actor: updated,
      action: 'admin.initial_claim',
      entityType: 'profile',
      entityId: updated.id,
      ipAddress: req.ip,
    });

    res.json({ profile: updated });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/claim-admin', err);
  }
});

// --- Client Dashboard Summary ---
portalRouter.get('/summary', async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const clientId = profile.id;

    const [
      [activeProjectsRow],
      [completedProjectsRow],
      [pendingQuotesRow],
      [activeContractsRow],
      [outstandingInvoicesRow],
      [unreadNotificationsRow],
      [pendingRequestsRow],
      recentRequests,
      recentNotifications,
      upcomingMilestones,
      openConversations,
    ] = await Promise.all([
      db
        .select({ value: count() })
        .from(projects)
        .where(
          and(
            eq(projects.clientId, clientId),
            ne(projects.status, 'completed'),
            ne(projects.status, 'cancelled')
          )
        ),
      db
        .select({ value: count() })
        .from(projects)
        .where(and(eq(projects.clientId, clientId), eq(projects.status, 'completed'))),
      db
        .select({ value: count() })
        .from(quotations)
        .where(and(eq(quotations.clientId, clientId), eq(quotations.status, 'sent'))),
      db
        .select({ value: count() })
        .from(contracts)
        .where(and(eq(contracts.clientId, clientId), eq(contracts.status, 'active'))),
      db
        .select({
          totalDue: sql<string>`COALESCE(SUM(${invoices.totalAmount} - ${invoices.paidAmount}), 0)::text`,
          openCount: count(),
        })
        .from(invoices)
        .where(
          and(
            eq(invoices.clientId, clientId),
            sql`${invoices.status} IN ('issued', 'awaiting_payment', 'partially_paid', 'overdue')`
          )
        ),
      db
        .select({ value: count() })
        .from(notifications)
        .where(and(eq(notifications.recipientId, clientId), eq(notifications.isRead, false))),
      db
        .select({ value: count() })
        .from(serviceRequests)
        .where(
          and(
            eq(serviceRequests.clientId, clientId),
            sql`${serviceRequests.status} IN ('submitted', 'under_review', 'more_info_required')`
          )
        ),
      db
        .select()
        .from(serviceRequests)
        .where(eq(serviceRequests.clientId, clientId))
        .orderBy(desc(serviceRequests.updatedAt))
        .limit(5),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.recipientId, clientId))
        .orderBy(desc(notifications.createdAt))
        .limit(6),
      db
        .select({
          id: projectMilestones.id,
          title: projectMilestones.title,
          dueDate: projectMilestones.dueDate,
          status: projectMilestones.status,
          projectId: projectMilestones.projectId,
          projectName: projects.name,
        })
        .from(projectMilestones)
        .innerJoin(projects, eq(projectMilestones.projectId, projects.id))
        .where(
          and(
            eq(projects.clientId, clientId),
            ne(projectMilestones.status, 'completed'),
            ne(projectMilestones.dueDate, '')
          )
        )
        .orderBy(projectMilestones.dueDate)
        .limit(5),
      db
        .select({ id: conversations.id, lastMessageAt: conversations.lastMessageAt })
        .from(conversations)
        .where(eq(conversations.clientId, clientId)),
    ]);

    let unreadMessagesCount = 0;
    if (openConversations.length > 0) {
      const memberships = await db
        .select()
        .from(conversationMembers)
        .where(eq(conversationMembers.profileId, clientId));
      const readMap = new Map(memberships.map((m) => [m.conversationId, m.lastReadAt]));
      for (const conv of openConversations) {
        const lastRead = readMap.get(conv.id);
        if (!lastRead || conv.lastMessageAt > lastRead) {
          unreadMessagesCount += 1;
        }
      }
    }

    res.json({
      stats: {
        activeProjects: Number(activeProjectsRow?.value ?? 0),
        completedProjects: Number(completedProjectsRow?.value ?? 0),
        pendingQuotations: Number(pendingQuotesRow?.value ?? 0),
        activeContracts: Number(activeContractsRow?.value ?? 0),
        outstandingBalance: outstandingInvoicesRow?.totalDue ?? '0.00',
        openInvoicesCount: Number(outstandingInvoicesRow?.openCount ?? 0),
        unreadNotifications: Number(unreadNotificationsRow?.value ?? 0),
        pendingRequests: Number(pendingRequestsRow?.value ?? 0),
        unreadMessages: unreadMessagesCount,
      },
      recentRequests,
      recentNotifications,
      upcomingMilestones,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/summary', err);
  }
});

// --- Companies (multiple business profiles per client) ---
portalRouter.get('/companies', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(companies)
      .where(eq(companies.ownerProfileId, req.profile!.id))
      .orderBy(desc(companies.createdAt));
    res.json({ companies: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/companies', err);
  }
});

portalRouter.post('/companies', async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 160);
    if (name.length < 2) {
      res.status(400).json({ error: 'Company name is required.' });
      return;
    }
    const [created] = await db
      .insert(companies)
      .values({
        ownerProfileId: req.profile!.id,
        name,
        category: cleanText(body.category, 120),
        website: safeUrl(body.website),
        country: cleanText(body.country, 80),
        phone: cleanText(body.phone, 40),
        description: cleanText(body.description, 1000),
      })
      .returning();
    res.status(201).json({ company: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/companies', err);
  }
});

portalRouter.delete('/companies/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid company ID.' });
      return;
    }
    const deleted = await db
      .delete(companies)
      .where(and(eq(companies.id, id), eq(companies.ownerProfileId, req.profile!.id)))
      .returning();
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, 'DELETE /api/portal/companies/:id', err);
  }
});

// --- Packages & Subscriptions ---
portalRouter.get('/packages', async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(servicePackages)
      .where(eq(servicePackages.isActive, true))
      .orderBy(servicePackages.id);
    res.json({ packages: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/packages', err);
  }
});

portalRouter.get('/subscriptions', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: subscriptions.id,
        status: subscriptions.status,
        billingCycle: subscriptions.billingCycle,
        agreedPrice: subscriptions.agreedPrice,
        currency: subscriptions.currency,
        nextRenewalDate: subscriptions.nextRenewalDate,
        notes: subscriptions.notes,
        createdAt: subscriptions.createdAt,
        packageId: servicePackages.id,
        packageName: servicePackages.name,
        packageModel: servicePackages.billingModel,
        renewalTerms: servicePackages.renewalTerms,
      })
      .from(subscriptions)
      .innerJoin(servicePackages, eq(subscriptions.servicePackageId, servicePackages.id))
      .where(eq(subscriptions.clientId, req.profile!.id))
      .orderBy(desc(subscriptions.createdAt));
    res.json({ subscriptions: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/subscriptions', err);
  }
});

portalRouter.post('/subscriptions', async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const packageId = parsePositiveInt(body.servicePackageId);
    if (!packageId) {
      res.status(400).json({ error: 'Please select a valid service package.' });
      return;
    }
    const [pkg] = await db
      .select()
      .from(servicePackages)
      .where(and(eq(servicePackages.id, packageId), eq(servicePackages.isActive, true)));
    if (!pkg) {
      res.status(404).json({ error: 'Package not found.' });
      return;
    }

    const [created] = await db
      .insert(subscriptions)
      .values({
        clientId: req.profile!.id,
        servicePackageId: pkg.id,
        status: 'requested', // Requires approval workflow — never auto-charges
        billingCycle: pkg.billingModel,
        agreedPrice: pkg.priceAmount,
        currency: pkg.currency,
        notes: cleanText(body.notes, 800),
      })
      .returning();

    await notifyAdmins({
      type: 'subscription_requested',
      title: 'New package request',
      body: `${req.profile!.fullName || req.profile!.email} requested ${pkg.name}.`,
      linkPath: '/admin',
    });

    res.status(201).json({ subscription: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/subscriptions', err);
  }
});

portalRouter.patch('/subscriptions/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid subscription ID.' });
      return;
    }
    const action = cleanText((req.body as Record<string, unknown>).action, 40);
    const notes = cleanText((req.body as Record<string, unknown>).notes, 800);
    if (!['request_upgrade', 'request_cancel'].includes(action)) {
      res.status(400).json({ error: 'Invalid subscription action.' });
      return;
    }
    const nextStatus = action === 'request_upgrade' ? 'upgrade_requested' : 'cancellation_requested';
    const [updated] = await db
      .update(subscriptions)
      .set({ status: nextStatus, notes, updatedAt: new Date() })
      .where(and(eq(subscriptions.id, id), eq(subscriptions.clientId, req.profile!.id)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Subscription not found.' });
      return;
    }
    await notifyAdmins({
      type: 'subscription_change',
      title: action === 'request_upgrade' ? 'Package upgrade requested' : 'Cancellation requested',
      body: `${req.profile!.email} updated subscription #${id}.`,
      linkPath: '/admin',
    });
    res.json({ subscription: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/portal/subscriptions/:id', err);
  }
});

// --- Service Requests ---
portalRouter.get('/requests', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(serviceRequests)
      .where(eq(serviceRequests.clientId, req.profile!.id))
      .orderBy(desc(serviceRequests.createdAt));
    res.json({ requests: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/requests', err);
  }
});

portalRouter.post('/requests', async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const body = req.body as Record<string, unknown>;
    const description = cleanText(body.description, 3000);
    const isDraft = body.status === 'draft';
    if (!isDraft && description.length < 15) {
      res.status(400).json({ error: 'Please describe your project (at least 15 characters).' });
      return;
    }
    const divisionName = cleanText(body.divisionName, 160);
    if (!isDraft && !divisionName) {
      res.status(400).json({ error: 'Please select a service division.' });
      return;
    }

    const [created] = await db
      .insert(serviceRequests)
      .values({
        referenceCode: makeRef('REQ'),
        clientId: profile.id,
        companyId: parsePositiveInt(body.companyId),
        divisionName,
        serviceName: cleanText(body.serviceName, 160),
        businessName: cleanText(body.businessName, 160) || profile.companyName,
        description: description || 'Draft service request',
        objectives: cleanText(body.objectives, 1500),
        budgetRange: cleanText(body.budgetRange, 100),
        preferredDeadline: cleanText(body.preferredDeadline, 80),
        requiredDeliverables: cleanText(body.requiredDeliverables, 1500),
        additionalRequirements: cleanText(body.additionalRequirements, 1200),
        status: isDraft ? 'draft' : 'submitted',
      })
      .returning();

    if (!isDraft && created) {
      await notifyAdmins({
        type: 'service_request_submitted',
        title: `New service request: ${created.referenceCode}`,
        body: `${profile.fullName || profile.email} requested ${created.serviceName || created.divisionName}.`,
        linkPath: '/admin',
      });
    }

    await recordAuditLog({
      actor: profile,
      action: isDraft ? 'service_request.draft_saved' : 'service_request.submitted',
      entityType: 'service_request',
      entityId: created?.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ request: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/requests', err);
  }
});

portalRouter.patch('/requests/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }
    const [existing] = await db
      .select()
      .from(serviceRequests)
      .where(and(eq(serviceRequests.id, id), eq(serviceRequests.clientId, req.profile!.id)));
    if (!existing) {
      res.status(404).json({ error: 'Service request not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (body.action === 'cancel') {
      if (['converted_to_project', 'cancelled', 'rejected'].includes(existing.status)) {
        res.status(400).json({ error: 'This request can no longer be cancelled.' });
        return;
      }
      const [cancelled] = await db
        .update(serviceRequests)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(serviceRequests.id, id))
        .returning();
      res.json({ request: cancelled });
      return;
    }

    if (!['draft', 'more_info_required', 'submitted'].includes(existing.status)) {
      res.status(400).json({ error: 'Requests under active review cannot be edited.' });
      return;
    }

    const nextStatus =
      body.submit === true && existing.status === 'draft'
        ? 'submitted'
        : existing.status === 'more_info_required' && body.submit === true
        ? 'under_review'
        : existing.status;

    const [updated] = await db
      .update(serviceRequests)
      .set({
        divisionName: cleanText(body.divisionName, 160) || existing.divisionName,
        serviceName: cleanText(body.serviceName, 160),
        businessName: cleanText(body.businessName, 160),
        description: cleanText(body.description, 3000) || existing.description,
        objectives: cleanText(body.objectives, 1500),
        budgetRange: cleanText(body.budgetRange, 100),
        preferredDeadline: cleanText(body.preferredDeadline, 80),
        requiredDeliverables: cleanText(body.requiredDeliverables, 1500),
        additionalRequirements: cleanText(body.additionalRequirements, 1200),
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, id))
      .returning();

    if (nextStatus === 'submitted' && existing.status === 'draft') {
      await notifyAdmins({
        type: 'service_request_submitted',
        title: `Service request submitted: ${existing.referenceCode}`,
        body: `${req.profile!.email} submitted a previously drafted request.`,
        linkPath: '/admin',
      });
    }

    res.json({ request: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/portal/requests/:id', err);
  }
});

// --- Quotations (Client View & Authenticated Decision) ---
portalRouter.get('/quotations', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(quotations)
      .where(and(eq(quotations.clientId, req.profile!.id), ne(quotations.status, 'draft')))
      .orderBy(desc(quotations.createdAt));

    const enriched = await Promise.all(
      rows.map(async (q) => {
        const items = await db
          .select()
          .from(quotationItems)
          .where(eq(quotationItems.quotationId, q.id));
        return { ...q, items };
      })
    );
    res.json({ quotations: enriched });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/quotations', err);
  }
});

portalRouter.post('/quotations/:id/respond', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid quotation ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const decision = String(body.decision);
    const note = cleanText(body.note, 1000);
    if (!['accept', 'modifications_requested', 'reject'].includes(decision)) {
      res.status(400).json({ error: 'Invalid response action.' });
      return;
    }
    const [existing] = await db
      .select()
      .from(quotations)
      .where(and(eq(quotations.id, id), eq(quotations.clientId, req.profile!.id)));
    if (!existing || existing.status === 'draft') {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    if (!['sent', 'modifications_requested'].includes(existing.status)) {
      res.status(400).json({ error: 'A response has already been recorded for this quotation.' });
      return;
    }

    const nextStatus =
      decision === 'accept'
        ? 'accepted'
        : decision === 'reject'
        ? 'rejected'
        : 'modifications_requested';

    const [updated] = await db
      .update(quotations)
      .set({
        status: nextStatus,
        clientResponseNote: note,
        respondedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(quotations.id, id))
      .returning();

    if (existing.serviceRequestId && decision === 'accept') {
      await db
        .update(serviceRequests)
        .set({ status: 'approved', updatedAt: new Date() })
        .where(eq(serviceRequests.id, existing.serviceRequestId));
    }

    await notifyAdmins({
      type: 'quotation_response',
      title: `Quotation ${existing.quoteNumber}: ${nextStatus.replace(/_/g, ' ')}`,
      body: `${req.profile!.fullName || req.profile!.email} responded to quotation ${existing.quoteNumber}.`,
      linkPath: '/admin',
    });

    if (decision === 'accept') {
      await triggerQuotationAcceptedAutomation({
        quotationId: existing.id,
        quoteNumber: existing.quoteNumber,
        title: existing.title,
        actorId: req.profile!.id,
      });
    }

    await recordAuditLog({
      actor: req.profile,
      action: `quotation.${nextStatus}`,
      entityType: 'quotation',
      entityId: id,
      ipAddress: req.ip,
    });

    res.json({ quotation: updated });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/quotations/:id/respond', err);
  }
});

// --- Contracts (Client View & Honest Terms Acknowledgement) ---
portalRouter.get('/contracts', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(contracts)
      .where(and(eq(contracts.clientId, req.profile!.id), ne(contracts.status, 'draft')))
      .orderBy(desc(contracts.createdAt));

    const enriched = await Promise.all(
      rows.map(async (c) => {
        const docs = await db
          .select({
            id: contractDocuments.id,
            title: contractDocuments.title,
            fileId: contractDocuments.fileId,
            originalName: projectFiles.originalName,
            mimeType: projectFiles.mimeType,
          })
          .from(contractDocuments)
          .innerJoin(projectFiles, eq(contractDocuments.fileId, projectFiles.id))
          .where(eq(contractDocuments.contractId, c.id));
        return { ...c, documents: docs };
      })
    );
    res.json({ contracts: enriched });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/contracts', err);
  }
});

portalRouter.post('/contracts/:id/respond', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid contract ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const action = String(body.action);
    const note = cleanText(body.note, 1200);
    const typedName = cleanText(body.signedByName, 140);

    const [existing] = await db
      .select()
      .from(contracts)
      .where(and(eq(contracts.id, id), eq(contracts.clientId, req.profile!.id)));
    if (!existing || existing.status === 'draft') {
      res.status(404).json({ error: 'Contract not found.' });
      return;
    }

    if (action === 'request_changes') {
      const [updated] = await db
        .update(contracts)
        .set({
          status: 'pending_review',
          clientChangeNote: note,
          updatedAt: new Date(),
        })
        .where(eq(contracts.id, id))
        .returning();
      await notifyAdmins({
        type: 'contract_changes_requested',
        title: `Contract changes requested: ${existing.contractRef}`,
        body: `${req.profile!.email} requested changes to ${existing.title}.`,
        linkPath: '/admin',
      });
      res.json({ contract: updated });
      return;
    }

    if (action === 'acknowledge_terms') {
      if (typedName.length < 2) {
        res.status(400).json({ error: 'Please type your full legal name to acknowledge these terms.' });
        return;
      }
      // Explicitly marks acknowledgement as portal acceptance awaiting formal e-signature provider if legally required.
      const [updated] = await db
        .update(contracts)
        .set({
          status: 'active',
          signedByName: typedName,
          signedAt: new Date(),
          signatureMethod: 'authenticated_portal_acknowledgement',
          updatedAt: new Date(),
        })
        .where(eq(contracts.id, id))
        .returning();
      await notifyAdmins({
        type: 'contract_acknowledged',
        title: `Contract acknowledged: ${existing.contractRef}`,
        body: `${typedName} acknowledged contract terms via authenticated portal session.`,
        linkPath: '/admin',
      });
      await triggerContractActivatedAutomation({ contractId: id, actorId: req.profile!.id });
      await recordAuditLog({
        actor: req.profile,
        action: 'contract.terms_acknowledged',
        entityType: 'contract',
        entityId: id,
        details: { signedByName: typedName, method: 'authenticated_portal_acknowledgement' },
        ipAddress: req.ip,
      });
      res.json({ contract: updated });
      return;
    }

    res.status(400).json({ error: 'Unsupported contract action.' });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/contracts/:id/respond', err);
  }
});

// --- Projects & Milestones ---
portalRouter.get('/projects', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(projects)
      .where(eq(projects.clientId, req.profile!.id))
      .orderBy(desc(projects.updatedAt));
    res.json({ projects: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/projects', err);
  }
});

portalRouter.get('/projects/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const access = await canProfileAccessProject(req.profile!, id);
    if (!access.allowed) {
      res.status(403).json({ error: 'Access denied to this project.' });
      return;
    }
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const [milestones, tasks, files, revisions] = await Promise.all([
      db
        .select()
        .from(projectMilestones)
        .where(eq(projectMilestones.projectId, id))
        .orderBy(projectMilestones.sortOrder, projectMilestones.id),
      db
        .select()
        .from(projectTasks)
        .where(eq(projectTasks.projectId, id))
        .orderBy(desc(projectTasks.createdAt)),
      db
        .select({
          id: projectFiles.id,
          originalName: projectFiles.originalName,
          category: projectFiles.category,
          mimeType: projectFiles.mimeType,
          sizeBytes: projectFiles.sizeBytes,
          visibility: projectFiles.visibility,
          createdAt: projectFiles.createdAt,
        })
        .from(projectFiles)
        .where(
          req.profile!.role === 'client'
            ? and(
                eq(projectFiles.projectId, id),
                eq(projectFiles.visibility, 'client_and_team')
              )
            : eq(projectFiles.projectId, id)
        )
        .orderBy(desc(projectFiles.createdAt)),
      db
        .select()
        .from(revisionRequests)
        .where(eq(revisionRequests.projectId, id))
        .orderBy(desc(revisionRequests.createdAt)),
    ]);

    res.json({ project, milestones, tasks, files, revisions });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/projects/:id', err);
  }
});

// --- Revision & Scope Change Requests ---
portalRouter.get('/revisions', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: revisionRequests.id,
        projectId: revisionRequests.projectId,
        projectName: projects.name,
        projectRef: projects.projectRef,
        deliverableRef: revisionRequests.deliverableRef,
        description: revisionRequests.description,
        isChangeRequest: revisionRequests.isChangeRequest,
        status: revisionRequests.status,
        adminResponse: revisionRequests.adminResponse,
        createdAt: revisionRequests.createdAt,
      })
      .from(revisionRequests)
      .innerJoin(projects, eq(revisionRequests.projectId, projects.id))
      .where(eq(revisionRequests.clientId, req.profile!.id))
      .orderBy(desc(revisionRequests.createdAt));
    res.json({ revisions: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/revisions', err);
  }
});

portalRouter.post('/revisions', async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const projectId = parsePositiveInt(body.projectId);
    const deliverableRef = cleanText(body.deliverableRef, 160);
    const description = cleanText(body.description, 2000);
    if (!projectId || !deliverableRef || description.length < 10) {
      res.status(400).json({
        error: 'Project, deliverable reference, and detailed description (10+ chars) are required.',
      });
      return;
    }

    const [proj] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.clientId, req.profile!.id)));
    if (!proj) {
      res.status(403).json({ error: 'You can only submit revisions on your own projects.' });
      return;
    }

    const [created] = await db
      .insert(revisionRequests)
      .values({
        projectId,
        clientId: req.profile!.id,
        deliverableRef,
        description,
        isChangeRequest: Boolean(body.isChangeRequest),
        status: 'submitted',
      })
      .returning();

    await notifyAdmins({
      type: 'revision_submitted',
      title: `Revision requested on ${proj.projectRef}`,
      body: `${deliverableRef}: ${description.slice(0, 120)}`,
      linkPath: '/admin',
    });

    res.status(201).json({ revision: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/revisions', err);
  }
});

// --- Private File Upload & Authenticated Download ---
portalRouter.get('/files', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: projectFiles.id,
        projectId: projectFiles.projectId,
        originalName: projectFiles.originalName,
        category: projectFiles.category,
        mimeType: projectFiles.mimeType,
        sizeBytes: projectFiles.sizeBytes,
        createdAt: projectFiles.createdAt,
      })
      .from(projectFiles)
      .where(
        and(
          eq(projectFiles.clientId, req.profile!.id),
          eq(projectFiles.visibility, 'client_and_team')
        )
      )
      .orderBy(desc(projectFiles.createdAt));
    res.json({ files: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/files', err);
  }
});

portalRouter.post(
  '/files',
  (req: AuthRequest, res: Response, next) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'File upload failed.';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  },
  async (req: AuthRequest, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a file to upload.' });
        return;
      }
      const profile = req.profile!;
      const body = req.body as Record<string, unknown>;
      const projectId = parsePositiveInt(body.projectId);
      const serviceRequestId = parsePositiveInt(body.serviceRequestId);

      let targetClientId = profile.id;
      if (projectId) {
        const access = await canProfileAccessProject(profile, projectId);
        if (!access.allowed || !access.projectClientId) {
          fs.unlink(file.path, () => {});
          res.status(403).json({ error: 'Access denied to attach files to this project.' });
          return;
        }
        targetClientId = access.projectClientId;
      } else if (profile.role === 'admin') {
        const explicitClient = parsePositiveInt(body.clientId);
        if (explicitClient) targetClientId = explicitClient;
      }

      const safeOrigName = path.basename(file.originalname).slice(0, 200);
      const categoryRaw = cleanText(body.category, 40);
      const allowedCats = ['client_asset', 'brief', 'deliverable', 'preview', 'report', 'contract_doc', 'other'];
      const category = allowedCats.includes(categoryRaw) ? categoryRaw : 'client_asset';

      const [record] = await db
        .insert(projectFiles)
        .values({
          projectId,
          serviceRequestId,
          clientId: targetClientId,
          uploadedBy: profile.id,
          category,
          originalName: safeOrigName,
          storageKey: file.filename,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          visibility: profile.role === 'client' ? 'client_and_team' : cleanText(body.visibility, 30) === 'internal_only' ? 'internal_only' : 'client_and_team',
        })
        .returning({
          id: projectFiles.id,
          projectId: projectFiles.projectId,
          originalName: projectFiles.originalName,
          category: projectFiles.category,
          mimeType: projectFiles.mimeType,
          sizeBytes: projectFiles.sizeBytes,
          createdAt: projectFiles.createdAt,
        });

      if (profile.role !== 'client' && targetClientId !== profile.id) {
        await notifyUser({
          recipientId: targetClientId,
          type: 'file_uploaded',
          title: 'New file uploaded',
          body: `${safeOrigName} is ready in your project documents.`,
          linkPath: '/portal/files',
        });
      }

      res.status(201).json({ file: record });
    } catch (err) {
      if (req.file) fs.unlink(req.file.path, () => {});
      handleRouteError(res, 'POST /api/portal/files', err);
    }
  }
);

portalRouter.get('/files/:id/download', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }
    const [fileRec] = await db.select().from(projectFiles).where(eq(projectFiles.id, id));
    if (!fileRec) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const profile = req.profile!;
    let allowed = false;
    if (profile.role === 'admin') {
      allowed = true;
    } else if (profile.role === 'client' && fileRec.clientId === profile.id && fileRec.visibility === 'client_and_team') {
      allowed = true;
    } else if (profile.role === 'staff' && fileRec.projectId) {
      const access = await canProfileAccessProject(profile, fileRec.projectId);
      allowed = access.allowed;
    }

    if (!allowed) {
      res.status(403).json({ error: 'Access denied to this file.' });
      return;
    }

    const filePath = resolveSafeStoragePath(fileRec.storageKey);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored file asset is unavailable on this server instance.' });
      return;
    }

    res.setHeader('Content-Type', fileRec.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileRec.originalName.replace(/["\\\r\n]/g, '_')}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/files/:id/download', err);
  }
});

// --- Client Communication & Messages ---
portalRouter.get('/conversations', async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const rows =
      profile.role === 'admin'
        ? await db
            .select({
              id: conversations.id,
              clientId: conversations.clientId,
              clientEmail: profiles.email,
              clientName: profiles.fullName,
              projectId: conversations.projectId,
              contractId: conversations.contractId,
              subject: conversations.subject,
              type: conversations.type,
              status: conversations.status,
              lastMessageAt: conversations.lastMessageAt,
            })
            .from(conversations)
            .innerJoin(profiles, eq(conversations.clientId, profiles.id))
            .orderBy(desc(conversations.lastMessageAt))
        : await db
            .select({
              id: conversations.id,
              clientId: conversations.clientId,
              projectId: conversations.projectId,
              contractId: conversations.contractId,
              subject: conversations.subject,
              type: conversations.type,
              status: conversations.status,
              lastMessageAt: conversations.lastMessageAt,
            })
            .from(conversations)
            .where(eq(conversations.clientId, profile.id))
            .orderBy(desc(conversations.lastMessageAt));

    res.json({ conversations: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/conversations', err);
  }
});

portalRouter.post('/conversations', async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const body = req.body as Record<string, unknown>;
    const subject = cleanText(body.subject, 180);
    const initialBody = cleanText(body.message, 2500);
    if (subject.length < 3 || initialBody.length < 2) {
      res.status(400).json({ error: 'Subject and initial message are required.' });
      return;
    }

    const typeRaw = cleanText(body.type, 30);
    const type = ['project', 'contract', 'support'].includes(typeRaw) ? typeRaw : 'support';
    const projectId = parsePositiveInt(body.projectId);
    const contractId = parsePositiveInt(body.contractId);

    const [conv] = await db
      .insert(conversations)
      .values({
        clientId: profile.id,
        projectId,
        contractId,
        subject,
        type,
        status: 'open',
      })
      .returning();

    if (conv) {
      await db.insert(messages).values({
        conversationId: conv.id,
        senderId: profile.id,
        body: initialBody,
        isInternalNote: false,
      });
      await db
        .insert(conversationMembers)
        .values({ conversationId: conv.id, profileId: profile.id, lastReadAt: new Date() })
        .onConflictDoNothing();
    }

    await notifyAdmins({
      type: 'new_message',
      title: `New message: ${subject}`,
      body: `${profile.fullName || profile.email}: ${initialBody.slice(0, 120)}`,
      linkPath: '/admin',
    });

    res.status(201).json({ conversation: conv });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/conversations', err);
  }
});

portalRouter.get('/conversations/:id/messages', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const profile = req.profile!;
    const allowed =
      profile.role === 'admin' ||
      (profile.role === 'client' && conv.clientId === profile.id) ||
      (profile.role === 'staff' && conv.projectId
        ? (await canProfileAccessProject(profile, conv.projectId)).allowed
        : false);

    if (!allowed) {
      res.status(403).json({ error: 'Access denied to this conversation.' });
      return;
    }

    const rows = await db
      .select({
        id: messages.id,
        body: messages.body,
        isInternalNote: messages.isInternalNote,
        createdAt: messages.createdAt,
        senderId: messages.senderId,
        senderName: profiles.fullName,
        senderEmail: profiles.email,
        senderRole: profiles.role,
      })
      .from(messages)
      .leftJoin(profiles, eq(messages.senderId, profiles.id))
      .where(
        profile.role === 'client'
          ? and(eq(messages.conversationId, id), eq(messages.isInternalNote, false))
          : eq(messages.conversationId, id)
      )
      .orderBy(messages.createdAt);

    await db
      .insert(conversationMembers)
      .values({ conversationId: id, profileId: profile.id, lastReadAt: new Date() })
      .onConflictDoUpdate({
        target: [conversationMembers.conversationId, conversationMembers.profileId],
        set: { lastReadAt: new Date() },
      });

    res.json({ conversation: conv, messages: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/conversations/:id/messages', err);
  }
});

portalRouter.post('/conversations/:id/messages', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }
    const bodyText = cleanText((req.body as Record<string, unknown>).body, 2500);
    if (bodyText.length < 1) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id));
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const profile = req.profile!;
    const allowed =
      profile.role === 'admin' ||
      (profile.role === 'client' && conv.clientId === profile.id) ||
      (profile.role === 'staff' && conv.projectId
        ? (await canProfileAccessProject(profile, conv.projectId)).allowed
        : false);

    if (!allowed) {
      res.status(403).json({ error: 'Access denied to this conversation.' });
      return;
    }

    const isInternalNote =
      profile.role !== 'client' && Boolean((req.body as Record<string, unknown>).isInternalNote);

    const [msg] = await db
      .insert(messages)
      .values({
        conversationId: id,
        senderId: profile.id,
        body: bodyText,
        isInternalNote,
      })
      .returning();

    await db
      .update(conversations)
      .set({ lastMessageAt: new Date() })
      .where(eq(conversations.id, id));

    if (profile.role === 'client') {
      await notifyAdmins({
        type: 'new_message',
        title: `Reply in: ${conv.subject}`,
        body: bodyText.slice(0, 120),
        linkPath: '/admin',
      });
    } else if (!isInternalNote) {
      await notifyUser({
        recipientId: conv.clientId,
        type: 'new_message',
        title: `BusinessHub replied: ${conv.subject}`,
        body: bodyText.slice(0, 120),
        linkPath: '/portal/messages',
      });
    }

    res.status(201).json({ message: msg });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/conversations/:id/messages', err);
  }
});

// --- Invoices & Payment Confirmations (Never auto-marked Paid!) ---
portalRouter.get('/invoices', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.clientId, req.profile!.id), ne(invoices.status, 'draft')))
      .orderBy(desc(invoices.createdAt));

    const enriched = await Promise.all(
      rows.map(async (inv) => {
        const [items, invPayments] = await Promise.all([
          db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, inv.id)),
          db
            .select()
            .from(payments)
            .where(eq(payments.invoiceId, inv.id))
            .orderBy(desc(payments.createdAt)),
        ]);
        return { ...inv, items, payments: invPayments };
      })
    );
    res.json({ invoices: enriched });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/invoices', err);
  }
});

portalRouter.post('/invoices/:id/payments', async (req: AuthRequest, res: Response) => {
  try {
    const invoiceId = parsePositiveInt(req.params.id);
    if (!invoiceId) {
      res.status(400).json({ error: 'Invalid invoice ID.' });
      return;
    }
    const [inv] = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, invoiceId), eq(invoices.clientId, req.profile!.id)));
    if (!inv || inv.status === 'draft') {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    if (inv.status === 'paid' || inv.status === 'cancelled') {
      res.status(400).json({ error: 'This invoice cannot receive new payment confirmations.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const amountNum = Number.parseFloat(String(body.amount ?? '0'));
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      res.status(400).json({ error: 'Please provide a valid positive payment amount.' });
      return;
    }
    const methodRaw = cleanText(body.method, 30);
    const method = ['mpesa', 'bank_transfer', 'card', 'other'].includes(methodRaw)
      ? methodRaw
      : 'bank_transfer';
    const ref = cleanText(body.externalReference, 120);
    if (ref.length < 3) {
      res.status(400).json({
        error: 'Please enter the transaction or M-Pesa confirmation reference.',
      });
      return;
    }

    // ALWAYS pending_verification — administrator reconciliation or live payment webhook must confirm!
    const [payment] = await db
      .insert(payments)
      .values({
        invoiceId,
        clientId: req.profile!.id,
        amount: toMoneyString(amountNum),
        currency: inv.currency,
        method,
        externalReference: ref,
        clientNotes: cleanText(body.clientNotes, 600),
        status: 'pending_verification',
      })
      .returning();

    await notifyAdmins({
      type: 'payment_submitted',
      title: `Payment pending verification: ${inv.invoiceNumber}`,
      body: `${req.profile!.email} submitted ref ${ref} (${inv.currency} ${toMoneyString(amountNum)}).`,
      linkPath: '/admin',
    });

    res.status(201).json({
      payment,
      note: 'Submitted for administrator verification. Your invoice balance updates only after confirmation.',
    });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/invoices/:id/payments', err);
  }
});

// --- Notifications ---
portalRouter.get('/notifications', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientId, req.profile!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    res.json({ notifications: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/notifications', err);
  }
});

portalRouter.post('/notifications/:id/read', async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.recipientId, req.profile!.id)));
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/notifications/:id/read', err);
  }
});

portalRouter.post('/notifications/read-all', async (req: AuthRequest, res: Response) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.recipientId, req.profile!.id), gt(notifications.id, 0)));
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/notifications/read-all', err);
  }
});

// --- Staff Invitation Acceptance (SHA-256 token verification, email match, single use) ---
portalRouter.post('/accept-invite', async (req: AuthRequest, res: Response) => {
  try {
    const rawToken = cleanText((req.body as Record<string, unknown>).token, 128);
    if (!rawToken || rawToken.length < 16) {
      res.status(400).json({ error: 'Invalid invitation token.' });
      return;
    }
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const profile = req.profile!;

    const result = await db.transaction(async (tx) => {
      const [invite] = await tx
        .select()
        .from(staffInvitations)
        .where(eq(staffInvitations.tokenHash, tokenHash));
      if (!invite || invite.status !== 'pending') {
        return { error: 'Invitation is invalid, revoked, or already used.', status: 404 as const };
      }
      if (new Date(invite.expiresAt) < new Date()) {
        await tx
          .update(staffInvitations)
          .set({ status: 'expired' })
          .where(eq(staffInvitations.id, invite.id));
        return { error: 'This invitation has expired.', status: 410 as const };
      }
      if (invite.email.toLowerCase() !== profile.email.toLowerCase()) {
        return {
          error: `This invitation was issued for ${invite.email}. Sign in with that account to accept.`,
          status: 403 as const,
        };
      }

      const nextRole =
        invite.staffRole === 'owner' || invite.staffRole === 'administrator' ? 'admin' : 'staff';
      const [updatedProfile] = await tx
        .update(profiles)
        .set({
          role: nextRole,
          staffRole: invite.staffRole,
          jobTitle: invite.jobTitle || profile.jobTitle,
          departmentId: invite.departmentId,
          employmentType: invite.employmentType,
          staffIdCode: profile.staffIdCode || `BHG-${String(profile.id).padStart(4, '0')}`,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, profile.id))
        .returning();

      await tx
        .update(staffInvitations)
        .set({
          status: 'accepted',
          acceptedAt: new Date(),
          acceptedByProfileId: profile.id,
        })
        .where(eq(staffInvitations.id, invite.id));

      return { profile: updatedProfile, inviteId: invite.id };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    await recordAuditLog({
      actor: result.profile,
      action: 'staff.invitation_accepted',
      entityType: 'staff_invitation',
      entityId: result.inviteId,
      ipAddress: req.ip,
    });
    res.json({ ok: true, profile: result.profile });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/accept-invite', err);
  }
});

// --- Client Support Tickets (Internal notes strictly hidden from clients) ---
portalRouter.get('/support-tickets', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.clientId, req.profile!.id))
      .orderBy(desc(supportTickets.updatedAt));
    res.json({ tickets: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/support-tickets', err);
  }
});

portalRouter.post('/support-tickets', async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const subject = cleanText(body.subject, 200);
    const description = cleanText(body.description, 2500);
    if (subject.length < 3 || description.length < 10) {
      res.status(400).json({ error: 'Please provide a clear subject and description.' });
      return;
    }
    const [created] = await db
      .insert(supportTickets)
      .values({
        ticketRef: makeRef('TKT'),
        clientId: req.profile!.id,
        projectId: parsePositiveInt(body.projectId),
        category: cleanText(body.category, 60) || 'general',
        priority: ['low', 'medium', 'high', 'urgent'].includes(String(body.priority))
          ? String(body.priority)
          : 'medium',
        subject,
        description,
        status: 'open',
      })
      .returning();

    await notifyAdmins({
      type: 'support_ticket_created',
      title: `New support ticket: ${created?.ticketRef}`,
      body: `${req.profile!.email}: ${subject}`,
      linkPath: '/admin/support',
    });

    res.status(201).json({ ticket: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/support-tickets', err);
  }
});

portalRouter.get('/support-tickets/:id/messages', async (req: AuthRequest, res: Response) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    if (!ticketId) {
      res.status(400).json({ error: 'Invalid ticket ID.' });
      return;
    }
    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(and(eq(supportTickets.id, ticketId), eq(supportTickets.clientId, req.profile!.id)));
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const rows = await db
      .select({
        id: supportTicketMessages.id,
        body: supportTicketMessages.body,
        senderName: profiles.fullName,
        senderEmail: profiles.email,
        createdAt: supportTicketMessages.createdAt,
      })
      .from(supportTicketMessages)
      .leftJoin(profiles, eq(supportTicketMessages.senderId, profiles.id))
      .where(
        and(
          eq(supportTicketMessages.ticketId, ticketId),
          eq(supportTicketMessages.isInternalNote, false)
        )
      )
      .orderBy(supportTicketMessages.createdAt);
    res.json({ messages: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/support-tickets/:id/messages', err);
  }
});

portalRouter.post('/support-tickets/:id/messages', async (req: AuthRequest, res: Response) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    const text = cleanText((req.body as Record<string, unknown>).body, 2500);
    if (!ticketId || !text) {
      res.status(400).json({ error: 'Message body is required.' });
      return;
    }
    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(and(eq(supportTickets.id, ticketId), eq(supportTickets.clientId, req.profile!.id)));
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const [created] = await db
      .insert(supportTicketMessages)
      .values({
        ticketId,
        senderId: req.profile!.id,
        body: text,
        isInternalNote: false,
      })
      .returning();
    await db
      .update(supportTickets)
      .set({ updatedAt: new Date(), status: ticket.status === 'awaiting_client' ? 'in_progress' : ticket.status })
      .where(eq(supportTickets.id, ticketId));
    res.status(201).json({ message: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/portal/support-tickets/:id/messages', err);
  }
});

// --- Phase 4: Client-Isolated Approved AI Reports & Shared Recommendations ---
portalRouter.get('/ai-reports', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: aiClientAnalyses.id,
        analysisRef: aiClientAnalyses.analysisRef,
        websiteUrl: aiClientAnalyses.websiteUrl,
        businessSummary: aiClientAnalyses.businessSummary,
        reportContent: aiClientAnalyses.reportContent,
        approvedAt: aiClientAnalyses.approvedAt,
        createdAt: aiClientAnalyses.createdAt,
      })
      .from(aiClientAnalyses)
      .where(
        and(
          eq(aiClientAnalyses.clientId, req.profile!.id),
          eq(aiClientAnalyses.status, 'approved_for_client')
        )
      )
      .orderBy(desc(aiClientAnalyses.approvedAt));
    res.json({ reports: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/ai-reports', err);
  }
});

portalRouter.get('/ai-recommendations', async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: aiServiceRecommendations.id,
        recRef: aiServiceRecommendations.recRef,
        serviceName: aiServiceRecommendations.serviceName,
        divisionName: aiServiceRecommendations.divisionName,
        rationale: aiServiceRecommendations.rationale,
        deliverables: aiServiceRecommendations.deliverables,
        suggestedTimeline: aiServiceRecommendations.suggestedTimeline,
        dependencies: aiServiceRecommendations.dependencies,
        bundleSuggestion: aiServiceRecommendations.bundleSuggestion,
        estimatedCostNote: aiServiceRecommendations.estimatedCostNote,
        status: aiServiceRecommendations.status,
        createdAt: aiServiceRecommendations.createdAt,
      })
      .from(aiServiceRecommendations)
      .where(
        and(
          eq(aiServiceRecommendations.clientId, req.profile!.id),
          eq(aiServiceRecommendations.sharedWithClient, true)
        )
      )
      .orderBy(desc(aiServiceRecommendations.createdAt));
    res.json({ recommendations: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/portal/ai-recommendations', err);
  }
});
