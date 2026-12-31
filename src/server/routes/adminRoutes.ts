import { and, count, desc, eq, inArray, ne, or, sql } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../../db/index.ts';
import {
  auditLogs,
  contracts,
  invoiceItems,
  invoices,
  payments,
  platformSettings,
  profiles,
  projectMembers,
  projectMilestones,
  projects,
  projectTasks,
  publicInquiries,
  quotationItems,
  quotations,
  revisionRequests,
  servicePackages,
  serviceRequests,
  staffAssignments,
  subscriptions,
} from '../../db/schema.ts';
import { syncCatalogTables } from '../../db/seedCatalog.ts';
import { ensureDefaultDepartmentsAndRules, triggerProjectCompletedAutomation } from '../automation.ts';
import { requireAuth, requireRole, type AuthRequest } from '../../middleware/auth.ts';
import { requirePermission } from '../rbac.ts';
import {
  canStaffAccessProject,
  cleanText,
  handleRouteError,
  makeRef,
  notifyUser,
  parsePositiveInt,
  recordAuditLog,
  toMoneyString,
} from '../helpers.ts';

export const adminRouter = Router();
adminRouter.use(requireAuth);

// --- Overview Metrics (Admin gets full financials; Staff gets assigned operational summary only) ---
adminRouter.get('/overview', requireRole('admin', 'staff'), async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;

    if (profile.role === 'staff') {
      const assignedProjects = await db
        .select({
          id: projects.id,
          projectRef: projects.projectRef,
          name: projects.name,
          status: projects.status,
          progressPct: projects.progressPct,
          expectedCompletionDate: projects.expectedCompletionDate,
        })
        .from(projects)
        .leftJoin(staffAssignments, eq(staffAssignments.projectId, projects.id))
        .where(or(eq(projects.managerId, profile.id), eq(staffAssignments.staffId, profile.id)));

      const unique = Array.from(new Map(assignedProjects.map((p) => [p.id, p])).values());
      res.json({
        role: 'staff',
        stats: {
          assignedProjects: unique.length,
          activeProjects: unique.filter((p) => !['completed', 'cancelled'].includes(p.status)).length,
          completedProjects: unique.filter((p) => p.status === 'completed').length,
        },
        projects: unique,
      });
      return;
    }

    const [
      [clientsCount],
      [activeProjectsCount],
      [completedProjectsCount],
      [pendingRequestsCount],
      [pendingQuotesCount],
      [activeContractsCount],
      [outstandingInvoicesRow],
      [verifiedPaymentsRow],
      [publicInquiriesCount],
      recentActivity,
    ] = await Promise.all([
      db.select({ value: count() }).from(profiles).where(eq(profiles.role, 'client')),
      db
        .select({ value: count() })
        .from(projects)
        .where(and(ne(projects.status, 'completed'), ne(projects.status, 'cancelled'))),
      db.select({ value: count() }).from(projects).where(eq(projects.status, 'completed')),
      db
        .select({ value: count() })
        .from(serviceRequests)
        .where(sql`${serviceRequests.status} IN ('submitted', 'under_review', 'more_info_required')`),
      db.select({ value: count() }).from(quotations).where(eq(quotations.status, 'sent')),
      db.select({ value: count() }).from(contracts).where(eq(contracts.status, 'active')),
      db
        .select({
          totalDue: sql<string>`COALESCE(SUM(${invoices.totalAmount} - ${invoices.paidAmount}), 0)::text`,
          openCount: count(),
        })
        .from(invoices)
        .where(sql`${invoices.status} IN ('issued', 'awaiting_payment', 'partially_paid', 'overdue')`),
      db
        .select({
          totalVerified: sql<string>`COALESCE(SUM(${payments.amount}), 0)::text`,
          verifiedCount: count(),
        })
        .from(payments)
        .where(eq(payments.status, 'verified')),
      db.select({ value: count() }).from(publicInquiries).where(eq(publicInquiries.status, 'new')),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(12),
    ]);

    res.json({
      role: 'admin',
      stats: {
        totalClients: Number(clientsCount?.value ?? 0),
        activeProjects: Number(activeProjectsCount?.value ?? 0),
        completedProjects: Number(completedProjectsCount?.value ?? 0),
        pendingRequests: Number(pendingRequestsCount?.value ?? 0),
        pendingQuotations: Number(pendingQuotesCount?.value ?? 0),
        activeContracts: Number(activeContractsCount?.value ?? 0),
        outstandingBalance: outstandingInvoicesRow?.totalDue ?? '0.00',
        openInvoices: Number(outstandingInvoicesRow?.openCount ?? 0),
        verifiedPaymentsTotal: verifiedPaymentsRow?.totalVerified ?? '0.00',
        verifiedPaymentsCount: Number(verifiedPaymentsRow?.verifiedCount ?? 0),
        newPublicInquiries: Number(publicInquiriesCount?.value ?? 0),
      },
      recentActivity,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/overview', err);
  }
});

// --- Catalog Sync ---
adminRouter.post('/sync-catalog', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const result = await syncCatalogTables();
    const opsSeed = await ensureDefaultDepartmentsAndRules();
    await recordAuditLog({
      actor: req.profile,
      action: 'catalog.synced',
      entityType: 'service_catalog',
      details: { ...result, ...opsSeed },
      ipAddress: req.ip,
    });
    res.json({ ok: true, ...result, ...opsSeed });
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/sync-catalog', err);
  }
});

// --- Clients & Staff Management (Admin only) ---
adminRouter.get('/users', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: profiles.id,
        uid: profiles.uid,
        email: profiles.email,
        fullName: profiles.fullName,
        companyName: profiles.companyName,
        phone: profiles.phone,
        country: profiles.country,
        role: profiles.role,
        isActive: profiles.isActive,
        createdAt: profiles.createdAt,
      })
      .from(profiles)
      .orderBy(desc(profiles.createdAt));
    res.json({ users: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/users', err);
  }
});

adminRouter.patch('/users/:id', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Partial<{ role: string; isActive: boolean; updatedAt: Date }> = {
      updatedAt: new Date(),
    };
    if (body.role && ['client', 'staff', 'admin'].includes(String(body.role))) {
      updates.role = String(body.role);
    }
    if (typeof body.isActive === 'boolean') {
      updates.isActive = body.isActive;
    }
    const [updated] = await db
      .update(profiles)
      .set(updates)
      .where(eq(profiles.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    await recordAuditLog({
      actor: req.profile,
      action: 'user.role_or_status_updated',
      entityType: 'profile',
      entityId: id,
      details: updates,
      ipAddress: req.ip,
    });
    res.json({ user: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/admin/users/:id', err);
  }
});

// --- Public Phase 1 Inquiries (Admin only) ---
adminRouter.get('/public-inquiries', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(publicInquiries)
      .orderBy(desc(publicInquiries.createdAt))
      .limit(100);
    res.json({ inquiries: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/public-inquiries', err);
  }
});

// --- Service Requests Management (Admin only) ---
adminRouter.get('/requests', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: serviceRequests.id,
        referenceCode: serviceRequests.referenceCode,
        clientId: serviceRequests.clientId,
        clientEmail: profiles.email,
        clientName: profiles.fullName,
        businessName: serviceRequests.businessName,
        divisionName: serviceRequests.divisionName,
        serviceName: serviceRequests.serviceName,
        description: serviceRequests.description,
        budgetRange: serviceRequests.budgetRange,
        preferredDeadline: serviceRequests.preferredDeadline,
        status: serviceRequests.status,
        adminNotes: serviceRequests.adminNotes,
        createdAt: serviceRequests.createdAt,
      })
      .from(serviceRequests)
      .innerJoin(profiles, eq(serviceRequests.clientId, profiles.id))
      .orderBy(desc(serviceRequests.createdAt));
    res.json({ requests: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/requests', err);
  }
});

adminRouter.patch('/requests/:id', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const allowedStatuses = [
      'submitted',
      'under_review',
      'more_info_required',
      'quotation_prepared',
      'awaiting_approval',
      'approved',
      'rejected',
      'cancelled',
      'converted_to_project',
    ];
    const status = allowedStatuses.includes(String(body.status)) ? String(body.status) : undefined;
    const [updated] = await db
      .update(serviceRequests)
      .set({
        ...(status ? { status } : {}),
        adminNotes: cleanText(body.adminNotes, 1500),
        updatedAt: new Date(),
      })
      .where(eq(serviceRequests.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Service request not found.' });
      return;
    }
    await notifyUser({
      recipientId: updated.clientId,
      type: 'request_updated',
      title: `Request ${updated.referenceCode} updated`,
      body: `Status is now ${updated.status.replace(/_/g, ' ')}.`,
      linkPath: '/portal/requests',
    });
    await recordAuditLog({
      actor: req.profile,
      action: 'service_request.updated',
      entityType: 'service_request',
      entityId: id,
      details: { status: updated.status },
      ipAddress: req.ip,
    });
    res.json({ request: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/admin/requests/:id', err);
  }
});

// --- Quotations (Admin only) ---
adminRouter.get('/quotations', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: quotations.id,
        quoteNumber: quotations.quoteNumber,
        clientId: quotations.clientId,
        clientEmail: profiles.email,
        clientName: profiles.fullName,
        serviceRequestId: quotations.serviceRequestId,
        title: quotations.title,
        scope: quotations.scope,
        deliverables: quotations.deliverables,
        serviceFee: quotations.serviceFee,
        thirdPartyExpenses: quotations.thirdPartyExpenses,
        adBudget: quotations.adBudget,
        taxAmount: quotations.taxAmount,
        totalAmount: quotations.totalAmount,
        currency: quotations.currency,
        durationLabel: quotations.durationLabel,
        paymentTerms: quotations.paymentTerms,
        validUntil: quotations.validUntil,
        status: quotations.status,
        clientResponseNote: quotations.clientResponseNote,
        createdAt: quotations.createdAt,
      })
      .from(quotations)
      .innerJoin(profiles, eq(quotations.clientId, profiles.id))
      .orderBy(desc(quotations.createdAt));
    res.json({ quotations: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/quotations', err);
  }
});

adminRouter.post('/quotations', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const title = cleanText(body.title, 200);
    if (!clientId || title.length < 3) {
      res.status(400).json({ error: 'Client and quotation title are required.' });
      return;
    }

    const serviceFee = Number.parseFloat(String(body.serviceFee ?? 0)) || 0;
    const thirdPartyExpenses = Number.parseFloat(String(body.thirdPartyExpenses ?? 0)) || 0;
    const adBudget = Number.parseFloat(String(body.adBudget ?? 0)) || 0;
    const taxAmount = Number.parseFloat(String(body.taxAmount ?? 0)) || 0;
    const total = Math.max(0, serviceFee + thirdPartyExpenses + adBudget + taxAmount);

    const status = body.status === 'draft' ? 'draft' : 'sent';
    const serviceRequestId = parsePositiveInt(body.serviceRequestId);

    const [created] = await db
      .insert(quotations)
      .values({
        quoteNumber: makeRef('QT'),
        serviceRequestId,
        clientId,
        createdBy: req.profile!.id,
        title,
        scope: cleanText(body.scope, 2500),
        deliverables: cleanText(body.deliverables, 2000),
        serviceFee: toMoneyString(serviceFee),
        thirdPartyExpenses: toMoneyString(thirdPartyExpenses),
        adBudget: toMoneyString(adBudget),
        taxAmount: toMoneyString(taxAmount),
        totalAmount: toMoneyString(total),
        currency: cleanText(body.currency, 8) || 'USD',
        durationLabel: cleanText(body.durationLabel, 100),
        paymentTerms: cleanText(body.paymentTerms, 300) || '50% deposit, 50% on delivery',
        validUntil: cleanText(body.validUntil, 40),
        additionalConditions: cleanText(body.additionalConditions, 1200),
        status,
      })
      .returning();

    if (created && Array.isArray(body.items) && body.items.length > 0) {
      const validItems = body.items
        .map((item) => item as Record<string, unknown>)
        .filter((i) => cleanText(i.description, 300))
        .map((i) => {
          const qty = Number.parseFloat(String(i.quantity ?? 1)) || 1;
          const unit = Number.parseFloat(String(i.unitPrice ?? 0)) || 0;
          return {
            quotationId: created.id,
            description: cleanText(i.description, 300),
            quantity: toMoneyString(qty),
            unitPrice: toMoneyString(unit),
            lineTotal: toMoneyString(qty * unit),
          };
        });
      if (validItems.length > 0) {
        await db.insert(quotationItems).values(validItems);
      }
    }

    if (created && serviceRequestId) {
      await db
        .update(serviceRequests)
        .set({ status: 'quotation_prepared', updatedAt: new Date() })
        .where(eq(serviceRequests.id, serviceRequestId));
    }

    if (created && status === 'sent') {
      await notifyUser({
        recipientId: clientId,
        type: 'quotation_sent',
        title: `New quotation: ${created.quoteNumber}`,
        body: `${created.title} (${created.currency} ${created.totalAmount}) is ready for review.`,
        linkPath: '/portal/quotations',
      });
    }

    await recordAuditLog({
      actor: req.profile,
      action: 'quotation.created',
      entityType: 'quotation',
      entityId: created?.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ quotation: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/quotations', err);
  }
});

// Convert accepted quotation -> Contract + Project
adminRouter.post('/quotations/:id/convert', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid quotation ID.' });
      return;
    }
    const [quote] = await db.select().from(quotations).where(eq(quotations.id, id));
    if (!quote) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    if (quote.status !== 'accepted') {
      res.status(400).json({
        error: 'Only quotations accepted by the authenticated client can be converted.',
      });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [contract] = await tx
        .insert(contracts)
        .values({
          contractRef: makeRef('CTR'),
          clientId: quote.clientId,
          companyId: quote.companyId,
          quotationId: quote.id,
          title: quote.title,
          scopeOfWork: quote.scope,
          deliverables: quote.deliverables,
          durationLabel: quote.durationLabel,
          contractValue: quote.totalAmount,
          currency: quote.currency,
          paymentSchedule: quote.paymentTerms,
          status: 'awaiting_signature',
          createdBy: req.profile!.id,
        })
        .returning();

      const [project] = await tx
        .insert(projects)
        .values({
          projectRef: makeRef('PRJ'),
          clientId: quote.clientId,
          companyId: quote.companyId,
          quotationId: quote.id,
          contractId: contract?.id ?? null,
          name: quote.title,
          description: quote.scope,
          deliverables: quote.deliverables,
          status: 'planning',
          progressPct: 0,
        })
        .returning();

      await tx
        .update(quotations)
        .set({ status: 'converted', updatedAt: new Date() })
        .where(eq(quotations.id, quote.id));

      if (quote.serviceRequestId) {
        await tx
          .update(serviceRequests)
          .set({ status: 'converted_to_project', updatedAt: new Date() })
          .where(eq(serviceRequests.id, quote.serviceRequestId));
      }

      return { contract, project };
    });

    await notifyUser({
      recipientId: quote.clientId,
      type: 'project_and_contract_created',
      title: `Contract & project created for ${quote.quoteNumber}`,
      body: `Review and acknowledge ${result.contract?.contractRef} to begin kickoff.`,
      linkPath: '/portal/contracts',
    });

    await recordAuditLog({
      actor: req.profile,
      action: 'quotation.converted',
      entityType: 'quotation',
      entityId: id,
      details: { projectId: result.project?.id, contractId: result.contract?.id },
      ipAddress: req.ip,
    });

    res.json(result);
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/quotations/:id/convert', err);
  }
});

// --- Contracts (Admin only) ---
adminRouter.get('/contracts', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: contracts.id,
        contractRef: contracts.contractRef,
        clientId: contracts.clientId,
        clientEmail: profiles.email,
        clientName: profiles.fullName,
        title: contracts.title,
        contractValue: contracts.contractValue,
        currency: contracts.currency,
        startDate: contracts.startDate,
        endDate: contracts.endDate,
        revisionLimit: contracts.revisionLimit,
        status: contracts.status,
        signedByName: contracts.signedByName,
        signedAt: contracts.signedAt,
        clientChangeNote: contracts.clientChangeNote,
        createdAt: contracts.createdAt,
      })
      .from(contracts)
      .innerJoin(profiles, eq(contracts.clientId, profiles.id))
      .orderBy(desc(contracts.createdAt));
    res.json({ contracts: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/contracts', err);
  }
});

adminRouter.post('/contracts', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const title = cleanText(body.title, 200);
    if (!clientId || title.length < 3) {
      res.status(400).json({ error: 'Client and contract title are required.' });
      return;
    }
    const statusRaw = String(body.status ?? 'awaiting_signature');
    const status = ['draft', 'pending_review', 'awaiting_signature'].includes(statusRaw)
      ? statusRaw
      : 'awaiting_signature';

    const [created] = await db
      .insert(contracts)
      .values({
        contractRef: makeRef('CTR'),
        clientId,
        title,
        scopeOfWork: cleanText(body.scopeOfWork, 3000),
        deliverables: cleanText(body.deliverables, 2000),
        startDate: cleanText(body.startDate, 40),
        endDate: cleanText(body.endDate, 40),
        durationLabel: cleanText(body.durationLabel, 80),
        contractValue: toMoneyString(body.contractValue),
        currency: cleanText(body.currency, 8) || 'USD',
        paymentSchedule: cleanText(body.paymentSchedule, 400),
        revisionLimit: parsePositiveInt(body.revisionLimit) ?? 2,
        responsibilities: cleanText(body.responsibilities, 1500),
        maintenanceConditions: cleanText(body.maintenanceConditions, 1200),
        cancellationTerms: cleanText(body.cancellationTerms, 1200),
        additionalTerms: cleanText(body.additionalTerms, 1200),
        status,
        createdBy: req.profile!.id,
      })
      .returning();

    if (created && status !== 'draft') {
      await notifyUser({
        recipientId: clientId,
        type: 'contract_created',
        title: `New contract: ${created.contractRef}`,
        body: `${created.title} is ready for your review in the client portal.`,
        linkPath: '/portal/contracts',
      });
    }

    await recordAuditLog({
      actor: req.profile,
      action: 'contract.created',
      entityType: 'contract',
      entityId: created?.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ contract: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/contracts', err);
  }
});

// --- Projects (Admin all; Staff assigned only) ---
adminRouter.get('/projects', requireRole('admin', 'staff'), async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    let rows;
    if (profile.role === 'admin') {
      rows = await db
        .select({
          id: projects.id,
          projectRef: projects.projectRef,
          clientId: projects.clientId,
          clientEmail: profiles.email,
          clientName: profiles.fullName,
          managerId: projects.managerId,
          name: projects.name,
          serviceCategory: projects.serviceCategory,
          status: projects.status,
          progressPct: projects.progressPct,
          startDate: projects.startDate,
          expectedCompletionDate: projects.expectedCompletionDate,
          createdAt: projects.createdAt,
        })
        .from(projects)
        .innerJoin(profiles, eq(projects.clientId, profiles.id))
        .orderBy(desc(projects.updatedAt));
    } else {
      const assigned = await db
        .select({ projectId: staffAssignments.projectId })
        .from(staffAssignments)
        .where(eq(staffAssignments.staffId, profile.id));
      const memberRows = await db
        .select({ projectId: projectMembers.projectId })
        .from(projectMembers)
        .where(eq(projectMembers.profileId, profile.id));
      const allowedIds = Array.from(
        new Set([
          ...assigned.map((a) => a.projectId).filter((v): v is number => v !== null),
          ...memberRows.map((m) => m.projectId),
        ])
      );

      rows = await db
        .select({
          id: projects.id,
          projectRef: projects.projectRef,
          clientId: projects.clientId,
          managerId: projects.managerId,
          name: projects.name,
          serviceCategory: projects.serviceCategory,
          status: projects.status,
          progressPct: projects.progressPct,
          startDate: projects.startDate,
          expectedCompletionDate: projects.expectedCompletionDate,
          createdAt: projects.createdAt,
        })
        .from(projects)
        .where(
          allowedIds.length > 0
            ? or(eq(projects.managerId, profile.id), inArray(projects.id, allowedIds))
            : eq(projects.managerId, profile.id)
        )
        .orderBy(desc(projects.updatedAt));
    }
    res.json({ projects: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/projects', err);
  }
});

adminRouter.post('/projects', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const name = cleanText(body.name, 200);
    if (!clientId || name.length < 3) {
      res.status(400).json({ error: 'Client and project name are required.' });
      return;
    }
    const [created] = await db
      .insert(projects)
      .values({
        projectRef: makeRef('PRJ'),
        clientId,
        managerId: parsePositiveInt(body.managerId),
        name,
        serviceCategory: cleanText(body.serviceCategory, 140),
        description: cleanText(body.description, 2500),
        objectives: cleanText(body.objectives, 1500),
        deliverables: cleanText(body.deliverables, 2000),
        startDate: cleanText(body.startDate, 40),
        expectedCompletionDate: cleanText(body.expectedCompletionDate, 40),
        progressPct: 0,
        status: 'planning',
      })
      .returning();

    if (created) {
      await notifyUser({
        recipientId: clientId,
        type: 'project_started',
        title: `New project: ${created.projectRef}`,
        body: `${created.name} has been created in your client portal.`,
        linkPath: '/portal/projects',
      });
    }

    res.status(201).json({ project: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/projects', err);
  }
});

adminRouter.patch('/projects/:id', requireRole('admin', 'staff'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const allowed = await canStaffAccessProject(req.profile!, id);
    if (!allowed) {
      res.status(403).json({ error: 'You are not assigned to this project.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const allowedStatuses = [
      'awaiting_start',
      'planning',
      'in_progress',
      'awaiting_feedback',
      'revision_required',
      'on_hold',
      'final_review',
      'completed',
      'cancelled',
    ];
    const progressRaw = body.progressPct !== undefined ? Number(body.progressPct) : undefined;
    const progressPct =
      progressRaw !== undefined && Number.isFinite(progressRaw)
        ? Math.min(100, Math.max(0, Math.round(progressRaw)))
        : undefined;
    const status = allowedStatuses.includes(String(body.status)) ? String(body.status) : undefined;

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (progressPct !== undefined) updates.progressPct = progressPct;
    if (status) updates.status = status;
    if (body.completionNotes !== undefined) updates.completionNotes = cleanText(body.completionNotes, 1500);
    if (req.profile!.role === 'admin' && body.managerId !== undefined) {
      updates.managerId = parsePositiveInt(body.managerId);
    }

    const [updated] = await db.update(projects).set(updates).where(eq(projects.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    await notifyUser({
      recipientId: updated.clientId,
      type: status === 'completed' ? 'project_completed' : 'project_updated',
      title: `Project update: ${updated.projectRef}`,
      body: `${updated.name} is ${updated.status.replace(/_/g, ' ')} (${updated.progressPct}%).`,
      linkPath: '/portal/projects',
    });

    if (status === 'completed') {
      await triggerProjectCompletedAutomation({ projectId: updated.id, actorId: req.profile!.id });
    }

    await recordAuditLog({
      actor: req.profile,
      action: 'project.updated',
      entityType: 'project',
      entityId: id,
      details: { status: updated.status, progressPct: updated.progressPct },
      ipAddress: req.ip,
    });

    res.json({ project: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/admin/projects/:id', err);
  }
});

adminRouter.post('/projects/:id/milestones', requireRole('admin', 'staff'), async (req: AuthRequest, res: Response) => {
  try {
    const projectId = parsePositiveInt(req.params.id);
    if (!projectId || !(await canStaffAccessProject(req.profile!, projectId))) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180);
    if (title.length < 2) {
      res.status(400).json({ error: 'Milestone title is required.' });
      return;
    }
    const [created] = await db
      .insert(projectMilestones)
      .values({
        projectId,
        title,
        description: cleanText(body.description, 1000),
        dueDate: cleanText(body.dueDate, 40),
        status: ['pending', 'in_progress', 'completed'].includes(String(body.status))
          ? String(body.status)
          : 'pending',
        sortOrder: parsePositiveInt(body.sortOrder) ?? 0,
      })
      .returning();
    res.status(201).json({ milestone: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/projects/:id/milestones', err);
  }
});

adminRouter.post('/projects/:id/tasks', requireRole('admin', 'staff'), async (req: AuthRequest, res: Response) => {
  try {
    const projectId = parsePositiveInt(req.params.id);
    if (!projectId || !(await canStaffAccessProject(req.profile!, projectId))) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180);
    if (title.length < 2) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const [created] = await db
      .insert(projectTasks)
      .values({
        projectId,
        title,
        description: cleanText(body.description, 1000),
        dueDate: cleanText(body.dueDate, 40),
        status: ['todo', 'in_progress', 'review', 'done'].includes(String(body.status))
          ? String(body.status)
          : 'todo',
        assignedTo: parsePositiveInt(body.assignedTo),
      })
      .returning();
    res.status(201).json({ task: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/projects/:id/tasks', err);
  }
});

// --- Revisions (Admin & Assigned Staff) ---
adminRouter.get('/revisions', requireRole('admin', 'staff'), async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: revisionRequests.id,
        projectId: revisionRequests.projectId,
        projectRef: projects.projectRef,
        projectName: projects.name,
        deliverableRef: revisionRequests.deliverableRef,
        description: revisionRequests.description,
        isChangeRequest: revisionRequests.isChangeRequest,
        status: revisionRequests.status,
        adminResponse: revisionRequests.adminResponse,
        createdAt: revisionRequests.createdAt,
      })
      .from(revisionRequests)
      .innerJoin(projects, eq(revisionRequests.projectId, projects.id))
      .orderBy(desc(revisionRequests.createdAt));

    if (req.profile!.role === 'staff') {
      const filtered = [];
      for (const row of rows) {
        if (await canStaffAccessProject(req.profile!, row.projectId)) {
          filtered.push(row);
        }
      }
      res.json({ revisions: filtered });
      return;
    }
    res.json({ revisions: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/revisions', err);
  }
});

adminRouter.patch('/revisions/:id', requireRole('admin', 'staff'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid revision ID.' });
      return;
    }
    const [existing] = await db.select().from(revisionRequests).where(eq(revisionRequests.id, id));
    if (!existing) {
      res.status(404).json({ error: 'Revision not found.' });
      return;
    }
    if (!(await canStaffAccessProject(req.profile!, existing.projectId))) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const allowed = ['submitted', 'under_review', 'accepted', 'in_progress', 'completed', 'rejected', 'clarification_required'];
    const status = allowed.includes(String(body.status)) ? String(body.status) : existing.status;

    const [updated] = await db
      .update(revisionRequests)
      .set({
        status,
        adminResponse: cleanText(body.adminResponse, 1200),
        updatedAt: new Date(),
      })
      .where(eq(revisionRequests.id, id))
      .returning();

    await notifyUser({
      recipientId: existing.clientId,
      type: 'revision_updated',
      title: `Revision update: ${existing.deliverableRef}`,
      body: `Status changed to ${status.replace(/_/g, ' ')}.`,
      linkPath: '/portal/projects',
    });

    res.json({ revision: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/admin/revisions/:id', err);
  }
});

// --- Invoices & Payment Reconciliation (Admin or Finance Officer with explicit permission) ---
adminRouter.get('/invoices', requirePermission('finance.view', 'invoices.manage'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        clientId: invoices.clientId,
        clientEmail: profiles.email,
        clientName: profiles.fullName,
        serviceDescription: invoices.serviceDescription,
        subtotal: invoices.subtotal,
        taxAmount: invoices.taxAmount,
        totalAmount: invoices.totalAmount,
        paidAmount: invoices.paidAmount,
        currency: invoices.currency,
        dueDate: invoices.dueDate,
        status: invoices.status,
        createdAt: invoices.createdAt,
      })
      .from(invoices)
      .innerJoin(profiles, eq(invoices.clientId, profiles.id))
      .orderBy(desc(invoices.createdAt));
    res.json({ invoices: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/invoices', err);
  }
});

adminRouter.post('/invoices', requirePermission('invoices.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const serviceDescription = cleanText(body.serviceDescription, 400);
    if (!clientId || serviceDescription.length < 3) {
      res.status(400).json({ error: 'Client and description are required.' });
      return;
    }

    const subtotal = Number.parseFloat(String(body.subtotal ?? 0)) || 0;
    const taxAmount = Number.parseFloat(String(body.taxAmount ?? 0)) || 0;
    const total = Math.max(0, subtotal + taxAmount);

    const [created] = await db
      .insert(invoices)
      .values({
        invoiceNumber: makeRef('INV'),
        clientId,
        contractId: parsePositiveInt(body.contractId),
        projectId: parsePositiveInt(body.projectId),
        serviceDescription,
        subtotal: toMoneyString(subtotal),
        taxAmount: toMoneyString(taxAmount),
        totalAmount: toMoneyString(total),
        paidAmount: '0.00',
        currency: cleanText(body.currency, 8) || 'USD',
        dueDate: cleanText(body.dueDate, 40),
        paymentTerms: cleanText(body.paymentTerms, 300) || 'Due within 14 days',
        paymentInstructions:
          cleanText(body.paymentInstructions, 600) ||
          'Bank transfer or verified M-Pesa paybill. Submit confirmation reference in your portal for reconciliation.',
        status: 'issued',
        createdBy: req.profile!.id,
      })
      .returning();

    if (created) {
      await db.insert(invoiceItems).values({
        invoiceId: created.id,
        description: serviceDescription,
        quantity: '1.00',
        unitPrice: toMoneyString(subtotal),
        lineTotal: toMoneyString(subtotal),
      });
      await notifyUser({
        recipientId: clientId,
        type: 'invoice_issued',
        title: `Invoice issued: ${created.invoiceNumber}`,
        body: `${created.currency} ${created.totalAmount} — due ${created.dueDate || 'per terms'}.`,
        linkPath: '/portal/invoices',
      });
    }

    await recordAuditLog({
      actor: req.profile,
      action: 'invoice.issued',
      entityType: 'invoice',
      entityId: created?.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ invoice: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/invoices', err);
  }
});

adminRouter.get('/payments', requirePermission('finance.view', 'payments.reconcile'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: payments.id,
        invoiceId: payments.invoiceId,
        invoiceNumber: invoices.invoiceNumber,
        clientId: payments.clientId,
        clientEmail: profiles.email,
        amount: payments.amount,
        currency: payments.currency,
        method: payments.method,
        externalReference: payments.externalReference,
        clientNotes: payments.clientNotes,
        status: payments.status,
        verifiedAt: payments.verifiedAt,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .innerJoin(invoices, eq(payments.invoiceId, invoices.id))
      .innerJoin(profiles, eq(payments.clientId, profiles.id))
      .orderBy(desc(payments.createdAt));
    res.json({ payments: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/payments', err);
  }
});

adminRouter.post('/payments/:id/reconcile', requirePermission('payments.reconcile'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const decision = String((req.body as Record<string, unknown>).decision);
    if (!id || !['verify', 'reject'].includes(decision)) {
      res.status(400).json({ error: 'Invalid payment reconciliation request.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [pay] = await tx.select().from(payments).where(eq(payments.id, id));
      if (!pay || pay.status !== 'pending_verification') {
        return null;
      }

      const [updatedPay] = await tx
        .update(payments)
        .set({
          status: decision === 'verify' ? 'verified' : 'rejected',
          verifiedBy: req.profile!.id,
          verifiedAt: new Date(),
        })
        .where(eq(payments.id, id))
        .returning();

      const [{ sumVerified }] = await tx
        .select({
          sumVerified: sql<string>`COALESCE(SUM(${payments.amount}), 0)::text`,
        })
        .from(payments)
        .where(and(eq(payments.invoiceId, pay.invoiceId), eq(payments.status, 'verified')));

      const [inv] = await tx.select().from(invoices).where(eq(invoices.id, pay.invoiceId));
      if (inv) {
        const paidNum = Number.parseFloat(sumVerified || '0');
        const totalNum = Number.parseFloat(inv.totalAmount);
        const nextStatus =
          paidNum >= totalNum && totalNum > 0
            ? 'paid'
            : paidNum > 0
            ? 'partially_paid'
            : inv.status;
        await tx
          .update(invoices)
          .set({
            paidAmount: toMoneyString(paidNum),
            status: nextStatus,
            updatedAt: new Date(),
          })
          .where(eq(invoices.id, inv.id));
      }

      return { payment: updatedPay, clientId: pay.clientId, invoiceNumber: inv?.invoiceNumber };
    });

    if (!result) {
      res.status(404).json({ error: 'Pending payment not found.' });
      return;
    }

    await notifyUser({
      recipientId: result.clientId,
      type: decision === 'verify' ? 'payment_verified' : 'payment_rejected',
      title: `Payment ${decision === 'verify' ? 'verified' : 'rejected'} (${result.invoiceNumber})`,
      body:
        decision === 'verify'
          ? 'Your invoice balance has been updated accordingly.'
          : 'Please review the transaction reference or contact billing support.',
      linkPath: '/portal/invoices',
    });

    await recordAuditLog({
      actor: req.profile,
      action: `payment.${decision === 'verify' ? 'verified' : 'rejected'}`,
      entityType: 'payment',
      entityId: id,
      ipAddress: req.ip,
    });

    res.json(result);
  } catch (err) {
    handleRouteError(res, 'POST /api/admin/payments/:id/reconcile', err);
  }
});

// --- Packages, Subscriptions, Audit Logs, Platform Settings (Admin only) ---
adminRouter.get('/subscriptions', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: subscriptions.id,
        clientEmail: profiles.email,
        packageName: servicePackages.name,
        status: subscriptions.status,
        billingCycle: subscriptions.billingCycle,
        agreedPrice: subscriptions.agreedPrice,
        currency: subscriptions.currency,
        notes: subscriptions.notes,
        createdAt: subscriptions.createdAt,
      })
      .from(subscriptions)
      .innerJoin(profiles, eq(subscriptions.clientId, profiles.id))
      .innerJoin(servicePackages, eq(subscriptions.servicePackageId, servicePackages.id))
      .orderBy(desc(subscriptions.createdAt));
    res.json({ subscriptions: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/subscriptions', err);
  }
});

adminRouter.patch('/subscriptions/:id', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    const status = String((req.body as Record<string, unknown>).status);
    if (!['requested', 'active', 'paused', 'cancelled'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const [updated] = await db
      .update(subscriptions)
      .set({
        status,
        nextRenewalDate: cleanText((req.body as Record<string, unknown>).nextRenewalDate, 40),
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, id))
      .returning();
    res.json({ subscription: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/admin/subscriptions/:id', err);
  }
});

adminRouter.get('/audit-logs', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
    res.json({ logs: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/audit-logs', err);
  }
});

adminRouter.get('/settings', requireRole('admin'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(platformSettings).orderBy(platformSettings.key);
    res.json({ settings: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/admin/settings', err);
  }
});

adminRouter.put('/settings/:key', requireRole('admin'), async (req: AuthRequest, res: Response) => {
  try {
    const key = cleanText(req.params.key, 80).replace(/[^a-z0-9_.-]/gi, '');
    if (!key) {
      res.status(400).json({ error: 'Invalid setting key.' });
      return;
    }
    const value =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const [saved] = await db
      .insert(platformSettings)
      .values({ key, value, updatedBy: req.profile!.id, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: { value, updatedBy: req.profile!.id, updatedAt: new Date() },
      })
      .returning();
    await recordAuditLog({
      actor: req.profile,
      action: 'settings.updated',
      entityType: 'platform_settings',
      entityId: key,
      ipAddress: req.ip,
    });
    res.json({ setting: saved });
  } catch (err) {
    handleRouteError(res, 'PUT /api/admin/settings/:key', err);
  }
});
