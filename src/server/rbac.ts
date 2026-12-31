import type { NextFunction, Response } from 'express';
import type { AuthRequest, ProfileRow } from '../middleware/auth.ts';

export type StaffRole =
  | 'owner'
  | 'administrator'
  | 'operations_manager'
  | 'department_manager'
  | 'project_manager'
  | 'web_developer'
  | 'designer'
  | 'social_media_manager'
  | 'advertising_specialist'
  | 'academic_editor'
  | 'research_assistant'
  | 'it_support_specialist'
  | 'finance_officer'
  | 'customer_support_officer'
  | 'contractor'
  | 'client';

export const ALL_STAFF_ROLES: StaffRole[] = [
  'owner',
  'administrator',
  'operations_manager',
  'department_manager',
  'project_manager',
  'web_developer',
  'designer',
  'social_media_manager',
  'advertising_specialist',
  'academic_editor',
  'research_assistant',
  'it_support_specialist',
  'finance_officer',
  'customer_support_officer',
  'contractor',
];

export type Permission =
  | 'control_center.view'
  | 'departments.view'
  | 'departments.manage'
  | 'team.view'
  | 'team.manage'
  | 'team.invite'
  | 'rbac.manage'
  | 'projects.view_all'
  | 'projects.view_assigned'
  | 'projects.manage'
  | 'projects.stage_transition'
  | 'tasks.view_all'
  | 'tasks.view_assigned'
  | 'tasks.manage'
  | 'crm.view'
  | 'crm.manage'
  | 'sales.view'
  | 'sales.manage'
  | 'campaigns.view'
  | 'campaigns.manage'
  | 'social.view'
  | 'social.manage'
  | 'creative.view'
  | 'creative.manage'
  | 'documents.view'
  | 'documents.manage'
  | 'applications.view'
  | 'applications.manage'
  | 'finance.view'
  | 'finance.manage'
  | 'invoices.manage'
  | 'payments.reconcile'
  | 'support.view'
  | 'support.manage'
  | 'knowledge.view'
  | 'knowledge.manage'
  | 'knowledge.view_restricted'
  | 'comms.internal'
  | 'announcements.manage'
  | 'automations.view'
  | 'automations.manage'
  | 'reports.view'
  | 'reports.export'
  | 'audit.view'
  | 'settings.manage'
  | 'ai.intelligence.view'
  | 'ai.assistant.use'
  | 'ai.analysis.manage'
  | 'ai.analysis.approve'
  | 'ai.content.use'
  | 'ai.seo.manage'
  | 'ai.leads.manage'
  | 'ai.proposals.manage'
  | 'ai.reports.manage'
  | 'ai.integrations.manage'
  | 'ai.admin.manage'
  | 'marketplace.manage'
  | 'marketplace.providers.verify'
  | 'intl_marketplace.manage';

const ALL_PERMISSIONS: Permission[] = [
  'control_center.view',
  'departments.view',
  'departments.manage',
  'team.view',
  'team.manage',
  'team.invite',
  'rbac.manage',
  'projects.view_all',
  'projects.view_assigned',
  'projects.manage',
  'projects.stage_transition',
  'tasks.view_all',
  'tasks.view_assigned',
  'tasks.manage',
  'crm.view',
  'crm.manage',
  'sales.view',
  'sales.manage',
  'campaigns.view',
  'campaigns.manage',
  'social.view',
  'social.manage',
  'creative.view',
  'creative.manage',
  'documents.view',
  'documents.manage',
  'applications.view',
  'applications.manage',
  'finance.view',
  'finance.manage',
  'invoices.manage',
  'payments.reconcile',
  'support.view',
  'support.manage',
  'knowledge.view',
  'knowledge.manage',
  'knowledge.view_restricted',
  'comms.internal',
  'announcements.manage',
  'automations.view',
  'automations.manage',
  'reports.view',
  'reports.export',
  'audit.view',
  'settings.manage',
  'ai.intelligence.view',
  'ai.assistant.use',
  'ai.analysis.manage',
  'ai.analysis.approve',
  'ai.content.use',
  'ai.seo.manage',
  'ai.leads.manage',
  'ai.proposals.manage',
  'ai.reports.manage',
  'ai.integrations.manage',
  'ai.admin.manage',
  'marketplace.manage',
  'marketplace.providers.verify',
  'intl_marketplace.manage',
];

export const ROLE_PERMISSION_MATRIX: Record<StaffRole, Permission[]> = {
  owner: [...ALL_PERMISSIONS],
  administrator: ALL_PERMISSIONS.filter((p) => p !== 'rbac.manage'),
  operations_manager: [
    'control_center.view',
    'departments.view',
    'departments.manage',
    'team.view',
    'projects.view_all',
    'projects.view_assigned',
    'projects.manage',
    'projects.stage_transition',
    'tasks.view_all',
    'tasks.view_assigned',
    'tasks.manage',
    'crm.view',
    'sales.view',
    'campaigns.view',
    'campaigns.manage',
    'social.view',
    'social.manage',
    'creative.view',
    'creative.manage',
    'documents.view',
    'documents.manage',
    'applications.view',
    'applications.manage',
    'support.view',
    'support.manage',
    'knowledge.view',
    'knowledge.manage',
    'knowledge.view_restricted',
    'comms.internal',
    'announcements.manage',
    'automations.view',
    'reports.view',
    'reports.export',
    'ai.intelligence.view',
    'ai.assistant.use',
    'ai.analysis.manage',
    'ai.analysis.approve',
    'ai.content.use',
    'ai.seo.manage',
    'ai.leads.manage',
    'ai.proposals.manage',
    'ai.reports.manage',
    'ai.integrations.manage',
    'marketplace.manage',
    'marketplace.providers.verify',
    'intl_marketplace.manage',
  ],
  department_manager: [
    'control_center.view',
    'departments.view',
    'team.view',
    'projects.view_all',
    'projects.view_assigned',
    'projects.stage_transition',
    'tasks.view_all',
    'tasks.view_assigned',
    'tasks.manage',
    'campaigns.view',
    'campaigns.manage',
    'social.view',
    'social.manage',
    'creative.view',
    'creative.manage',
    'documents.view',
    'documents.manage',
    'applications.view',
    'applications.manage',
    'support.view',
    'knowledge.view',
    'knowledge.view_restricted',
    'comms.internal',
    'announcements.manage',
    'reports.view',
    'ai.intelligence.view',
    'ai.assistant.use',
    'ai.analysis.manage',
    'ai.content.use',
    'ai.seo.manage',
    'ai.leads.manage',
    'ai.proposals.manage',
    'ai.reports.manage',
    'marketplace.manage',
    'intl_marketplace.manage',
  ],
  project_manager: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'projects.manage',
    'projects.stage_transition',
    'tasks.view_all',
    'tasks.view_assigned',
    'tasks.manage',
    'crm.view',
    'campaigns.view',
    'social.view',
    'creative.view',
    'creative.manage',
    'documents.view',
    'applications.view',
    'support.view',
    'knowledge.view',
    'comms.internal',
    'ai.assistant.use',
    'ai.analysis.manage',
    'ai.content.use',
    'ai.proposals.manage',
  ],
  finance_officer: [
    'control_center.view',
    'departments.view',
    'team.view',
    'finance.view',
    'finance.manage',
    'invoices.manage',
    'payments.reconcile',
    'sales.view',
    'knowledge.view',
    'knowledge.view_restricted',
    'comms.internal',
    'reports.view',
    'reports.export',
    'ai.intelligence.view',
    'ai.assistant.use',
    'ai.reports.manage',
  ],
  customer_support_officer: [
    'departments.view',
    'team.view',
    'crm.view',
    'crm.manage',
    'support.view',
    'support.manage',
    'projects.view_assigned',
    'knowledge.view',
    'comms.internal',
  ],
  web_developer: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'tasks.view_assigned',
    'tasks.manage',
    'knowledge.view',
    'comms.internal',
    'ai.assistant.use',
    'ai.content.use',
    'ai.seo.manage',
  ],
  designer: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'tasks.view_assigned',
    'tasks.manage',
    'creative.view',
    'creative.manage',
    'knowledge.view',
    'comms.internal',
    'ai.assistant.use',
    'ai.content.use',
  ],
  social_media_manager: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'tasks.view_assigned',
    'tasks.manage',
    'social.view',
    'social.manage',
    'campaigns.view',
    'creative.view',
    'knowledge.view',
    'comms.internal',
    'ai.assistant.use',
    'ai.content.use',
    'ai.seo.manage',
  ],
  advertising_specialist: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'tasks.view_assigned',
    'tasks.manage',
    'campaigns.view',
    'campaigns.manage',
    'social.view',
    'knowledge.view',
    'comms.internal',
    'ai.intelligence.view',
    'ai.assistant.use',
    'ai.content.use',
    'ai.seo.manage',
    'ai.integrations.manage',
  ],
  academic_editor: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'tasks.view_assigned',
    'tasks.manage',
    'documents.view',
    'documents.manage',
    'knowledge.view',
    'comms.internal',
  ],
  research_assistant: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'tasks.view_assigned',
    'tasks.manage',
    'documents.view',
    'documents.manage',
    'applications.view',
    'applications.manage',
    'knowledge.view',
    'comms.internal',
  ],
  it_support_specialist: [
    'departments.view',
    'team.view',
    'projects.view_assigned',
    'tasks.view_assigned',
    'tasks.manage',
    'support.view',
    'support.manage',
    'knowledge.view',
    'comms.internal',
  ],
  contractor: [
    'projects.view_assigned',
    'tasks.view_assigned',
    'comms.internal',
  ],
  client: [],
};

export const ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Owner / Super Administrator',
  administrator: 'Administrator',
  operations_manager: 'Operations Manager',
  department_manager: 'Department Manager',
  project_manager: 'Project Manager',
  web_developer: 'Web Developer',
  designer: 'Designer',
  social_media_manager: 'Social Media Manager',
  advertising_specialist: 'Advertising Specialist',
  academic_editor: 'Academic Editor',
  research_assistant: 'Research Assistant',
  it_support_specialist: 'IT Support Specialist',
  finance_officer: 'Finance Officer',
  customer_support_officer: 'Customer Support Officer',
  contractor: 'Contractor / Freelancer',
  client: 'Client',
};

export function resolveStaffRole(profile: ProfileRow): StaffRole {
  const sr = (profile.staffRole || '').toLowerCase() as StaffRole;
  if (sr && sr !== 'client' && sr in ROLE_PERMISSION_MATRIX) {
    return sr;
  }
  // Backward compatibility with Phase 2 profiles
  if (profile.role === 'admin') return 'owner';
  if (profile.role === 'staff') return 'project_manager';
  return 'client';
}

export function getEffectivePermissions(profile: ProfileRow): Permission[] {
  const resolved = resolveStaffRole(profile);
  const base = new Set<Permission>(ROLE_PERMISSION_MATRIX[resolved] ?? []);
  if (Array.isArray(profile.permissionsOverride)) {
    for (const raw of profile.permissionsOverride) {
      if (ALL_PERMISSIONS.includes(raw as Permission)) {
        base.add(raw as Permission);
      }
    }
  }
  return Array.from(base);
}

export function hasPermission(profile: ProfileRow | undefined, perm: Permission): boolean {
  if (!profile || !profile.isActive) return false;
  return getEffectivePermissions(profile).includes(perm);
}

export function isStaffOrAdmin(profile: ProfileRow | undefined): boolean {
  if (!profile || !profile.isActive) return false;
  return profile.role === 'admin' || profile.role === 'staff' || resolveStaffRole(profile) !== 'client';
}

export function requireStaffOrAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!isStaffOrAdmin(req.profile)) {
    res.status(403).json({ error: 'Forbidden: Internal agency workspace access required.' });
    return;
  }
  next();
}

export function requirePermission(...perms: Permission[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const profile = req.profile;
    if (!profile || !profile.isActive) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const ok = perms.some((p) => hasPermission(profile, p));
    if (!ok) {
      res.status(403).json({
        error: 'Forbidden: Your role does not have permission for this operation.',
      });
      return;
    }
    next();
  };
}
