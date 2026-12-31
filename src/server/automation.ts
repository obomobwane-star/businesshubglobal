import { and, eq, ne, sql } from 'drizzle-orm';
import { SERVICE_DIVISIONS } from '../data/servicesData.ts';
import { db } from '../db/index.ts';
import {
  automationLogs,
  automationRules,
  contracts,
  departments,
  internalChannels,
  notifications,
  profiles,
  projectTasks,
  projects,
  salesOpportunities,
} from '../db/schema.ts';
import { makeRef, notifyAdmins, notifyUser } from './helpers.ts';

export const DEFAULT_AUTOMATION_RULES = [
  {
    ruleKey: 'quotation_accepted',
    name: 'Quotation Accepted → Draft Contract Notice',
    description:
      'When a client accepts a quotation, notify administrators and log readiness to generate a formal contract draft.',
    triggerEvent: 'quotation.accepted',
    config: { notifyAdmins: true },
  },
  {
    ruleKey: 'contract_activated',
    name: 'Contract Activated → Kickoff Project & Tasks',
    description:
      'When a contract becomes active, automatically ensure a linked project exists, seed initial kickoff tasks, and notify the client.',
    triggerEvent: 'contract.activated',
    config: { createInitialTasks: true, defaultTasks: ['Kickoff brief & access checklist', 'Scope & milestone schedule confirmation', 'Initial production sprint setup'] },
  },
  {
    ruleKey: 'project_deadline_approaching',
    name: 'Approaching Project Deadline Alerts',
    description:
      'Notify project managers, assigned staff, and operations managers for active projects due within 7 days.',
    triggerEvent: 'schedule.project_deadlines',
    config: { daysThreshold: 7 },
  },
  {
    ruleKey: 'project_completed',
    name: 'Project Completed → Client Notice & Billing Prompt',
    description:
      'When a project transitions to completed, notify the client, record completion timestamp, and remind administrators to finalize invoicing and request feedback.',
    triggerEvent: 'project.completed',
    config: { notifyClient: true, notifyAdmins: true },
  },
  {
    ruleKey: 'contract_expiring_soon',
    name: 'Expiring Contract → Renewal Opportunity',
    description:
      'Scan active contracts ending within 30 days, alert account owners, and create a renewal opportunity in Sales Operations.',
    triggerEvent: 'schedule.contract_renewals',
    config: { daysThreshold: 30 },
  },
];

export async function ensureDefaultDepartmentsAndRules(): Promise<{
  departmentsSeeded: number;
  rulesSeeded: number;
  channelsSeeded: number;
}> {
  let departmentsSeeded = 0;
  for (let i = 0; i < SERVICE_DIVISIONS.length; i++) {
    const div = SERVICE_DIVISIONS[i]!;
    const existing = await db
      .select({ id: departments.id })
      .from(departments)
      .where(eq(departments.code, div.code));
    if (existing.length === 0) {
      await db
        .insert(departments)
        .values({
          code: div.code,
          slug: div.slug,
          name: div.name,
          description: div.tagline,
          isActive: true,
          sortOrder: i + 1,
        })
        .onConflictDoNothing();
      departmentsSeeded++;
    }
  }

  let rulesSeeded = 0;
  for (const rule of DEFAULT_AUTOMATION_RULES) {
    const existing = await db
      .select({ id: automationRules.id })
      .from(automationRules)
      .where(eq(automationRules.ruleKey, rule.ruleKey));
    if (existing.length === 0) {
      await db
        .insert(automationRules)
        .values({
          ruleKey: rule.ruleKey,
          name: rule.name,
          description: rule.description,
          triggerEvent: rule.triggerEvent,
          isEnabled: true,
          config: rule.config,
        })
        .onConflictDoNothing();
      rulesSeeded++;
    }
  }

  let channelsSeeded = 0;
  const existingGeneral = await db
    .select({ id: internalChannels.id })
    .from(internalChannels)
    .where(eq(internalChannels.name, 'Agency General'));
  if (existingGeneral.length === 0) {
    await db.insert(internalChannels).values([
      { name: 'Agency General', channelType: 'general' },
      { name: 'Operations & Delivery', channelType: 'department' },
    ]);
    channelsSeeded = 2;
  }

  return { departmentsSeeded, rulesSeeded, channelsSeeded };
}

async function isRuleEnabled(ruleKey: string): Promise<boolean> {
  const [rule] = await db
    .select({ isEnabled: automationRules.isEnabled })
    .from(automationRules)
    .where(eq(automationRules.ruleKey, ruleKey));
  return rule ? rule.isEnabled : true;
}

async function recordAutomationRun(params: {
  ruleKey: string;
  status: 'executed' | 'skipped' | 'failed';
  summary: string;
  entityType?: string;
  entityId?: string | number;
  actorId?: number | null;
}) {
  await db.insert(automationLogs).values({
    ruleKey: params.ruleKey,
    status: params.status,
    summary: params.summary,
    entityType: params.entityType ?? '',
    entityId: params.entityId !== undefined ? String(params.entityId) : '',
    actorId: params.actorId ?? null,
  });
  if (params.status === 'executed') {
    await db
      .update(automationRules)
      .set({
        runCount: sql`${automationRules.runCount} + 1`,
        lastRunAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(automationRules.ruleKey, params.ruleKey));
  }
}

export async function triggerQuotationAcceptedAutomation(params: {
  quotationId: number;
  quoteNumber: string;
  title: string;
  actorId?: number | null;
}): Promise<void> {
  const ruleKey = 'quotation_accepted';
  if (!(await isRuleEnabled(ruleKey))) return;

  try {
    await notifyAdmins({
      type: 'automation_quote_accepted',
      title: `Quote accepted: ${params.quoteNumber}`,
      body: `Action required: review "${params.title}" and convert to a draft contract & project.`,
      linkPath: '/admin/quotations',
    });
    await recordAutomationRun({
      ruleKey,
      status: 'executed',
      summary: `Notified administrators to prepare contract draft for ${params.quoteNumber}.`,
      entityType: 'quotation',
      entityId: params.quotationId,
      actorId: params.actorId,
    });
  } catch (err) {
    console.error('Automation quotation_accepted error:', err);
  }
}

export async function triggerContractActivatedAutomation(params: {
  contractId: number;
  actorId?: number | null;
}): Promise<void> {
  const ruleKey = 'contract_activated';
  if (!(await isRuleEnabled(ruleKey))) return;

  try {
    const [contract] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, params.contractId));
    if (!contract) return;

    const existingProjects = await db
      .select({ id: projects.id, managerId: projects.managerId })
      .from(projects)
      .where(eq(projects.contractId, contract.id));

    let projectId = existingProjects[0]?.id;
    let createdProject = false;
    if (!projectId) {
      const [newProj] = await db
        .insert(projects)
        .values({
          projectRef: makeRef('PRJ'),
          clientId: contract.clientId,
          companyId: contract.companyId,
          contractId: contract.id,
          departmentId: contract.departmentId,
          name: contract.title,
          description: contract.scopeOfWork,
          deliverables: contract.deliverables,
          projectBudget: contract.contractValue,
          revisionAllowance: contract.revisionLimit,
          stage: 'planning',
          status: 'planning',
          progressPct: 0,
        })
        .returning();
      projectId = newProj?.id;
      createdProject = true;
    }

    let createdTasksCount = 0;
    if (projectId) {
      const existingTasks = await db
        .select({ id: projectTasks.id })
        .from(projectTasks)
        .where(eq(projectTasks.projectId, projectId));
      if (existingTasks.length === 0) {
        const kickoffTitles = [
          'Kickoff brief & access checklist',
          'Confirm deliverables & milestone timeline',
          'Assign specialist team & production sprint',
        ];
        await db.insert(projectTasks).values(
          kickoffTitles.map((title) => ({
            projectId: projectId!,
            departmentId: contract.departmentId,
            title,
            description: `Auto-generated kickoff task for contract ${contract.contractRef}.`,
            status: 'todo',
            priority: 'high',
          }))
        );
        createdTasksCount = kickoffTitles.length;
      }
    }

    await notifyUser({
      recipientId: contract.clientId,
      type: 'contract_activated',
      title: `Contract ${contract.contractRef} is now active`,
      body: 'Your kickoff workspace and initial tasks are ready inside the portal.',
      linkPath: '/portal/projects',
    });

    await recordAutomationRun({
      ruleKey,
      status: 'executed',
      summary: `Activated ${contract.contractRef} (${createdProject ? 'created project' : 'linked existing project'}, ${createdTasksCount} kickoff tasks seeded).`,
      entityType: 'contract',
      entityId: contract.id,
      actorId: params.actorId,
    });
  } catch (err) {
    console.error('Automation contract_activated error:', err);
  }
}

export async function triggerProjectCompletedAutomation(params: {
  projectId: number;
  actorId?: number | null;
}): Promise<void> {
  const ruleKey = 'project_completed';
  if (!(await isRuleEnabled(ruleKey))) return;

  try {
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, params.projectId));
    if (!project) return;

    await notifyUser({
      recipientId: project.clientId,
      type: 'project_completed',
      title: `Project delivered: ${project.projectRef}`,
      body: `"${project.name}" is marked complete. Review deliverables and share your feedback in the portal.`,
      linkPath: '/portal/projects',
    });

    await notifyAdmins({
      type: 'automation_billing_prompt',
      title: `Billing & feedback check: ${project.projectRef}`,
      body: `"${project.name}" is complete. Confirm final invoicing and request client testimonial/feedback.`,
      linkPath: '/admin/finance',
    });

    await recordAutomationRun({
      ruleKey,
      status: 'executed',
      summary: `Sent completion & feedback prompt for ${project.projectRef}.`,
      entityType: 'project',
      entityId: project.id,
      actorId: params.actorId,
    });
  } catch (err) {
    console.error('Automation project_completed error:', err);
  }
}

export async function runScheduledAutomationChecks(actorId?: number | null): Promise<{
  deadlineAlertsSent: number;
  renewalOpportunitiesCreated: number;
}> {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const sevenDaysStr = new Date(today.getTime() + 7 * 86400000).toISOString().slice(0, 10);
  const thirtyDaysStr = new Date(today.getTime() + 30 * 86400000).toISOString().slice(0, 10);

  let deadlineAlertsSent = 0;
  let renewalOpportunitiesCreated = 0;

  if (await isRuleEnabled('project_deadline_approaching')) {
    const activeProjects = await db
      .select()
      .from(projects)
      .where(and(ne(projects.status, 'completed'), ne(projects.status, 'cancelled')));

    const opsManagers = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(sql`${profiles.staffRole} IN ('owner', 'administrator', 'operations_manager')`);

    for (const p of activeProjects) {
      if (
        p.expectedCompletionDate &&
        p.expectedCompletionDate >= todayStr &&
        p.expectedCompletionDate <= sevenDaysStr
      ) {
        const recipients = new Set<number>(opsManagers.map((m) => m.id));
        if (p.managerId) recipients.add(p.managerId);

        for (const recipientId of recipients) {
          await db.insert(notifications).values({
            recipientId,
            type: 'deadline_alert',
            title: `Deadline approaching: ${p.projectRef}`,
            body: `"${p.name}" is due on ${p.expectedCompletionDate}.`,
            linkPath: '/admin/projects-ops',
          });
          deadlineAlertsSent++;
        }
      }
    }

    await recordAutomationRun({
      ruleKey: 'project_deadline_approaching',
      status: 'executed',
      summary: `Scanned active projects due by ${sevenDaysStr}; sent ${deadlineAlertsSent} alert(s).`,
      entityType: 'schedule',
      entityId: todayStr,
      actorId,
    });
  }

  if (await isRuleEnabled('contract_expiring_soon')) {
    const activeContracts = await db
      .select()
      .from(contracts)
      .where(eq(contracts.status, 'active'));

    for (const c of activeContracts) {
      const targetDate = c.renewalDate || c.endDate;
      if (targetDate && targetDate >= todayStr && targetDate <= thirtyDaysStr) {
        const existingOpp = await db
          .select({ id: salesOpportunities.id })
          .from(salesOpportunities)
          .where(
            and(
              eq(salesOpportunities.contractId, c.id),
              eq(salesOpportunities.opportunityType, 'renewal')
            )
          );
        if (existingOpp.length === 0) {
          await db.insert(salesOpportunities).values({
            oppRef: makeRef('OPP'),
            clientId: c.clientId,
            contractId: c.id,
            departmentId: c.departmentId,
            opportunityType: 'renewal',
            title: `Renewal: ${c.title}`,
            recommendedServices: ['Contract renewal', 'Annual support SLA'],
            estimatedValue: c.contractValue,
            currency: c.currency,
            stage: 'identified',
            expectedCloseDate: targetDate,
            notes: `Auto-generated renewal opportunity for ${c.contractRef} ending ${targetDate}.`,
          });
          await db
            .update(contracts)
            .set({ renewalStatus: 'upcoming', updatedAt: new Date() })
            .where(eq(contracts.id, c.id));
          await notifyAdmins({
            type: 'contract_renewal_alert',
            title: `Contract renewal upcoming: ${c.contractRef}`,
            body: `"${c.title}" reaches renewal/end date on ${targetDate}. Renewal opportunity created.`,
            linkPath: '/admin/crm',
          });
          renewalOpportunitiesCreated++;
        }
      }
    }

    await recordAutomationRun({
      ruleKey: 'contract_expiring_soon',
      status: 'executed',
      summary: `Scanned contracts ending by ${thirtyDaysStr}; created ${renewalOpportunitiesCreated} renewal opportunity(ies).`,
      entityType: 'schedule',
      entityId: todayStr,
      actorId,
    });
  }

  return { deadlineAlertsSent, renewalOpportunitiesCreated };
}
