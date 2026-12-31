import crypto from 'crypto';
import { and, count, desc, eq, inArray, ne, or, sql } from 'drizzle-orm';
import { Router, type Response } from 'express';
import { db } from '../../db/index.ts';
import {
  adCampaigns,
  announcements,
  applicationAssistRecords,
  auditLogs,
  automationLogs,
  automationRules,
  contracts,
  creativeDeliverables,
  crmLeads,
  departments,
  documentOrders,
  expenses,
  internalChannels,
  internalMessages,
  invoices,
  knowledgeDocuments,
  payments,
  profiles,
  projectMembers,
  projects,
  projectTasks,
  quotations,
  salesOpportunities,
  serviceRequests,
  socialAccounts,
  socialPosts,
  staffAssignments,
  staffInvitations,
  subscriptions,
  supportTicketMessages,
  supportTickets,
  taskComments,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import {
  ensureDefaultDepartmentsAndRules,
  runScheduledAutomationChecks,
  triggerContractActivatedAutomation,
  triggerProjectCompletedAutomation,
} from '../automation.ts';
import {
  canStaffAccessProject,
  cleanText,
  handleRouteError,
  makeRef,
  notifyUser,
  parsePositiveInt,
  recordAuditLog,
  safeUrl,
  toMoneyString,
} from '../helpers.ts';
import {
  ALL_STAFF_ROLES,
  getEffectivePermissions,
  hasPermission,
  requirePermission,
  requireStaffOrAdmin,
  resolveStaffRole,
  ROLE_LABELS,
  ROLE_PERMISSION_MATRIX,
  type StaffRole,
} from '../rbac.ts';

export const opsRouter = Router();
opsRouter.use(requireAuth);

export const PROJECT_STAGES = [
  'new_contract',
  'internal_review',
  'planning',
  'resource_assignment',
  'production',
  'internal_qa',
  'client_preview',
  'client_feedback',
  'revisions',
  'final_approval',
  'delivery',
  'completion',
  'maintenance',
] as const;

export const TASK_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'waiting',
  'under_review',
  'revision_required',
  'completed',
  'cancelled',
] as const;

const STAGE_TO_CLIENT_STATUS: Record<string, string> = {
  new_contract: 'awaiting_start',
  internal_review: 'planning',
  planning: 'planning',
  resource_assignment: 'planning',
  production: 'in_progress',
  internal_qa: 'in_progress',
  client_preview: 'awaiting_feedback',
  client_feedback: 'awaiting_feedback',
  revisions: 'revision_required',
  final_approval: 'final_review',
  delivery: 'final_review',
  completion: 'completed',
  maintenance: 'completed',
};

function csvCell(value: unknown): string {
  let str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
}

function hashInviteToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

async function getAccessibleProjectIds(profile: AuthRequest['profile']): Promise<number[] | 'all'> {
  if (!profile) return [];
  if (hasPermission(profile, 'projects.view_all')) return 'all';

  const [managed, assigned, member] = await Promise.all([
    db.select({ id: projects.id }).from(projects).where(eq(projects.managerId, profile.id)),
    db
      .select({ projectId: staffAssignments.projectId })
      .from(staffAssignments)
      .where(eq(staffAssignments.staffId, profile.id)),
    db
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .where(eq(projectMembers.profileId, profile.id)),
  ]);

  return Array.from(
    new Set([
      ...managed.map((r) => r.id),
      ...assigned.map((r) => r.projectId).filter((id): id is number => id !== null),
      ...member.map((r) => r.projectId),
    ])
  );
}

// --- Current user's effective Phase 3 permissions ---
opsRouter.get('/me-permissions', requireStaffOrAdmin, async (req: AuthRequest, res: Response) => {
  const profile = req.profile!;
  res.json({
    staffRole: resolveStaffRole(profile),
    roleLabel: ROLE_LABELS[resolveStaffRole(profile)],
    permissions: getEffectivePermissions(profile),
    allRoles: ALL_STAFF_ROLES.map((r) => ({
      role: r,
      label: ROLE_LABELS[r],
      permissions: ROLE_PERMISSION_MATRIX[r],
    })),
  });
});

// --- Bootstrap Phase 3 Departments, Automation Rules & Default Internal Channels ---
opsRouter.post(
  '/bootstrap',
  requirePermission('settings.manage', 'departments.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await ensureDefaultDepartmentsAndRules();
      await recordAuditLog({
        actor: req.profile,
        action: 'ops.bootstrapped',
        entityType: 'system',
        details: result,
        ipAddress: req.ip,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/bootstrap', err);
    }
  }
);

// --- 1. BUSINESSHUB MASTER CONTROL CENTER ---
opsRouter.get(
  '/control-center',
  requirePermission('control_center.view'),
  async (req: AuthRequest, res: Response) => {
    try {
      const profile = req.profile!;
      const canViewFinance = hasPermission(profile, 'finance.view');
      const daysParam = Math.min(365, Math.max(7, parsePositiveInt(req.query.days) ?? 90));
      const now = new Date();
      const todayStr = now.toISOString().slice(0, 10);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const sevenDaysAhead = new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10);
      const thirtyDaysAhead = new Date(now.getTime() + 30 * 86400000).toISOString().slice(0, 10);
      const sinceDate = new Date(now.getTime() - daysParam * 86400000);

      const [
        allClients,
        allContracts,
        allProjects,
        allTasks,
        allDepartments,
        allStaff,
        [pendingRequestsRow],
        [pendingQuotesRow],
        [openTicketsRow],
        recentActivity,
        allInvoices,
        allPayments,
        allExpenses,
        allSubscriptions,
      ] = await Promise.all([
        db
          .select({ id: profiles.id, createdAt: profiles.createdAt })
          .from(profiles)
          .where(eq(profiles.role, 'client')),
        db.select().from(contracts),
        db.select().from(projects),
        db.select().from(projectTasks),
        db.select().from(departments).orderBy(departments.sortOrder),
        db
          .select({
            id: profiles.id,
            fullName: profiles.fullName,
            email: profiles.email,
            staffRole: profiles.staffRole,
            departmentId: profiles.departmentId,
            isActive: profiles.isActive,
          })
          .from(profiles)
          .where(or(eq(profiles.role, 'staff'), eq(profiles.role, 'admin'))),
        db
          .select({ value: count() })
          .from(serviceRequests)
          .where(sql`${serviceRequests.status} IN ('submitted', 'under_review', 'more_info_required')`),
        db.select({ value: count() }).from(quotations).where(eq(quotations.status, 'sent')),
        db
          .select({ value: count() })
          .from(supportTickets)
          .where(sql`${supportTickets.status} NOT IN ('resolved', 'closed')`),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(15),
        canViewFinance ? db.select().from(invoices) : Promise.resolve([]),
        canViewFinance
          ? db.select().from(payments).where(eq(payments.status, 'verified'))
          : Promise.resolve([]),
        canViewFinance ? db.select().from(expenses) : Promise.resolve([]),
        canViewFinance
          ? db.select().from(subscriptions).where(eq(subscriptions.status, 'active'))
          : Promise.resolve([]),
      ]);

      const newClientsThisMonth = allClients.filter((c) => new Date(c.createdAt) >= monthStart).length;
      const activeContracts = allContracts.filter((c) => c.status === 'active');
      const pendingRenewals = activeContracts.filter((c) => {
        const dt = c.renewalDate || c.endDate;
        return dt && dt >= todayStr && dt <= thirtyDaysAhead;
      });
      const activeProjects = allProjects.filter(
        (p) => !['completed', 'cancelled'].includes(p.status)
      );
      const approachingDeadlines = activeProjects.filter(
        (p) =>
          p.expectedCompletionDate &&
          p.expectedCompletionDate >= todayStr &&
          p.expectedCompletionDate <= sevenDaysAhead
      );
      const overdueProjects = activeProjects.filter(
        (p) => p.expectedCompletionDate && p.expectedCompletionDate < todayStr
      );

      // Client retention: clients with >1 project or active contract / total clients
      const clientProjectCounts = new Map<number, number>();
      for (const p of allProjects) {
        clientProjectCounts.set(p.clientId, (clientProjectCounts.get(p.clientId) ?? 0) + 1);
      }
      const activeContractClients = new Set(activeContracts.map((c) => c.clientId));
      const retainedClients = allClients.filter(
        (c) => (clientProjectCounts.get(c.id) ?? 0) >= 2 || activeContractClients.has(c.id)
      ).length;
      const retentionRatePct =
        allClients.length > 0 ? Math.round((retainedClients / allClients.length) * 100) : 0;

      // Financials (Strictly separating company revenue vs client ad spend / pass-through)
      let revenueReceived = 0;
      let outstandingInvoices = 0;
      let monthlyRecurringRevenue = 0;
      let operatingExpensesTotal = 0;
      let adSpendPassThrough = 0;

      const invoiceById = new Map(allInvoices.map((i) => [i.id, i]));
      if (canViewFinance) {
        for (const p of allPayments) {
          const inv = invoiceById.get(p.invoiceId);
          if (inv && ['ad_spend_funds', 'third_party_pass_through'].includes(inv.revenueCategory)) {
            adSpendPassThrough += Number.parseFloat(p.amount) || 0;
          } else {
            revenueReceived += Number.parseFloat(p.amount) || 0;
          }
        }
        for (const inv of allInvoices) {
          if (['issued', 'awaiting_payment', 'partially_paid', 'overdue'].includes(inv.status)) {
            outstandingInvoices += Math.max(
              0,
              (Number.parseFloat(inv.totalAmount) || 0) - (Number.parseFloat(inv.paidAmount) || 0)
            );
          }
        }
        for (const sub of allSubscriptions) {
          const price = Number.parseFloat(sub.agreedPrice ?? '0') || 0;
          monthlyRecurringRevenue += sub.billingCycle === 'annual' ? price / 12 : price;
        }
        for (const exp of allExpenses) {
          if (exp.status === 'rejected') continue;
          if (exp.isClientPassThrough || exp.category === 'ad_spend_pass_through') {
            adSpendPassThrough += Number.parseFloat(exp.amount) || 0;
          } else {
            operatingExpensesTotal += Number.parseFloat(exp.amount) || 0;
          }
        }
      }

      const totalProjectValue = allProjects.reduce(
        (acc, p) => acc + (Number.parseFloat(p.projectBudget) || 0),
        0
      );
      const estimatedProfit = revenueReceived - operatingExpensesTotal;

      // Monthly Revenue vs Expenses series (real data grouped by YYYY-MM over last 6 months)
      const months: string[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      }
      const monthlyFinancials = months.map((ym) => {
        const rev = canViewFinance
          ? allPayments
              .filter((p) => {
                const dt = (p.verifiedAt ?? p.createdAt).toISOString().slice(0, 7);
                const inv = invoiceById.get(p.invoiceId);
                return (
                  dt === ym &&
                  !(inv && ['ad_spend_funds', 'third_party_pass_through'].includes(inv.revenueCategory))
                );
              })
              .reduce((acc, p) => acc + (Number.parseFloat(p.amount) || 0), 0)
          : 0;
        const exp = canViewFinance
          ? allExpenses
              .filter(
                (e) =>
                  e.expenseDate.slice(0, 7) === ym &&
                  e.status !== 'rejected' &&
                  !e.isClientPassThrough &&
                  e.category !== 'ad_spend_pass_through'
              )
              .reduce((acc, e) => acc + (Number.parseFloat(e.amount) || 0), 0)
          : 0;
        const newClients = allClients.filter(
          (c) => new Date(c.createdAt).toISOString().slice(0, 7) === ym
        ).length;
        return {
          month: ym,
          revenue: Number(rev.toFixed(2)),
          expenses: Number(exp.toFixed(2)),
          profit: Number((rev - exp).toFixed(2)),
          newClients,
        };
      });

      // Project status breakdown
      const statusCounts = new Map<string, number>();
      for (const p of allProjects) {
        statusCounts.set(p.status, (statusCounts.get(p.status) ?? 0) + 1);
      }
      const projectsByStatus = Array.from(statusCounts.entries()).map(([status, value]) => ({
        status,
        label: status.replace(/_/g, ' '),
        count: value,
      }));

      // Service division / department performance
      const deptPerformance = allDepartments.map((d) => {
        const deptProjects = allProjects.filter((p) => p.departmentId === d.id);
        const deptRevenue = canViewFinance
          ? allInvoices
              .filter(
                (i) =>
                  i.departmentId === d.id &&
                  !['ad_spend_funds', 'third_party_pass_through'].includes(i.revenueCategory)
              )
              .reduce((acc, i) => acc + (Number.parseFloat(i.paidAmount) || 0), 0)
          : 0;
        return {
          id: d.id,
          code: d.code,
          name: d.name,
          projectCount: deptProjects.length,
          activeProjects: deptProjects.filter((p) => !['completed', 'cancelled'].includes(p.status))
            .length,
          revenue: Number(deptRevenue.toFixed(2)),
        };
      });

      // Staff workload (contextual — open tasks + completed + assigned projects)
      const staffWorkload = allStaff.map((s) => {
        const myTasks = allTasks.filter((t) => t.assignedTo === s.id);
        const openTasks = myTasks.filter(
          (t) => !['completed', 'done', 'cancelled'].includes(t.status)
        ).length;
        const completedTasks = myTasks.filter((t) =>
          ['completed', 'done'].includes(t.status)
        ).length;
        const overdueTasks = myTasks.filter(
          (t) =>
            !['completed', 'done', 'cancelled'].includes(t.status) &&
            t.dueDate &&
            t.dueDate < todayStr
        ).length;
        const assignedProjectCount = allProjects.filter((p) => p.managerId === s.id).length;
        return {
          id: s.id,
          name: s.fullName || s.email,
          staffRole: s.staffRole,
          openTasks,
          completedTasks,
          overdueTasks,
          assignedProjects: assignedProjectCount,
        };
      });

      const filteredActivity = recentActivity.filter((a) => new Date(a.createdAt) >= sinceDate);

      res.json({
        dateWindowDays: daysParam,
        canViewFinance,
        kpis: {
          totalClients: allClients.length,
          newClientsThisMonth,
          activeContracts: activeContracts.length,
          pendingRenewals: pendingRenewals.length,
          activeProjects: activeProjects.length,
          approachingDeadlines: approachingDeadlines.length,
          overdueProjects: overdueProjects.length,
          pendingRequests: Number(pendingRequestsRow?.value ?? 0),
          pendingQuotations: Number(pendingQuotesRow?.value ?? 0),
          openSupportTickets: Number(openTicketsRow?.value ?? 0),
          retentionRatePct,
          totalProjectValue: Number(totalProjectValue.toFixed(2)),
          revenueReceived: canViewFinance ? Number(revenueReceived.toFixed(2)) : null,
          outstandingInvoices: canViewFinance ? Number(outstandingInvoices.toFixed(2)) : null,
          monthlyRecurringRevenue: canViewFinance
            ? Number(monthlyRecurringRevenue.toFixed(2))
            : null,
          operatingExpenses: canViewFinance ? Number(operatingExpensesTotal.toFixed(2)) : null,
          estimatedProfit: canViewFinance ? Number(estimatedProfit.toFixed(2)) : null,
          adSpendPassThrough: canViewFinance ? Number(adSpendPassThrough.toFixed(2)) : null,
        },
        charts: {
          monthlyFinancials,
          projectsByStatus,
          departmentPerformance: deptPerformance.filter((d) => d.projectCount > 0 || d.revenue > 0).length
            ? deptPerformance.filter((d) => d.projectCount > 0 || d.revenue > 0)
            : deptPerformance.slice(0, 8),
          staffWorkload: staffWorkload.slice(0, 12),
        },
        recentActivity: filteredActivity,
      });
    } catch (err) {
      handleRouteError(res, 'GET /api/ops/control-center', err);
    }
  }
);

// --- 2. DEPARTMENTS ---
opsRouter.get(
  '/departments',
  requirePermission('departments.view'),
  async (req: AuthRequest, res: Response) => {
    try {
      const canViewFinance = hasPermission(req.profile, 'finance.view');
      const [depts, staffRows, projectRows, invRows] = await Promise.all([
        db.select().from(departments).orderBy(departments.sortOrder, departments.code),
        db
          .select({ id: profiles.id, fullName: profiles.fullName, email: profiles.email, departmentId: profiles.departmentId })
          .from(profiles)
          .where(or(eq(profiles.role, 'staff'), eq(profiles.role, 'admin'))),
        db.select({ id: projects.id, departmentId: projects.departmentId, status: projects.status }).from(projects),
        canViewFinance
          ? db
              .select({
                departmentId: invoices.departmentId,
                paidAmount: invoices.paidAmount,
                revenueCategory: invoices.revenueCategory,
              })
              .from(invoices)
          : Promise.resolve([]),
      ]);

      const headMap = new Map(staffRows.map((s) => [s.id, s]));
      const enriched = depts.map((d) => {
        const dStaff = staffRows.filter((s) => s.departmentId === d.id);
        const dProjects = projectRows.filter((p) => p.departmentId === d.id);
        const activeCount = dProjects.filter(
          (p) => !['completed', 'cancelled'].includes(p.status)
        ).length;
        const revenue = canViewFinance
          ? invRows
              .filter(
                (i) =>
                  i.departmentId === d.id &&
                  !['ad_spend_funds', 'third_party_pass_through'].includes(i.revenueCategory)
              )
              .reduce((sum, i) => sum + (Number.parseFloat(i.paidAmount) || 0), 0)
          : null;
        return {
          ...d,
          headName: d.headProfileId ? headMap.get(d.headProfileId)?.fullName || headMap.get(d.headProfileId)?.email || '' : '',
          staffCount: dStaff.length,
          projectCount: dProjects.length,
          activeProjectCount: activeCount,
          revenuePaid: revenue !== null ? Number(revenue.toFixed(2)) : null,
        };
      });

      res.json({ departments: enriched });
    } catch (err) {
      handleRouteError(res, 'GET /api/ops/departments', err);
    }
  }
);

opsRouter.post(
  '/departments',
  requirePermission('departments.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const code = cleanText(body.code, 10).toUpperCase();
      const name = cleanText(body.name, 140);
      if (!code || name.length < 2) {
        res.status(400).json({ error: 'Department code and name are required.' });
        return;
      }
      const slug = (cleanText(body.slug, 140) || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const [created] = await db
        .insert(departments)
        .values({
          code,
          slug,
          name,
          description: cleanText(body.description, 600),
          headProfileId: parsePositiveInt(body.headProfileId),
          monthlyTargetRevenue: toMoneyString(body.monthlyTargetRevenue),
          isActive: body.isActive !== false,
          sortOrder: parsePositiveInt(body.sortOrder) ?? 99,
        })
        .returning();

      await recordAuditLog({
        actor: req.profile,
        action: 'department.created',
        entityType: 'department',
        entityId: created?.id,
        details: { code, name },
        ipAddress: req.ip,
      });
      res.status(201).json({ department: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/departments', err);
    }
  }
);

opsRouter.patch(
  '/departments/:id',
  requirePermission('departments.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid department ID.' });
        return;
      }
      const body = req.body as Record<string, unknown>;
      const updates: Record<string, unknown> = { updatedAt: new Date() };
      if (body.name !== undefined) updates.name = cleanText(body.name, 140);
      if (body.description !== undefined) updates.description = cleanText(body.description, 600);
      if (body.headProfileId !== undefined) updates.headProfileId = parsePositiveInt(body.headProfileId);
      if (body.monthlyTargetRevenue !== undefined) {
        updates.monthlyTargetRevenue = toMoneyString(body.monthlyTargetRevenue);
      }
      if (typeof body.isActive === 'boolean') updates.isActive = body.isActive;

      const [updated] = await db
        .update(departments)
        .set(updates)
        .where(eq(departments.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Department not found.' });
        return;
      }
      await recordAuditLog({
        actor: req.profile,
        action: 'department.updated',
        entityType: 'department',
        entityId: id,
        details: updates,
        ipAddress: req.ip,
      });
      res.json({ department: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/ops/departments/:id', err);
    }
  }
);

// --- 3. TEAM DIRECTORY, INVITATIONS & CONTEXTUAL PERFORMANCE ---
opsRouter.get('/team', requirePermission('team.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const [members, allDepts, allTasks, allProjects, invitations] = await Promise.all([
      db
        .select({
          id: profiles.id,
          email: profiles.email,
          fullName: profiles.fullName,
          phone: profiles.phone,
          avatarUrl: profiles.avatarUrl,
          role: profiles.role,
          staffRole: profiles.staffRole,
          staffIdCode: profiles.staffIdCode,
          jobTitle: profiles.jobTitle,
          departmentId: profiles.departmentId,
          skills: profiles.skills,
          employmentType: profiles.employmentType,
          isActive: profiles.isActive,
          createdAt: profiles.createdAt,
        })
        .from(profiles)
        .where(or(eq(profiles.role, 'staff'), eq(profiles.role, 'admin')))
        .orderBy(desc(profiles.createdAt)),
      db.select({ id: departments.id, code: departments.code, name: departments.name }).from(departments),
      db.select().from(projectTasks),
      db.select().from(projects),
      db
        .select({
          id: staffInvitations.id,
          email: staffInvitations.email,
          fullName: staffInvitations.fullName,
          staffRole: staffInvitations.staffRole,
          jobTitle: staffInvitations.jobTitle,
          departmentId: staffInvitations.departmentId,
          employmentType: staffInvitations.employmentType,
          status: staffInvitations.status,
          expiresAt: staffInvitations.expiresAt,
          createdAt: staffInvitations.createdAt,
        })
        .from(staffInvitations)
        .orderBy(desc(staffInvitations.createdAt))
        .limit(50),
    ]);

    const deptMap = new Map(allDepts.map((d) => [d.id, d]));

    const team = members.map((m) => {
      const assignedTasks = allTasks.filter((t) => t.assignedTo === m.id);
      const completedTasks = assignedTasks.filter((t) =>
        ['completed', 'done'].includes(t.status)
      ).length;
      const openTasks = assignedTasks.filter(
        (t) => !['completed', 'done', 'cancelled'].includes(t.status)
      ).length;
      const overdueTasks = assignedTasks.filter(
        (t) =>
          !['completed', 'done', 'cancelled'].includes(t.status) &&
          t.dueDate &&
          t.dueDate < todayStr
      ).length;
      const estHours = assignedTasks.reduce(
        (acc, t) => acc + (Number.parseFloat(t.estimatedHours) || 0),
        0
      );
      const actHours = assignedTasks.reduce(
        (acc, t) => acc + (Number.parseFloat(t.actualHours) || 0),
        0
      );
      const managedProjects = allProjects.filter((p) => p.managerId === m.id).length;

      return {
        ...m,
        departmentName: m.departmentId ? deptMap.get(m.departmentId)?.name || '' : '',
        departmentCode: m.departmentId ? deptMap.get(m.departmentId)?.code || '' : '',
        metrics: {
          openTasks,
          completedTasks,
          overdueTasks,
          managedProjects,
          estimatedHours: Number(estHours.toFixed(1)),
          actualHours: Number(actHours.toFixed(1)),
        },
      };
    });

    res.json({ team, invitations, roles: ALL_STAFF_ROLES.map((r) => ({ id: r, label: ROLE_LABELS[r] })) });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/team', err);
  }
});

opsRouter.patch(
  '/team/:id',
  requirePermission('team.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid staff ID.' });
        return;
      }
      const body = req.body as Record<string, unknown>;
      const updates: Record<string, unknown> = { updatedAt: new Date() };

      if (body.staffRole !== undefined) {
        const sr = String(body.staffRole) as StaffRole;
        if (!ALL_STAFF_ROLES.includes(sr)) {
          res.status(400).json({ error: 'Invalid staff role.' });
          return;
        }
        // Only owner can promote to owner or modify rbac
        if (sr === 'owner' && !hasPermission(req.profile, 'rbac.manage')) {
          res.status(403).json({ error: 'Only an Owner can assign the Owner role.' });
          return;
        }
        updates.staffRole = sr;
        updates.role = sr === 'owner' || sr === 'administrator' ? 'admin' : 'staff';
      }
      if (body.jobTitle !== undefined) updates.jobTitle = cleanText(body.jobTitle, 120);
      if (body.staffIdCode !== undefined) updates.staffIdCode = cleanText(body.staffIdCode, 40);
      if (body.departmentId !== undefined) updates.departmentId = parsePositiveInt(body.departmentId);
      if (body.employmentType !== undefined) {
        const et = String(body.employmentType);
        if (['full_time', 'part_time', 'contractor'].includes(et)) updates.employmentType = et;
      }
      if (Array.isArray(body.skills)) {
        updates.skills = body.skills.map((s) => cleanText(s, 60)).filter(Boolean).slice(0, 20);
      }
      if (typeof body.isActive === 'boolean') updates.isActive = body.isActive;

      const [updated] = await db
        .update(profiles)
        .set(updates)
        .where(eq(profiles.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Staff member not found.' });
        return;
      }

      await recordAuditLog({
        actor: req.profile,
        action: 'staff.updated',
        entityType: 'profile',
        entityId: id,
        details: updates,
        ipAddress: req.ip,
      });
      res.json({ member: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/ops/team/:id', err);
    }
  }
);

opsRouter.post(
  '/invitations',
  requirePermission('team.invite'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const email = cleanText(body.email, 160).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        res.status(400).json({ error: 'Valid email address is required.' });
        return;
      }
      const sr = String(body.staffRole ?? 'web_developer') as StaffRole;
      if (!ALL_STAFF_ROLES.includes(sr)) {
        res.status(400).json({ error: 'Invalid staff role.' });
        return;
      }
      if (sr === 'owner' && !hasPermission(req.profile, 'rbac.manage')) {
        res.status(403).json({ error: 'Only an Owner can invite another Owner.' });
        return;
      }

      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = hashInviteToken(rawToken);
      const expiresAt = new Date(Date.now() + 7 * 86400000);

      const [created] = await db
        .insert(staffInvitations)
        .values({
          tokenHash,
          email,
          fullName: cleanText(body.fullName, 140),
          staffRole: sr,
          jobTitle: cleanText(body.jobTitle, 120),
          departmentId: parsePositiveInt(body.departmentId),
          employmentType: ['full_time', 'part_time', 'contractor'].includes(String(body.employmentType))
            ? String(body.employmentType)
            : 'full_time',
          invitedBy: req.profile!.id,
          status: 'pending',
          expiresAt,
        })
        .returning();

      await recordAuditLog({
        actor: req.profile,
        action: 'staff.invited',
        entityType: 'staff_invitation',
        entityId: created?.id,
        details: { email, staffRole: sr },
        ipAddress: req.ip,
      });

      res.status(201).json({
        invitation: {
          id: created?.id,
          email,
          staffRole: sr,
          expiresAt,
          status: 'pending',
        },
        // Returned ONCE so authorized admin can share the link manually (SMTP optional)
        inviteToken: rawToken,
        invitePath: `/client-login?invite=${rawToken}`,
      });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/invitations', err);
    }
  }
);

opsRouter.post(
  '/invitations/:id/revoke',
  requirePermission('team.invite'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid invitation ID.' });
        return;
      }
      const [updated] = await db
        .update(staffInvitations)
        .set({ status: 'revoked' })
        .where(eq(staffInvitations.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Invitation not found.' });
        return;
      }
      await recordAuditLog({
        actor: req.profile,
        action: 'staff.invitation_revoked',
        entityType: 'staff_invitation',
        entityId: id,
        ipAddress: req.ip,
      });
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/invitations/:id/revoke', err);
    }
  }
);

// --- 4. INTERNAL PROJECT OPERATIONS (13 STAGES) ---
opsRouter.get(
  '/projects',
  requirePermission('projects.view_all', 'projects.view_assigned'),
  async (req: AuthRequest, res: Response) => {
    try {
      const scope = await getAccessibleProjectIds(req.profile);
      if (Array.isArray(scope) && scope.length === 0) {
        res.json({ projects: [], stages: PROJECT_STAGES });
        return;
      }

      const baseQuery = db
        .select({
          id: projects.id,
          projectRef: projects.projectRef,
          clientId: projects.clientId,
          clientName: profiles.fullName,
          clientEmail: profiles.email,
          managerId: projects.managerId,
          departmentId: projects.departmentId,
          contractId: projects.contractId,
          serviceCategory: projects.serviceCategory,
          name: projects.name,
          description: projects.description,
          deliverables: projects.deliverables,
          startDate: projects.startDate,
          expectedCompletionDate: projects.expectedCompletionDate,
          progressPct: projects.progressPct,
          status: projects.status,
          stage: projects.stage,
          priority: projects.priority,
          projectBudget: projects.projectBudget,
          estimatedCost: projects.estimatedCost,
          approvalRequired: projects.approvalRequired,
          clientFeedbackSummary: projects.clientFeedbackSummary,
          revisionAllowance: projects.revisionAllowance,
          internalStatus: projects.internalStatus,
          internalNotes: projects.internalNotes,
          workloadScore: projects.workloadScore,
          completionNotes: projects.completionNotes,
          completedAt: projects.completedAt,
          updatedAt: projects.updatedAt,
        })
        .from(projects)
        .innerJoin(profiles, eq(projects.clientId, profiles.id));

      const rows =
        scope === 'all'
          ? await baseQuery.orderBy(desc(projects.updatedAt))
          : await baseQuery.where(inArray(projects.id, scope)).orderBy(desc(projects.updatedAt));

      const hideMoney = !hasPermission(req.profile, 'finance.view') && !hasPermission(req.profile, 'projects.manage');
      const safeRows = hideMoney
        ? rows.map((r) => ({ ...r, projectBudget: null, estimatedCost: null }))
        : rows;

      res.json({ projects: safeRows, stages: PROJECT_STAGES });
    } catch (err) {
      handleRouteError(res, 'GET /api/ops/projects', err);
    }
  }
);

opsRouter.post(
  '/projects',
  requirePermission('projects.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const clientId = parsePositiveInt(body.clientId);
      const name = cleanText(body.name, 200);
      if (!clientId || name.length < 3) {
        res.status(400).json({ error: 'Client and project name are required.' });
        return;
      }
      const stage = PROJECT_STAGES.includes(String(body.stage) as (typeof PROJECT_STAGES)[number])
        ? String(body.stage)
        : 'new_contract';

      const [created] = await db
        .insert(projects)
        .values({
          projectRef: makeRef('PRJ'),
          clientId,
          managerId: parsePositiveInt(body.managerId) ?? req.profile!.id,
          departmentId: parsePositiveInt(body.departmentId),
          contractId: parsePositiveInt(body.contractId),
          serviceCategory: cleanText(body.serviceCategory, 140),
          name,
          description: cleanText(body.description, 2500),
          deliverables: cleanText(body.deliverables, 2000),
          startDate: cleanText(body.startDate, 40),
          expectedCompletionDate: cleanText(body.expectedCompletionDate, 40),
          stage,
          status: STAGE_TO_CLIENT_STATUS[stage] ?? 'planning',
          priority: ['low', 'medium', 'high', 'critical'].includes(String(body.priority))
            ? String(body.priority)
            : 'medium',
          projectBudget: toMoneyString(body.projectBudget),
          estimatedCost: toMoneyString(body.estimatedCost),
          approvalRequired: Boolean(body.approvalRequired),
          revisionAllowance: parsePositiveInt(body.revisionAllowance) ?? 2,
          internalStatus: 'on_track',
          internalNotes: cleanText(body.internalNotes, 2000),
          workloadScore: Math.min(10, Math.max(1, parsePositiveInt(body.workloadScore) ?? 3)),
        })
        .returning();

      if (created && Array.isArray(body.memberIds)) {
        for (const rawId of body.memberIds) {
          const mid = parsePositiveInt(rawId);
          if (mid) {
            await db
              .insert(projectMembers)
              .values({ projectId: created.id, profileId: mid, role: 'member' })
              .onConflictDoNothing();
          }
        }
      }

      await recordAuditLog({
        actor: req.profile,
        action: 'project.created_ops',
        entityType: 'project',
        entityId: created?.id,
        ipAddress: req.ip,
      });

      res.status(201).json({ project: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/projects', err);
    }
  }
);

opsRouter.patch(
  '/projects/:id',
  requirePermission('projects.manage', 'projects.stage_transition'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid project ID.' });
        return;
      }
      if (
        !hasPermission(req.profile, 'projects.view_all') &&
        !(await canStaffAccessProject(req.profile!, id))
      ) {
        res.status(403).json({ error: 'You are not assigned to this project.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const updates: Record<string, unknown> = { updatedAt: new Date() };
      let justCompleted = false;

      if (body.stage !== undefined) {
        const nextStage = String(body.stage);
        if (!PROJECT_STAGES.includes(nextStage as (typeof PROJECT_STAGES)[number])) {
          res.status(400).json({ error: 'Invalid project stage.' });
          return;
        }
        updates.stage = nextStage;
        updates.status = STAGE_TO_CLIENT_STATUS[nextStage] ?? 'in_progress';
        if (nextStage === 'completion') {
          updates.progressPct = 100;
          updates.completedAt = new Date();
          justCompleted = true;
        }
      }
      if (body.progressPct !== undefined) {
        const pct = Number(body.progressPct);
        if (Number.isFinite(pct)) updates.progressPct = Math.min(100, Math.max(0, Math.round(pct)));
      }
      if (body.priority !== undefined && ['low', 'medium', 'high', 'critical'].includes(String(body.priority))) {
        updates.priority = String(body.priority);
      }
      if (body.internalStatus !== undefined && ['on_track', 'at_risk', 'delayed', 'blocked'].includes(String(body.internalStatus))) {
        updates.internalStatus = String(body.internalStatus);
      }
      if (body.internalNotes !== undefined) updates.internalNotes = cleanText(body.internalNotes, 2500);
      if (body.clientFeedbackSummary !== undefined) {
        updates.clientFeedbackSummary = cleanText(body.clientFeedbackSummary, 1500);
      }
      if (body.expectedCompletionDate !== undefined) {
        updates.expectedCompletionDate = cleanText(body.expectedCompletionDate, 40);
      }
      if (hasPermission(req.profile, 'projects.manage')) {
        if (body.departmentId !== undefined) updates.departmentId = parsePositiveInt(body.departmentId);
        if (body.managerId !== undefined) updates.managerId = parsePositiveInt(body.managerId);
        if (body.projectBudget !== undefined) updates.projectBudget = toMoneyString(body.projectBudget);
        if (body.estimatedCost !== undefined) updates.estimatedCost = toMoneyString(body.estimatedCost);
        if (typeof body.approvalRequired === 'boolean') updates.approvalRequired = body.approvalRequired;
      }

      const [updated] = await db.update(projects).set(updates).where(eq(projects.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }

      if (justCompleted) {
        await triggerProjectCompletedAutomation({ projectId: id, actorId: req.profile!.id });
      }

      await recordAuditLog({
        actor: req.profile,
        action: 'project.stage_or_ops_updated',
        entityType: 'project',
        entityId: id,
        details: { stage: updated.stage, internalStatus: updated.internalStatus, progressPct: updated.progressPct },
        ipAddress: req.ip,
      });

      res.json({ project: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/ops/projects/:id', err);
    }
  }
);

// --- 5. TASK MANAGEMENT SYSTEM ---
opsRouter.get(
  '/tasks',
  requirePermission('tasks.view_all', 'tasks.view_assigned'),
  async (req: AuthRequest, res: Response) => {
    try {
      const profile = req.profile!;
      const canViewAll = hasPermission(profile, 'tasks.view_all');
      const base = db
        .select({
          id: projectTasks.id,
          projectId: projectTasks.projectId,
          projectRef: projects.projectRef,
          projectName: projects.name,
          departmentId: projectTasks.departmentId,
          assignedTo: projectTasks.assignedTo,
          title: projectTasks.title,
          description: projectTasks.description,
          priority: projectTasks.priority,
          status: projectTasks.status,
          startDate: projectTasks.startDate,
          dueDate: projectTasks.dueDate,
          estimatedHours: projectTasks.estimatedHours,
          actualHours: projectTasks.actualHours,
          dependencies: projectTasks.dependencies,
          checklist: projectTasks.checklist,
          completionNotes: projectTasks.completionNotes,
          createdAt: projectTasks.createdAt,
          updatedAt: projectTasks.updatedAt,
        })
        .from(projectTasks)
        .innerJoin(projects, eq(projectTasks.projectId, projects.id));

      const rows = canViewAll
        ? await base.orderBy(desc(projectTasks.updatedAt))
        : await base
            .where(eq(projectTasks.assignedTo, profile.id))
            .orderBy(desc(projectTasks.updatedAt));

      const staffList = await db
        .select({ id: profiles.id, fullName: profiles.fullName, email: profiles.email })
        .from(profiles)
        .where(or(eq(profiles.role, 'staff'), eq(profiles.role, 'admin')));
      const staffMap = new Map(staffList.map((s) => [s.id, s.fullName || s.email]));

      const normalized = rows.map((r) => ({
        ...r,
        status: r.status === 'done' ? 'completed' : r.status === 'review' ? 'under_review' : r.status,
        assigneeName: r.assignedTo ? staffMap.get(r.assignedTo) ?? '' : '',
      }));

      res.json({ tasks: normalized, statuses: TASK_STATUSES });
    } catch (err) {
      handleRouteError(res, 'GET /api/ops/tasks', err);
    }
  }
);

opsRouter.post(
  '/tasks',
  requirePermission('tasks.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const projectId = parsePositiveInt(body.projectId);
      const title = cleanText(body.title, 200);
      if (!projectId || title.length < 2) {
        res.status(400).json({ error: 'Project and task title are required.' });
        return;
      }
      if (
        !hasPermission(req.profile, 'tasks.view_all') &&
        !(await canStaffAccessProject(req.profile!, projectId))
      ) {
        res.status(403).json({ error: 'Forbidden for this project.' });
        return;
      }

      const assignedTo = parsePositiveInt(body.assignedTo);
      const status = TASK_STATUSES.includes(String(body.status) as (typeof TASK_STATUSES)[number])
        ? String(body.status)
        : 'todo';

      const [created] = await db
        .insert(projectTasks)
        .values({
          projectId,
          departmentId: parsePositiveInt(body.departmentId),
          assignedTo,
          title,
          description: cleanText(body.description, 2000),
          priority: ['low', 'medium', 'high', 'urgent'].includes(String(body.priority))
            ? String(body.priority)
            : 'medium',
          status,
          startDate: cleanText(body.startDate, 40),
          dueDate: cleanText(body.dueDate, 40),
          estimatedHours: toMoneyString(body.estimatedHours),
          actualHours: toMoneyString(body.actualHours),
          checklist: Array.isArray(body.checklist)
            ? body.checklist
                .map((c) => c as Record<string, unknown>)
                .filter((c) => cleanText(c.label, 200))
                .map((c, idx) => ({
                  id: cleanText(c.id, 40) || `chk-${idx + 1}`,
                  label: cleanText(c.label, 200),
                  done: Boolean(c.done),
                }))
            : [],
          updatedBy: req.profile!.id,
        })
        .returning();

      if (created && assignedTo && assignedTo !== req.profile!.id) {
        await notifyUser({
          recipientId: assignedTo,
          type: 'task_assigned',
          title: `New task assigned: ${created.title}`,
          body: created.dueDate ? `Due ${created.dueDate}.` : 'Open Tasks board for details.',
          linkPath: '/admin/tasks',
        });
      }

      res.status(201).json({ task: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/tasks', err);
    }
  }
);

opsRouter.patch(
  '/tasks/:id',
  requirePermission('tasks.manage', 'tasks.view_assigned'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }
      const [existing] = await db.select().from(projectTasks).where(eq(projectTasks.id, id));
      if (!existing) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      const isManager = hasPermission(req.profile, 'tasks.view_all');
      if (!isManager && existing.assignedTo !== req.profile!.id) {
        res.status(403).json({ error: 'You can only update your own assigned tasks.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const updates: Record<string, unknown> = { updatedAt: new Date(), updatedBy: req.profile!.id };
      if (body.status !== undefined && TASK_STATUSES.includes(String(body.status) as (typeof TASK_STATUSES)[number])) {
        updates.status = String(body.status);
      }
      if (body.actualHours !== undefined) updates.actualHours = toMoneyString(body.actualHours);
      if (body.completionNotes !== undefined) updates.completionNotes = cleanText(body.completionNotes, 1200);
      if (Array.isArray(body.checklist)) {
        updates.checklist = body.checklist
          .map((c) => c as Record<string, unknown>)
          .filter((c) => cleanText(c.label, 200))
          .map((c, idx) => ({
            id: cleanText(c.id, 40) || `chk-${idx + 1}`,
            label: cleanText(c.label, 200),
            done: Boolean(c.done),
          }));
      }
      if (isManager) {
        if (body.title !== undefined) updates.title = cleanText(body.title, 200);
        if (body.description !== undefined) updates.description = cleanText(body.description, 2000);
        if (body.assignedTo !== undefined) updates.assignedTo = parsePositiveInt(body.assignedTo);
        if (body.priority !== undefined && ['low', 'medium', 'high', 'urgent'].includes(String(body.priority))) {
          updates.priority = String(body.priority);
        }
        if (body.dueDate !== undefined) updates.dueDate = cleanText(body.dueDate, 40);
        if (body.estimatedHours !== undefined) updates.estimatedHours = toMoneyString(body.estimatedHours);
      }

      const [updated] = await db
        .update(projectTasks)
        .set(updates)
        .where(eq(projectTasks.id, id))
        .returning();
      res.json({ task: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/ops/tasks/:id', err);
    }
  }
);

opsRouter.get(
  '/tasks/:id/comments',
  requirePermission('tasks.view_all', 'tasks.view_assigned'),
  async (req: AuthRequest, res: Response) => {
    try {
      const taskId = parsePositiveInt(req.params.id);
      if (!taskId) {
        res.status(400).json({ error: 'Invalid task ID.' });
        return;
      }
      const rows = await db
        .select({
          id: taskComments.id,
          body: taskComments.body,
          authorEmail: profiles.email,
          authorName: profiles.fullName,
          createdAt: taskComments.createdAt,
        })
        .from(taskComments)
        .leftJoin(profiles, eq(taskComments.authorId, profiles.id))
        .where(eq(taskComments.taskId, taskId))
        .orderBy(taskComments.createdAt);
      res.json({ comments: rows });
    } catch (err) {
      handleRouteError(res, 'GET /api/ops/tasks/:id/comments', err);
    }
  }
);

opsRouter.post(
  '/tasks/:id/comments',
  requirePermission('tasks.manage', 'tasks.view_assigned'),
  async (req: AuthRequest, res: Response) => {
    try {
      const taskId = parsePositiveInt(req.params.id);
      const bodyText = cleanText((req.body as Record<string, unknown>).body, 1500);
      if (!taskId || !bodyText) {
        res.status(400).json({ error: 'Task ID and comment text are required.' });
        return;
      }
      const [created] = await db
        .insert(taskComments)
        .values({ taskId, authorId: req.profile!.id, body: bodyText })
        .returning();
      res.status(201).json({ comment: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/tasks/:id/comments', err);
    }
  }
);

// --- 6. CRM LEADS & SALES OPPORTUNITIES ---
const LEAD_STATUSES = [
  'new_lead',
  'contacted',
  'consultation_scheduled',
  'qualified',
  'proposal_sent',
  'negotiation',
  'won',
  'lost',
  'follow_up_required',
];

opsRouter.get('/crm/leads', requirePermission('crm.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(crmLeads).orderBy(desc(crmLeads.updatedAt));
    res.json({ leads: rows, statuses: LEAD_STATUSES });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/crm/leads', err);
  }
});

opsRouter.post('/crm/leads', requirePermission('crm.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const contactName = cleanText(body.contactName, 140);
    const email = cleanText(body.email, 160).toLowerCase();
    if (!contactName || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      res.status(400).json({ error: 'Contact name and valid email are required.' });
      return;
    }
    const [created] = await db
      .insert(crmLeads)
      .values({
        leadRef: makeRef('LD'),
        contactName,
        companyName: cleanText(body.companyName, 160),
        email,
        phone: cleanText(body.phone, 40),
        source: cleanText(body.source, 80) || 'website',
        serviceInterest: cleanText(body.serviceInterest, 160),
        departmentId: parsePositiveInt(body.departmentId),
        estimatedValue: toMoneyString(body.estimatedValue),
        currency: cleanText(body.currency, 8) || 'USD',
        assignedTo: parsePositiveInt(body.assignedTo) ?? req.profile!.id,
        nextFollowUpDate: cleanText(body.nextFollowUpDate, 40),
        consultationDate: cleanText(body.consultationDate, 40),
        segment: ['startup', 'sme', 'institutional', 'enterprise', 'individual'].includes(String(body.segment))
          ? String(body.segment)
          : 'sme',
        status: LEAD_STATUSES.includes(String(body.status)) ? String(body.status) : 'new_lead',
        notes: cleanText(body.notes, 2000),
        createdBy: req.profile!.id,
      })
      .returning();

    await recordAuditLog({
      actor: req.profile,
      action: 'crm.lead_created',
      entityType: 'crm_lead',
      entityId: created?.id,
      ipAddress: req.ip,
    });
    res.status(201).json({ lead: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/crm/leads', err);
  }
});

opsRouter.patch('/crm/leads/:id', requirePermission('crm.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid lead ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.status !== undefined && LEAD_STATUSES.includes(String(body.status))) {
      updates.status = String(body.status);
    }
    if (body.nextFollowUpDate !== undefined) updates.nextFollowUpDate = cleanText(body.nextFollowUpDate, 40);
    if (body.consultationDate !== undefined) updates.consultationDate = cleanText(body.consultationDate, 40);
    if (body.estimatedValue !== undefined) updates.estimatedValue = toMoneyString(body.estimatedValue);
    if (body.assignedTo !== undefined) updates.assignedTo = parsePositiveInt(body.assignedTo);
    if (body.notes !== undefined) updates.notes = cleanText(body.notes, 2000);

    const [updated] = await db.update(crmLeads).set(updates).where(eq(crmLeads.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    res.json({ lead: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/crm/leads/:id', err);
  }
});

opsRouter.get('/crm/opportunities', requirePermission('sales.view', 'crm.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: salesOpportunities.id,
        oppRef: salesOpportunities.oppRef,
        clientId: salesOpportunities.clientId,
        clientName: profiles.fullName,
        clientEmail: profiles.email,
        contractId: salesOpportunities.contractId,
        departmentId: salesOpportunities.departmentId,
        opportunityType: salesOpportunities.opportunityType,
        title: salesOpportunities.title,
        recommendedServices: salesOpportunities.recommendedServices,
        estimatedValue: salesOpportunities.estimatedValue,
        currency: salesOpportunities.currency,
        stage: salesOpportunities.stage,
        expectedCloseDate: salesOpportunities.expectedCloseDate,
        notes: salesOpportunities.notes,
        createdAt: salesOpportunities.createdAt,
      })
      .from(salesOpportunities)
      .leftJoin(profiles, eq(salesOpportunities.clientId, profiles.id))
      .orderBy(desc(salesOpportunities.updatedAt));
    res.json({ opportunities: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/crm/opportunities', err);
  }
});

opsRouter.post('/crm/opportunities', requirePermission('sales.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 200);
    if (!title) {
      res.status(400).json({ error: 'Opportunity title is required.' });
      return;
    }
    const [created] = await db
      .insert(salesOpportunities)
      .values({
        oppRef: makeRef('OPP'),
        clientId: parsePositiveInt(body.clientId),
        contractId: parsePositiveInt(body.contractId),
        departmentId: parsePositiveInt(body.departmentId),
        opportunityType: ['renewal', 'extension', 'upsell', 'cross_sell', 'new_business'].includes(
          String(body.opportunityType)
        )
          ? String(body.opportunityType)
          : 'upsell',
        title,
        recommendedServices: Array.isArray(body.recommendedServices)
          ? body.recommendedServices.map((s) => cleanText(s, 100)).filter(Boolean).slice(0, 10)
          : [],
        estimatedValue: toMoneyString(body.estimatedValue),
        currency: cleanText(body.currency, 8) || 'USD',
        stage: ['identified', 'proposal_sent', 'negotiation', 'won', 'lost'].includes(String(body.stage))
          ? String(body.stage)
          : 'identified',
        expectedCloseDate: cleanText(body.expectedCloseDate, 40),
        assignedTo: parsePositiveInt(body.assignedTo) ?? req.profile!.id,
        notes: cleanText(body.notes, 2000),
      })
      .returning();
    res.status(201).json({ opportunity: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/crm/opportunities', err);
  }
});

opsRouter.patch('/crm/opportunities/:id', requirePermission('sales.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid opportunity ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.stage !== undefined && ['identified', 'proposal_sent', 'negotiation', 'won', 'lost'].includes(String(body.stage))) {
      updates.stage = String(body.stage);
    }
    if (body.notes !== undefined) updates.notes = cleanText(body.notes, 2000);
    const [updated] = await db
      .update(salesOpportunities)
      .set(updates)
      .where(eq(salesOpportunities.id, id))
      .returning();
    res.json({ opportunity: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/crm/opportunities/:id', err);
  }
});

// Trigger contract activation automation manually from Ops if contract becomes active
opsRouter.post(
  '/contracts/:id/activate',
  requirePermission('sales.manage', 'projects.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid contract ID.' });
        return;
      }
      const [updated] = await db
        .update(contracts)
        .set({ status: 'active', updatedAt: new Date() })
        .where(eq(contracts.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Contract not found.' });
        return;
      }
      await triggerContractActivatedAutomation({ contractId: id, actorId: req.profile!.id });
      await recordAuditLog({
        actor: req.profile,
        action: 'contract.activated',
        entityType: 'contract',
        entityId: id,
        ipAddress: req.ip,
      });
      res.json({ contract: updated });
    } catch (err) {
      handleRouteError(res, 'POST /api/ops/contracts/:id/activate', err);
    }
  }
);

// --- 7. ADVERTISING CAMPAIGN OPERATIONS ---
opsRouter.get('/campaigns', requirePermission('campaigns.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        campaign: adCampaigns,
        clientEmail: profiles.email,
        clientName: profiles.fullName,
      })
      .from(adCampaigns)
      .innerJoin(profiles, eq(adCampaigns.clientId, profiles.id))
      .orderBy(desc(adCampaigns.updatedAt));
    res.json({
      campaigns: rows.map((r) => ({ ...r.campaign, clientEmail: r.clientEmail, clientName: r.clientName })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/campaigns', err);
  }
});

opsRouter.post('/campaigns', requirePermission('campaigns.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const name = cleanText(body.name, 200);
    if (!clientId || name.length < 2) {
      res.status(400).json({ error: 'Client and campaign name are required.' });
      return;
    }
    const [created] = await db
      .insert(adCampaigns)
      .values({
        campaignRef: makeRef('CMP'),
        clientId,
        projectId: parsePositiveInt(body.projectId),
        assignedTo: parsePositiveInt(body.assignedTo) ?? req.profile!.id,
        name,
        platform: ['facebook', 'instagram', 'tiktok', 'google_ads', 'youtube_ads'].includes(
          String(body.platform)
        )
          ? String(body.platform)
          : 'facebook',
        objective: cleanText(body.objective, 200),
        targetAudience: cleanText(body.targetAudience, 400),
        geoTarget: cleanText(body.geoTarget, 200),
        startDate: cleanText(body.startDate, 40),
        endDate: cleanText(body.endDate, 40),
        adBudget: toMoneyString(body.adBudget),
        managementFee: toMoneyString(body.managementFee),
        currency: cleanText(body.currency, 8) || 'USD',
        landingPageUrl: safeUrl(body.landingPageUrl),
        trackingConfig: cleanText(body.trackingConfig, 500),
        launchChecklist: [
          { id: 'c1', label: 'Client account access authorized (OAuth / Business Manager)', done: false },
          { id: 'c2', label: 'Conversion tracking pixel / tags verified', done: false },
          { id: 'c3', label: 'Creatives & ad copy approved by client', done: false },
        ],
        status: 'planning',
        clientApproved: false,
        accountAuthorized: false,
      })
      .returning();
    res.status(201).json({ campaign: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/campaigns', err);
  }
});

opsRouter.patch('/campaigns/:id', requirePermission('campaigns.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid campaign ID.' });
      return;
    }
    const [existing] = await db.select().from(adCampaigns).where(eq(adCampaigns.id, id));
    if (!existing) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const clientApproved =
      typeof body.clientApproved === 'boolean' ? body.clientApproved : existing.clientApproved;
    const accountAuthorized =
      typeof body.accountAuthorized === 'boolean'
        ? body.accountAuthorized
        : existing.accountAuthorized;
    const nextStatus = body.status ? String(body.status) : existing.status;

    // Enforce approval & account authorization before launching active campaigns!
    if (nextStatus === 'active' && (!clientApproved || !accountAuthorized)) {
      res.status(400).json({
        error:
          'Campaigns cannot be set Active until both client approval and authorized account access are confirmed.',
      });
      return;
    }

    const updates: Record<string, unknown> = {
      updatedAt: new Date(),
      clientApproved,
      accountAuthorized,
      status: nextStatus,
    };
    if (body.optimizationNotes !== undefined) updates.optimizationNotes = cleanText(body.optimizationNotes, 2000);
    if (body.reportSummary !== undefined) updates.reportSummary = cleanText(body.reportSummary, 2000);
    if (body.creativeApprovalStatus !== undefined) {
      updates.creativeApprovalStatus = cleanText(body.creativeApprovalStatus, 60);
    }
    if (body.verifiedMetrics && typeof body.verifiedMetrics === 'object') {
      const m = body.verifiedMetrics as Record<string, unknown>;
      updates.verifiedMetrics = {
        dataSource: cleanText(m.dataSource, 120) || 'manual_verified_entry',
        asOfDate: cleanText(m.asOfDate, 40),
        spendToDate: m.spendToDate !== undefined && m.spendToDate !== '' ? Number(m.spendToDate) : null,
        impressions: m.impressions !== undefined && m.impressions !== '' ? Number(m.impressions) : null,
        clicks: m.clicks !== undefined && m.clicks !== '' ? Number(m.clicks) : null,
        conversions: m.conversions !== undefined && m.conversions !== '' ? Number(m.conversions) : null,
        notes: cleanText(m.notes, 500),
      };
    }

    const [updated] = await db
      .update(adCampaigns)
      .set(updates)
      .where(eq(adCampaigns.id, id))
      .returning();
    res.json({ campaign: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/campaigns/:id', err);
  }
});

// --- 8. SOCIAL MEDIA OPERATIONS (NO passwords stored!) ---
opsRouter.get('/social', requirePermission('social.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const [accounts, posts] = await Promise.all([
      db
        .select({
          account: socialAccounts,
          clientEmail: profiles.email,
          clientName: profiles.fullName,
        })
        .from(socialAccounts)
        .innerJoin(profiles, eq(socialAccounts.clientId, profiles.id))
        .orderBy(desc(socialAccounts.createdAt)),
      db
        .select({
          post: socialPosts,
          clientEmail: profiles.email,
          clientName: profiles.fullName,
        })
        .from(socialPosts)
        .innerJoin(profiles, eq(socialPosts.clientId, profiles.id))
        .orderBy(desc(socialPosts.scheduledFor), desc(socialPosts.createdAt)),
    ]);
    res.json({
      accounts: accounts.map((a) => ({ ...a.account, clientEmail: a.clientEmail, clientName: a.clientName })),
      posts: posts.map((p) => ({ ...p.post, clientEmail: p.clientEmail, clientName: p.clientName })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/social', err);
  }
});

opsRouter.post('/social/accounts', requirePermission('social.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const handle = cleanText(body.handle, 120);
    if (!clientId || !handle) {
      res.status(400).json({ error: 'Client and account handle are required.' });
      return;
    }
    const [created] = await db
      .insert(socialAccounts)
      .values({
        clientId,
        platform: ['facebook', 'instagram', 'tiktok', 'linkedin', 'youtube'].includes(String(body.platform))
          ? String(body.platform)
          : 'instagram',
        handle,
        accountUrl: safeUrl(body.accountUrl),
        connectionStatus: 'manual_workflow',
        ownerConfirmed: Boolean(body.ownerConfirmed),
        notes: cleanText(body.notes, 800),
      })
      .returning();
    res.status(201).json({ account: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/social/accounts', err);
  }
});

opsRouter.post('/social/posts', requirePermission('social.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const title = cleanText(body.title, 200);
    if (!clientId || !title) {
      res.status(400).json({ error: 'Client and post title are required.' });
      return;
    }
    const [created] = await db
      .insert(socialPosts)
      .values({
        accountId: parsePositiveInt(body.accountId),
        clientId,
        campaignId: parsePositiveInt(body.campaignId),
        assignedTo: req.profile!.id,
        platform: ['facebook', 'instagram', 'tiktok', 'linkedin', 'youtube'].includes(String(body.platform))
          ? String(body.platform)
          : 'instagram',
        title,
        caption: cleanText(body.caption, 2000),
        hashtags: cleanText(body.hashtags, 500),
        assetUrl: safeUrl(body.assetUrl),
        scheduledFor: cleanText(body.scheduledFor, 40),
        approvalStatus: 'draft',
        publishingStatus: 'planned',
      })
      .returning();
    res.status(201).json({ post: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/social/posts', err);
  }
});

opsRouter.patch('/social/posts/:id', requirePermission('social.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid post ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.approvalStatus !== undefined) updates.approvalStatus = cleanText(body.approvalStatus, 50);
    if (body.publishingStatus !== undefined) updates.publishingStatus = cleanText(body.publishingStatus, 50);
    if (body.performanceNotes !== undefined) updates.performanceNotes = cleanText(body.performanceNotes, 1000);
    const [updated] = await db.update(socialPosts).set(updates).where(eq(socialPosts.id, id)).returning();
    res.json({ post: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/social/posts/:id', err);
  }
});

// --- 9. CREATIVE STUDIO, DOCUMENT OPS & APPLICATION ASSISTANCE ---
opsRouter.get('/creative', requirePermission('creative.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({ item: creativeDeliverables, clientEmail: profiles.email, clientName: profiles.fullName })
      .from(creativeDeliverables)
      .innerJoin(profiles, eq(creativeDeliverables.clientId, profiles.id))
      .orderBy(desc(creativeDeliverables.updatedAt));
    res.json({
      items: rows.map((r) => ({ ...r.item, clientEmail: r.clientEmail, clientName: r.clientName })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/creative', err);
  }
});

opsRouter.post('/creative', requirePermission('creative.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const title = cleanText(body.title, 200);
    if (!clientId || !title) {
      res.status(400).json({ error: 'Client and title are required.' });
      return;
    }
    const url = safeUrl(body.draftUrl);
    const [created] = await db
      .insert(creativeDeliverables)
      .values({
        refCode: makeRef('CRV'),
        clientId,
        projectId: parsePositiveInt(body.projectId),
        assignedTo: parsePositiveInt(body.assignedTo) ?? req.profile!.id,
        deliverableType: cleanText(body.deliverableType, 60) || 'branding',
        title,
        creativeBrief: cleanText(body.creativeBrief, 2000),
        version: 1,
        draftUrl: url,
        versionHistory: url
          ? [{ version: 1, url, note: 'Initial draft', uploadedAt: new Date().toISOString() }]
          : [],
      })
      .returning();
    res.status(201).json({ item: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/creative', err);
  }
});

opsRouter.patch('/creative/:id', requirePermission('creative.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    const [existing] = await db.select().from(creativeDeliverables).where(eq(creativeDeliverables.id, id));
    if (!existing) {
      res.status(404).json({ error: 'Deliverable not found.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.internalReviewStatus !== undefined) updates.internalReviewStatus = cleanText(body.internalReviewStatus, 50);
    if (body.clientApprovalStatus !== undefined) updates.clientApprovalStatus = cleanText(body.clientApprovalStatus, 50);
    if (body.deliveryStatus !== undefined) updates.deliveryStatus = cleanText(body.deliveryStatus, 50);
    if (body.revisionNotes !== undefined) updates.revisionNotes = cleanText(body.revisionNotes, 1200);
    if (body.newVersionUrl) {
      const nextVer = existing.version + 1;
      const safe = safeUrl(body.newVersionUrl);
      if (safe) {
        updates.version = nextVer;
        updates.draftUrl = safe;
        updates.versionHistory = [
          ...(existing.versionHistory ?? []),
          {
            version: nextVer,
            url: safe,
            note: cleanText(body.versionNote, 200) || `Version ${nextVer}`,
            uploadedAt: new Date().toISOString(),
          },
        ];
      }
    }
    const [updated] = await db
      .update(creativeDeliverables)
      .set(updates)
      .where(eq(creativeDeliverables.id, id))
      .returning();
    res.json({ item: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/creative/:id', err);
  }
});

opsRouter.get('/documents', requirePermission('documents.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({ order: documentOrders, clientEmail: profiles.email, clientName: profiles.fullName })
      .from(documentOrders)
      .innerJoin(profiles, eq(documentOrders.clientId, profiles.id))
      .orderBy(desc(documentOrders.updatedAt));
    res.json({
      orders: rows.map((r) => ({ ...r.order, clientEmail: r.clientEmail, clientName: r.clientName })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/documents', err);
  }
});

opsRouter.post('/documents', requirePermission('documents.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const title = cleanText(body.title, 200);
    if (!clientId || !title) {
      res.status(400).json({ error: 'Client and document title are required.' });
      return;
    }
    const [created] = await db
      .insert(documentOrders)
      .values({
        orderRef: makeRef('DOC'),
        clientId,
        projectId: parsePositiveInt(body.projectId),
        assignedEditorId: parsePositiveInt(body.assignedEditorId) ?? req.profile!.id,
        serviceType: cleanText(body.serviceType, 60) || 'editing',
        title,
        instructions: cleanText(body.instructions, 2000),
        confidentialityLevel: ['standard', 'confidential', 'restricted'].includes(String(body.confidentialityLevel))
          ? String(body.confidentialityLevel)
          : 'confidential',
        integrityConfirmed: body.integrityConfirmed !== false,
        dueDate: cleanText(body.dueDate, 40),
        status: 'intake',
      })
      .returning();
    res.status(201).json({ order: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/documents', err);
  }
});

opsRouter.patch('/documents/:id', requirePermission('documents.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.status !== undefined) updates.status = cleanText(body.status, 50);
    if (body.completionNotes !== undefined) updates.completionNotes = cleanText(body.completionNotes, 1200);
    const [updated] = await db.update(documentOrders).set(updates).where(eq(documentOrders.id, id)).returning();
    res.json({ order: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/documents/:id', err);
  }
});

opsRouter.get('/applications', requirePermission('applications.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({ record: applicationAssistRecords, clientEmail: profiles.email, clientName: profiles.fullName })
      .from(applicationAssistRecords)
      .innerJoin(profiles, eq(applicationAssistRecords.clientId, profiles.id))
      .orderBy(desc(applicationAssistRecords.updatedAt));
    res.json({
      records: rows.map((r) => ({ ...r.record, clientEmail: r.clientEmail, clientName: r.clientName })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/applications', err);
  }
});

opsRouter.post('/applications', requirePermission('applications.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const title = cleanText(body.title, 200);
    if (!clientId || !title) {
      res.status(400).json({ error: 'Client and application title are required.' });
      return;
    }
    const [created] = await db
      .insert(applicationAssistRecords)
      .values({
        appRef: makeRef('APP'),
        clientId,
        assignedSpecialistId: parsePositiveInt(body.assignedSpecialistId) ?? req.profile!.id,
        applicationType: cleanText(body.applicationType, 60) || 'job_application',
        portalName: cleanText(body.portalName, 140),
        title,
        deadline: cleanText(body.deadline, 40),
        clientSupervised: true,
        checklist: [
          { id: 'a1', label: 'Client documents verified & uploaded securely', done: false },
          { id: 'a2', label: 'Client-supervised session scheduled (no passwords stored)', done: false },
          { id: 'a3', label: 'Final submission reviewed & confirmed by client', done: false },
        ],
        notes: cleanText(body.notes, 1500),
      })
      .returning();
    res.status(201).json({ record: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/applications', err);
  }
});

opsRouter.patch('/applications/:id', requirePermission('applications.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.reviewStatus !== undefined) updates.reviewStatus = cleanText(body.reviewStatus, 50);
    if (body.submissionStatus !== undefined) updates.submissionStatus = cleanText(body.submissionStatus, 50);
    if (typeof body.clientConfirmed === 'boolean') updates.clientConfirmed = body.clientConfirmed;
    if (Array.isArray(body.checklist)) updates.checklist = body.checklist;
    const [updated] = await db
      .update(applicationAssistRecords)
      .set(updates)
      .where(eq(applicationAssistRecords.id, id))
      .returning();
    res.json({ record: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/applications/:id', err);
  }
});

// --- 10. FINANCIAL OPERATIONS ---
opsRouter.get('/finance/summary', requirePermission('finance.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const [allInvoices, allPayments, allExpenses, allProjects, allDepts, allClients] = await Promise.all([
      db.select().from(invoices).orderBy(desc(invoices.createdAt)),
      db.select().from(payments).orderBy(desc(payments.createdAt)),
      db.select().from(expenses).orderBy(desc(expenses.expenseDate)),
      db.select().from(projects),
      db.select().from(departments),
      db.select({ id: profiles.id, fullName: profiles.fullName, email: profiles.email }).from(profiles),
    ]);

    const invMap = new Map(allInvoices.map((i) => [i.id, i]));
    let companyRevenueReceived = 0;
    let clientPassThroughReceived = 0;
    for (const p of allPayments.filter((x) => x.status === 'verified')) {
      const inv = invMap.get(p.invoiceId);
      const amt = Number.parseFloat(p.amount) || 0;
      if (inv && ['ad_spend_funds', 'third_party_pass_through'].includes(inv.revenueCategory)) {
        clientPassThroughReceived += amt;
      } else {
        companyRevenueReceived += amt;
      }
    }

    let operatingExpenses = 0;
    let passThroughExpenses = 0;
    for (const e of allExpenses.filter((x) => x.status !== 'rejected')) {
      const amt = Number.parseFloat(e.amount) || 0;
      if (e.isClientPassThrough || e.category === 'ad_spend_pass_through') {
        passThroughExpenses += amt;
      } else {
        operatingExpenses += amt;
      }
    }

    const outstandingReceivables = allInvoices
      .filter((i) => ['issued', 'awaiting_payment', 'partially_paid', 'overdue'].includes(i.status))
      .reduce((acc, i) => acc + Math.max(0, (Number.parseFloat(i.totalAmount) || 0) - (Number.parseFloat(i.paidAmount) || 0)), 0);

    const grossProfit = companyRevenueReceived - operatingExpenses;
    const grossMarginPct =
      companyRevenueReceived > 0 ? Math.round((grossProfit / companyRevenueReceived) * 100) : 0;

    // Project profitability
    const projectProfitability = allProjects.map((p) => {
      const billed = allInvoices
        .filter((i) => i.projectId === p.id && !['ad_spend_funds', 'third_party_pass_through'].includes(i.revenueCategory))
        .reduce((acc, i) => acc + (Number.parseFloat(i.paidAmount) || 0), 0);
      const projectCost = allExpenses
        .filter((e) => e.projectId === p.id && e.status !== 'rejected' && !e.isClientPassThrough)
        .reduce((acc, e) => acc + (Number.parseFloat(e.amount) || 0), 0);
      const budget = Number.parseFloat(p.projectBudget) || 0;
      return {
        id: p.id,
        projectRef: p.projectRef,
        name: p.name,
        budget: Number(budget.toFixed(2)),
        collected: Number(billed.toFixed(2)),
        actualCost: Number(projectCost.toFixed(2)),
        margin: Number((billed - projectCost).toFixed(2)),
      };
    });

    const deptMap = new Map(allDepts.map((d) => [d.id, d.name]));
    const revByDeptMap = new Map<string, number>();
    for (const i of allInvoices) {
      if (['ad_spend_funds', 'third_party_pass_through'].includes(i.revenueCategory)) continue;
      const key = i.departmentId ? deptMap.get(i.departmentId) || 'Unassigned' : 'Unassigned';
      revByDeptMap.set(key, (revByDeptMap.get(key) ?? 0) + (Number.parseFloat(i.paidAmount) || 0));
    }

    const clientMap = new Map(allClients.map((c) => [c.id, c.fullName || c.email]));
    const revByClientMap = new Map<string, number>();
    for (const i of allInvoices) {
      if (['ad_spend_funds', 'third_party_pass_through'].includes(i.revenueCategory)) continue;
      const key = clientMap.get(i.clientId) || `Client #${i.clientId}`;
      revByClientMap.set(key, (revByClientMap.get(key) ?? 0) + (Number.parseFloat(i.paidAmount) || 0));
    }

    res.json({
      totals: {
        companyRevenueReceived: Number(companyRevenueReceived.toFixed(2)),
        clientPassThroughReceived: Number(clientPassThroughReceived.toFixed(2)),
        operatingExpenses: Number(operatingExpenses.toFixed(2)),
        passThroughExpenses: Number(passThroughExpenses.toFixed(2)),
        outstandingReceivables: Number(outstandingReceivables.toFixed(2)),
        grossProfit: Number(grossProfit.toFixed(2)),
        grossMarginPct,
      },
      expenses: allExpenses,
      invoices: allInvoices,
      payments: allPayments,
      projectProfitability,
      revenueByDepartment: Array.from(revByDeptMap.entries()).map(([name, revenue]) => ({
        name,
        revenue: Number(revenue.toFixed(2)),
      })),
      revenueByClient: Array.from(revByClientMap.entries()).map(([name, revenue]) => ({
        name,
        revenue: Number(revenue.toFixed(2)),
      })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/finance/summary', err);
  }
});

opsRouter.post('/finance/expenses', requirePermission('finance.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const description = cleanText(body.description, 400);
    const amount = Number.parseFloat(String(body.amount ?? '0'));
    if (!description || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Description and positive amount are required.' });
      return;
    }
    const category = [
      'operating',
      'staff_cost',
      'contractor_payment',
      'third_party_cost',
      'ad_spend_pass_through',
      'software_tools',
      'refund',
    ].includes(String(body.category))
      ? String(body.category)
      : 'operating';

    const [created] = await db
      .insert(expenses)
      .values({
        expenseRef: makeRef('EXP'),
        category,
        departmentId: parsePositiveInt(body.departmentId),
        projectId: parsePositiveInt(body.projectId),
        payeeProfileId: parsePositiveInt(body.payeeProfileId),
        vendorName: cleanText(body.vendorName, 140),
        description,
        amount: toMoneyString(amount),
        currency: cleanText(body.currency, 8) || 'USD',
        expenseDate: cleanText(body.expenseDate, 40) || new Date().toISOString().slice(0, 10),
        status: 'approved',
        isClientPassThrough: Boolean(body.isClientPassThrough) || category === 'ad_spend_pass_through',
        createdBy: req.profile!.id,
        approvedBy: req.profile!.id,
      })
      .returning();

    await recordAuditLog({
      actor: req.profile,
      action: 'finance.expense_recorded',
      entityType: 'expense',
      entityId: created?.id,
      details: { category, amount: toMoneyString(amount) },
      ipAddress: req.ip,
    });
    res.status(201).json({ expense: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/finance/expenses', err);
  }
});

// --- 11. SUPPORT TICKETS ---
opsRouter.get('/support/tickets', requirePermission('support.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        ticket: supportTickets,
        clientName: profiles.fullName,
        clientEmail: profiles.email,
      })
      .from(supportTickets)
      .innerJoin(profiles, eq(supportTickets.clientId, profiles.id))
      .orderBy(desc(supportTickets.updatedAt));
    res.json({
      tickets: rows.map((r) => ({ ...r.ticket, clientName: r.clientName, clientEmail: r.clientEmail })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/support/tickets', err);
  }
});

opsRouter.post('/support/tickets', requirePermission('support.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const clientId = parsePositiveInt(body.clientId);
    const subject = cleanText(body.subject, 200);
    const description = cleanText(body.description, 2000);
    if (!clientId || !subject || !description) {
      res.status(400).json({ error: 'Client, subject, and description are required.' });
      return;
    }
    const [created] = await db
      .insert(supportTickets)
      .values({
        ticketRef: makeRef('TKT'),
        clientId,
        projectId: parsePositiveInt(body.projectId),
        departmentId: parsePositiveInt(body.departmentId),
        assignedTo: parsePositiveInt(body.assignedTo) ?? req.profile!.id,
        category: cleanText(body.category, 60) || 'general',
        priority: ['low', 'medium', 'high', 'urgent'].includes(String(body.priority))
          ? String(body.priority)
          : 'medium',
        subject,
        description,
        status: 'open',
      })
      .returning();
    res.status(201).json({ ticket: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/support/tickets', err);
  }
});

opsRouter.patch('/support/tickets/:id', requirePermission('support.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid ticket ID.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.status !== undefined && ['open', 'assigned', 'in_progress', 'awaiting_client', 'escalated', 'resolved', 'closed'].includes(String(body.status))) {
      updates.status = String(body.status);
      if (body.status === 'escalated') updates.escalatedAt = new Date();
      if (body.status === 'resolved' || body.status === 'closed') updates.resolvedAt = new Date();
    }
    if (body.priority !== undefined) updates.priority = cleanText(body.priority, 30);
    if (body.assignedTo !== undefined) updates.assignedTo = parsePositiveInt(body.assignedTo);
    const [updated] = await db.update(supportTickets).set(updates).where(eq(supportTickets.id, id)).returning();
    res.json({ ticket: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/support/tickets/:id', err);
  }
});

opsRouter.get('/support/tickets/:id/messages', requirePermission('support.view'), async (req: AuthRequest, res: Response) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    if (!ticketId) {
      res.status(400).json({ error: 'Invalid ticket ID.' });
      return;
    }
    const rows = await db
      .select({
        id: supportTicketMessages.id,
        body: supportTicketMessages.body,
        isInternalNote: supportTicketMessages.isInternalNote,
        senderName: profiles.fullName,
        senderEmail: profiles.email,
        createdAt: supportTicketMessages.createdAt,
      })
      .from(supportTicketMessages)
      .leftJoin(profiles, eq(supportTicketMessages.senderId, profiles.id))
      .where(eq(supportTicketMessages.ticketId, ticketId))
      .orderBy(supportTicketMessages.createdAt);
    res.json({ messages: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/support/tickets/:id/messages', err);
  }
});

opsRouter.post('/support/tickets/:id/messages', requirePermission('support.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    const body = req.body as Record<string, unknown>;
    const text = cleanText(body.body, 2500);
    if (!ticketId || !text) {
      res.status(400).json({ error: 'Message body required.' });
      return;
    }
    const isInternalNote = Boolean(body.isInternalNote);
    const [created] = await db
      .insert(supportTicketMessages)
      .values({
        ticketId,
        senderId: req.profile!.id,
        body: text,
        isInternalNote,
      })
      .returning();

    const [t] = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId));
    if (t && !t.firstRespondedAt && !isInternalNote) {
      await db
        .update(supportTickets)
        .set({ firstRespondedAt: new Date(), updatedAt: new Date() })
        .where(eq(supportTickets.id, ticketId));
      await notifyUser({
        recipientId: t.clientId,
        type: 'support_reply',
        title: `Reply on ticket ${t.ticketRef}`,
        body: t.subject,
        linkPath: '/portal/support',
      });
    }
    res.status(201).json({ message: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/support/tickets/:id/messages', err);
  }
});

// --- 12. COMPANY KNOWLEDGE BASE & SOPs ---
opsRouter.get('/knowledge', requirePermission('knowledge.view'), async (req: AuthRequest, res: Response) => {
  try {
    const canRestricted = hasPermission(req.profile, 'knowledge.view_restricted');
    const canAdmin = hasPermission(req.profile, 'settings.manage');
    const rows = await db.select().from(knowledgeDocuments).orderBy(desc(knowledgeDocuments.updatedAt));
    const filtered = rows.filter((d) => {
      if (d.accessScope === 'admins_only') return canAdmin;
      if (d.accessScope === 'managers_only' || d.accessScope === 'finance_and_admins') return canRestricted;
      return true;
    });
    res.json({ documents: filtered });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/knowledge', err);
  }
});

opsRouter.post('/knowledge', requirePermission('knowledge.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 200);
    if (!title) {
      res.status(400).json({ error: 'Document title is required.' });
      return;
    }
    const [created] = await db
      .insert(knowledgeDocuments)
      .values({
        docRef: makeRef('KB'),
        title,
        category: cleanText(body.category, 60) || 'sop',
        departmentId: parsePositiveInt(body.departmentId),
        content: cleanText(body.content, 10000),
        externalUrl: safeUrl(body.externalUrl),
        version: cleanText(body.version, 20) || '1.0',
        accessScope: ['all_staff', 'managers_only', 'finance_and_admins', 'admins_only'].includes(
          String(body.accessScope)
        )
          ? String(body.accessScope)
          : 'all_staff',
        updatedBy: req.profile!.id,
      })
      .returning();
    res.status(201).json({ document: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/knowledge', err);
  }
});

// --- 13. INTERNAL COMMUNICATION & ANNOUNCEMENTS ---
opsRouter.get('/comms', requirePermission('comms.internal'), async (_req: AuthRequest, res: Response) => {
  try {
    const [channels, recentAnnouncements] = await Promise.all([
      db.select().from(internalChannels).orderBy(internalChannels.id),
      db
        .select({
          id: announcements.id,
          title: announcements.title,
          body: announcements.body,
          priority: announcements.priority,
          authorName: profiles.fullName,
          authorEmail: profiles.email,
          createdAt: announcements.createdAt,
        })
        .from(announcements)
        .leftJoin(profiles, eq(announcements.authorId, profiles.id))
        .orderBy(desc(announcements.createdAt))
        .limit(30),
    ]);
    res.json({ channels, announcements: recentAnnouncements });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/comms', err);
  }
});

opsRouter.post('/comms/channels', requirePermission('comms.internal'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const name = cleanText(body.name, 100);
    if (!name) {
      res.status(400).json({ error: 'Channel name required.' });
      return;
    }
    const [created] = await db
      .insert(internalChannels)
      .values({
        name,
        channelType: ['general', 'project', 'department', 'executive'].includes(String(body.channelType))
          ? String(body.channelType)
          : 'general',
        projectId: parsePositiveInt(body.projectId),
        departmentId: parsePositiveInt(body.departmentId),
        createdBy: req.profile!.id,
      })
      .returning();
    res.status(201).json({ channel: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/comms/channels', err);
  }
});

opsRouter.get('/comms/channels/:id/messages', requirePermission('comms.internal'), async (req: AuthRequest, res: Response) => {
  try {
    const channelId = parsePositiveInt(req.params.id);
    if (!channelId) {
      res.status(400).json({ error: 'Invalid channel ID.' });
      return;
    }
    const rows = await db
      .select({
        id: internalMessages.id,
        body: internalMessages.body,
        senderName: profiles.fullName,
        senderEmail: profiles.email,
        createdAt: internalMessages.createdAt,
      })
      .from(internalMessages)
      .leftJoin(profiles, eq(internalMessages.senderId, profiles.id))
      .where(eq(internalMessages.channelId, channelId))
      .orderBy(internalMessages.createdAt);
    res.json({ messages: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/comms/channels/:id/messages', err);
  }
});

opsRouter.post('/comms/channels/:id/messages', requirePermission('comms.internal'), async (req: AuthRequest, res: Response) => {
  try {
    const channelId = parsePositiveInt(req.params.id);
    const bodyText = cleanText((req.body as Record<string, unknown>).body, 2500);
    if (!channelId || !bodyText) {
      res.status(400).json({ error: 'Message text required.' });
      return;
    }
    const [created] = await db
      .insert(internalMessages)
      .values({ channelId, senderId: req.profile!.id, body: bodyText })
      .returning();
    res.status(201).json({ message: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/comms/channels/:id/messages', err);
  }
});

opsRouter.post('/comms/announcements', requirePermission('announcements.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const title = cleanText(body.title, 180);
    const text = cleanText(body.body, 2500);
    if (!title || !text) {
      res.status(400).json({ error: 'Announcement title and body are required.' });
      return;
    }
    const [created] = await db
      .insert(announcements)
      .values({
        title,
        body: text,
        departmentId: parsePositiveInt(body.departmentId),
        priority: ['normal', 'important', 'urgent'].includes(String(body.priority))
          ? String(body.priority)
          : 'normal',
        authorId: req.profile!.id,
      })
      .returning();
    res.status(201).json({ announcement: created });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/comms/announcements', err);
  }
});

// --- 14. AUTOMATIONS ---
opsRouter.get('/automations', requirePermission('automations.view'), async (_req: AuthRequest, res: Response) => {
  try {
    const [rules, logs] = await Promise.all([
      db.select().from(automationRules).orderBy(automationRules.id),
      db.select().from(automationLogs).orderBy(desc(automationLogs.createdAt)).limit(50),
    ]);
    res.json({ rules, logs });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/automations', err);
  }
});

opsRouter.patch('/automations/:id', requirePermission('automations.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid rule ID.' });
      return;
    }
    const isEnabled = Boolean((req.body as Record<string, unknown>).isEnabled);
    const [updated] = await db
      .update(automationRules)
      .set({ isEnabled, updatedAt: new Date() })
      .where(eq(automationRules.id, id))
      .returning();
    await recordAuditLog({
      actor: req.profile,
      action: 'automation.rule_toggled',
      entityType: 'automation_rule',
      entityId: id,
      details: { isEnabled },
      ipAddress: req.ip,
    });
    res.json({ rule: updated });
  } catch (err) {
    handleRouteError(res, 'PATCH /api/ops/automations/:id', err);
  }
});

opsRouter.post('/automations/run-checks', requirePermission('automations.manage'), async (req: AuthRequest, res: Response) => {
  try {
    const result = await runScheduledAutomationChecks(req.profile!.id);
    await recordAuditLog({
      actor: req.profile,
      action: 'automation.checks_executed',
      entityType: 'system',
      details: result,
      ipAddress: req.ip,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    handleRouteError(res, 'POST /api/ops/automations/run-checks', err);
  }
});

// --- 15. CSV REPORTS & EXPORTS (Formula-injection hardened!) ---
opsRouter.get('/reports/export', requirePermission('reports.export'), async (req: AuthRequest, res: Response) => {
  try {
    const reportType = String(req.query.type || 'projects');
    let csv = '';
    let filename = `businesshub-${reportType}.csv`;

    if (reportType === 'revenue' || reportType === 'expenses') {
      if (!hasPermission(req.profile, 'finance.view')) {
        res.status(403).json({ error: 'Forbidden: Financial export permission required.' });
        return;
      }
      if (reportType === 'revenue') {
        const rows = await db.select().from(invoices).orderBy(desc(invoices.createdAt));
        csv = toCsv(
          ['Invoice Ref', 'Category', 'Description', 'Currency', 'Total', 'Paid', 'Status', 'Due Date'],
          rows.map((r) => [r.invoiceNumber, r.revenueCategory, r.serviceDescription, r.currency, r.totalAmount, r.paidAmount, r.status, r.dueDate])
        );
      } else {
        const rows = await db.select().from(expenses).orderBy(desc(expenses.expenseDate));
        csv = toCsv(
          ['Expense Ref', 'Category', 'Vendor', 'Description', 'Currency', 'Amount', 'Pass-Through', 'Status', 'Date'],
          rows.map((r) => [r.expenseRef, r.category, r.vendorName, r.description, r.currency, r.amount, r.isClientPassThrough ? 'Yes' : 'No', r.status, r.expenseDate])
        );
      }
    } else if (reportType === 'leads') {
      const rows = await db.select().from(crmLeads).orderBy(desc(crmLeads.createdAt));
      csv = toCsv(
        ['Ref', 'Contact', 'Company', 'Email', 'Service Interest', 'Est Value', 'Status', 'Next Follow-Up'],
        rows.map((r) => [r.leadRef, r.contactName, r.companyName, r.email, r.serviceInterest, r.estimatedValue, r.status, r.nextFollowUpDate])
      );
    } else if (reportType === 'contracts') {
      const rows = await db.select().from(contracts).orderBy(desc(contracts.createdAt));
      csv = toCsv(
        ['Ref', 'Title', 'Value', 'Currency', 'Status', 'Start Date', 'End Date', 'Renewal Status'],
        rows.map((r) => [r.contractRef, r.title, r.contractValue, r.currency, r.status, r.startDate, r.endDate, r.renewalStatus])
      );
    } else if (reportType === 'campaigns') {
      const rows = await db.select().from(adCampaigns).orderBy(desc(adCampaigns.createdAt));
      csv = toCsv(
        ['Ref', 'Campaign', 'Platform', 'Client Ad Budget', 'Mgmt Fee', 'Status', 'Client Approved', 'Authorized'],
        rows.map((r) => [r.campaignRef, r.name, r.platform, r.adBudget, r.managementFee, r.status, r.clientApproved ? 'Yes' : 'No', r.accountAuthorized ? 'Yes' : 'No'])
      );
    } else {
      const rows = await db.select().from(projects).orderBy(desc(projects.updatedAt));
      csv = toCsv(
        ['Ref', 'Name', 'Stage', 'Status', 'Progress %', 'Priority', 'Internal Status', 'Budget', 'Est Cost', 'Due Date'],
        rows.map((r) => [r.projectRef, r.name, r.stage, r.status, r.progressPct, r.priority, r.internalStatus, r.projectBudget, r.estimatedCost, r.expectedCompletionDate])
      );
    }

    await recordAuditLog({
      actor: req.profile,
      action: 'report.exported',
      entityType: 'report',
      entityId: reportType,
      ipAddress: req.ip,
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/reports/export', err);
  }
});

// Helper list of all client accounts for pickers in Ops UI
opsRouter.get('/clients-list', requireStaffOrAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({ id: profiles.id, fullName: profiles.fullName, email: profiles.email, companyName: profiles.companyName })
      .from(profiles)
      .where(eq(profiles.role, 'client'))
      .orderBy(desc(profiles.createdAt));
    res.json({ clients: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/ops/clients-list', err);
  }
});

