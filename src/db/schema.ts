import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. User Profiles (linked to Firebase Auth UID)
export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull().default(''),
    phone: text('phone').notNull().default(''),
    country: text('country').notNull().default(''),
    businessCategory: text('business_category').notNull().default(''),
    website: text('website').notNull().default(''),
    businessDescription: text('business_description').notNull().default(''),
    avatarUrl: text('avatar_url').notNull().default(''),
    contactPreference: text('contact_preference').notNull().default('email'),
    companyName: text('company_name').notNull().default(''),
    isIndividual: boolean('is_individual').notNull().default(false),
    role: text('role').notNull().default('client'), // 'client' | 'staff' | 'admin'
    staffRole: text('staff_role').notNull().default('client'), // owner | administrator | operations_manager | department_manager | project_manager | web_developer | designer | social_media_manager | advertising_specialist | academic_editor | research_assistant | it_support_specialist | finance_officer | customer_support_officer | contractor | client
    staffIdCode: text('staff_id_code').notNull().default(''),
    jobTitle: text('job_title').notNull().default(''),
    departmentId: integer('department_id'),
    skills: jsonb('skills').$type<string[]>().notNull().default([]),
    employmentType: text('employment_type').notNull().default('client'), // client | full_time | part_time | contractor
    permissionsOverride: jsonb('permissions_override').$type<string[]>().notNull().default([]),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('profiles_uid_idx').on(table.uid),
    index('profiles_role_idx').on(table.role),
    index('profiles_staff_role_idx').on(table.staffRole),
    index('profiles_email_idx').on(table.email),
    index('profiles_department_idx').on(table.departmentId),
  ]
);

// 2. Companies (multiple business profiles per account supported)
export const companies = pgTable(
  'companies',
  {
    id: serial('id').primaryKey(),
    ownerProfileId: integer('owner_profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    category: text('category').notNull().default(''),
    website: text('website').notNull().default(''),
    country: text('country').notNull().default(''),
    phone: text('phone').notNull().default(''),
    description: text('description').notNull().default(''),
    logoUrl: text('logo_url').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('companies_owner_idx').on(table.ownerProfileId)]
);

// 3. Company Members
export const companyMembers = pgTable(
  'company_members',
  {
    id: serial('id').primaryKey(),
    companyId: integer('company_id')
      .references(() => companies.id, { onDelete: 'cascade' })
      .notNull(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    memberRole: text('member_role').notNull().default('member'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('company_members_unique_idx').on(table.companyId, table.profileId)]
);

// 4. Service Categories (18 Divisions A–R)
export const serviceCategories = pgTable('service_categories', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  cluster: text('cluster').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

// 5. Individual Services
export const services = pgTable(
  'services',
  {
    id: serial('id').primaryKey(),
    categoryId: integer('category_id')
      .references(() => serviceCategories.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    summary: text('summary').notNull().default(''),
    typicalDuration: text('typical_duration').notNull().default(''),
    pricingModel: text('pricing_model').notNull().default('Custom Quote'),
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [index('services_category_idx').on(table.categoryId)]
);

// 6. Service Packages
export const servicePackages = pgTable('service_packages', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  audience: text('audience').notNull().default(''),
  description: text('description').notNull().default(''),
  billingModel: text('billing_model').notNull().default('one-time'), // one-time | monthly | annual | enterprise
  priceAmount: numeric('price_amount', { precision: 12, scale: 2 }),
  currency: text('currency').notNull().default('USD'),
  durationLabel: text('duration_label').notNull().default(''),
  includedServices: jsonb('included_services').$type<string[]>().notNull().default([]),
  deliverables: jsonb('deliverables').$type<string[]>().notNull().default([]),
  revisionAllowance: integer('revision_allowance').notNull().default(2),
  supportLevel: text('support_level').notNull().default('Standard business hours'),
  renewalTerms: text('renewal_terms').notNull().default('Manual renewal'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 7. Service Requests
export const serviceRequests = pgTable(
  'service_requests',
  {
    id: serial('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
    serviceCategoryId: integer('service_category_id').references(() => serviceCategories.id, {
      onDelete: 'set null',
    }),
    serviceId: integer('service_id').references(() => services.id, { onDelete: 'set null' }),
    divisionName: text('division_name').notNull().default(''),
    serviceName: text('service_name').notNull().default(''),
    businessName: text('business_name').notNull().default(''),
    description: text('description').notNull(),
    objectives: text('objectives').notNull().default(''),
    budgetRange: text('budget_range').notNull().default(''),
    preferredDeadline: text('preferred_deadline').notNull().default(''),
    requiredDeliverables: text('required_deliverables').notNull().default(''),
    additionalRequirements: text('additional_requirements').notNull().default(''),
    status: text('status').notNull().default('submitted'),
    adminNotes: text('admin_notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('service_requests_client_idx').on(table.clientId),
    index('service_requests_status_idx').on(table.status),
  ]
);

// 8. Quotations & Proposals
export const quotations = pgTable(
  'quotations',
  {
    id: serial('id').primaryKey(),
    quoteNumber: text('quote_number').notNull().unique(),
    serviceRequestId: integer('service_request_id').references(() => serviceRequests.id, {
      onDelete: 'set null',
    }),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
    createdBy: integer('created_by')
      .references(() => profiles.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    scope: text('scope').notNull().default(''),
    deliverables: text('deliverables').notNull().default(''),
    serviceFee: numeric('service_fee', { precision: 12, scale: 2 }).notNull().default('0'),
    thirdPartyExpenses: numeric('third_party_expenses', { precision: 12, scale: 2 })
      .notNull()
      .default('0'),
    adBudget: numeric('ad_budget', { precision: 12, scale: 2 }).notNull().default('0'),
    taxAmount: numeric('tax_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    currency: text('currency').notNull().default('USD'),
    durationLabel: text('duration_label').notNull().default(''),
    paymentTerms: text('payment_terms').notNull().default('50% deposit, 50% on delivery'),
    validUntil: text('valid_until').notNull().default(''),
    additionalConditions: text('additional_conditions').notNull().default(''),
    status: text('status').notNull().default('sent'), // draft | sent | accepted | modifications_requested | rejected | converted
    clientResponseNote: text('client_response_note').notNull().default(''),
    respondedAt: timestamp('responded_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('quotations_client_idx').on(table.clientId),
    index('quotations_status_idx').on(table.status),
  ]
);

// 9. Quotation Line Items
export const quotationItems = pgTable(
  'quotation_items',
  {
    id: serial('id').primaryKey(),
    quotationId: integer('quotation_id')
      .references(() => quotations.id, { onDelete: 'cascade' })
      .notNull(),
    description: text('description').notNull(),
    quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull().default('1'),
    unitPrice: numeric('unit_price', { precision: 12, scale: 2 }).notNull().default('0'),
    lineTotal: numeric('line_total', { precision: 12, scale: 2 }).notNull().default('0'),
  },
  (table) => [index('quotation_items_quote_idx').on(table.quotationId)]
);

// 10. Contracts
export const contracts = pgTable(
  'contracts',
  {
    id: serial('id').primaryKey(),
    contractRef: text('contract_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
    quotationId: integer('quotation_id').references(() => quotations.id, { onDelete: 'set null' }),
    servicePackageId: integer('service_package_id').references(() => servicePackages.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    scopeOfWork: text('scope_of_work').notNull().default(''),
    deliverables: text('deliverables').notNull().default(''),
    startDate: text('start_date').notNull().default(''),
    endDate: text('end_date').notNull().default(''),
    durationLabel: text('duration_label').notNull().default(''),
    contractValue: numeric('contract_value', { precision: 12, scale: 2 }).notNull().default('0'),
    currency: text('currency').notNull().default('USD'),
    paymentSchedule: text('payment_schedule').notNull().default(''),
    revisionLimit: integer('revision_limit').notNull().default(2),
    responsibilities: text('responsibilities').notNull().default(''),
    maintenanceConditions: text('maintenance_conditions').notNull().default(''),
    cancellationTerms: text('cancellation_terms').notNull().default(''),
    additionalTerms: text('additional_terms').notNull().default(''),
    status: text('status').notNull().default('pending_review'), // draft | pending_review | awaiting_signature | active | paused | completed | expired | cancelled
    clientChangeNote: text('client_change_note').notNull().default(''),
    signedByName: text('signed_by_name').notNull().default(''),
    signatureMethod: text('signature_method').notNull().default(''),
    signedAt: timestamp('signed_at'),
    departmentId: integer('department_id'),
    renewalDate: text('renewal_date').notNull().default(''),
    renewalStatus: text('renewal_status').notNull().default('none'), // none | upcoming | renewal_requested | renewed | declining
    autoRemind: boolean('auto_remind').notNull().default(true),
    extensionRequestedAt: timestamp('extension_requested_at'),
    extensionNotes: text('extension_notes').notNull().default(''),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('contracts_client_idx').on(table.clientId),
    index('contracts_status_idx').on(table.status),
    index('contracts_department_idx').on(table.departmentId),
  ]
);

// 11. Projects
export const projects = pgTable(
  'projects',
  {
    id: serial('id').primaryKey(),
    projectRef: text('project_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
    managerId: integer('manager_id').references(() => profiles.id, { onDelete: 'set null' }),
    quotationId: integer('quotation_id').references(() => quotations.id, { onDelete: 'set null' }),
    contractId: integer('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    serviceCategory: text('service_category').notNull().default(''),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    objectives: text('objectives').notNull().default(''),
    deliverables: text('deliverables').notNull().default(''),
    startDate: text('start_date').notNull().default(''),
    expectedCompletionDate: text('expected_completion_date').notNull().default(''),
    progressPct: integer('progress_pct').notNull().default(0),
    status: text('status').notNull().default('awaiting_start'),
    stage: text('stage').notNull().default('new_contract'), // 13 Phase 3 operational stages
    departmentId: integer('department_id'),
    priority: text('priority').notNull().default('medium'), // low | medium | high | critical
    projectBudget: numeric('project_budget', { precision: 12, scale: 2 }).notNull().default('0'),
    estimatedCost: numeric('estimated_cost', { precision: 12, scale: 2 }).notNull().default('0'),
    approvalRequired: boolean('approval_required').notNull().default(false),
    clientFeedbackSummary: text('client_feedback_summary').notNull().default(''),
    revisionAllowance: integer('revision_allowance').notNull().default(2),
    internalStatus: text('internal_status').notNull().default('on_track'), // on_track | at_risk | delayed | blocked
    internalNotes: text('internal_notes').notNull().default(''),
    workloadScore: integer('workload_score').notNull().default(1),
    completionNotes: text('completion_notes').notNull().default(''),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('projects_client_idx').on(table.clientId),
    index('projects_manager_idx').on(table.managerId),
    index('projects_status_idx').on(table.status),
    index('projects_stage_idx').on(table.stage),
    index('projects_department_idx').on(table.departmentId),
  ]
);

// 12. Project Members
export const projectMembers = pgTable(
  'project_members',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull().default('member'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('project_members_unique_idx').on(table.projectId, table.profileId)]
);

// 13. Project Milestones
export const projectMilestones = pgTable(
  'project_milestones',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    dueDate: text('due_date').notNull().default(''),
    status: text('status').notNull().default('pending'), // pending | in_progress | completed
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('project_milestones_project_idx').on(table.projectId)]
);

// 14. Project Tasks
export const projectTasks = pgTable(
  'project_tasks',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    milestoneId: integer('milestone_id').references(() => projectMilestones.id, {
      onDelete: 'set null',
    }),
    assignedTo: integer('assigned_to').references(() => profiles.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    departmentId: integer('department_id'),
    priority: text('priority').notNull().default('medium'), // low | medium | high | urgent
    status: text('status').notNull().default('todo'), // backlog | todo | in_progress | waiting | under_review | revision_required | completed | cancelled | done | review
    startDate: text('start_date').notNull().default(''),
    dueDate: text('due_date').notNull().default(''),
    estimatedHours: numeric('estimated_hours', { precision: 8, scale: 2 }).notNull().default('0'),
    actualHours: numeric('actual_hours', { precision: 8, scale: 2 }).notNull().default('0'),
    dependencies: jsonb('dependencies').$type<number[]>().notNull().default([]),
    checklist: jsonb('checklist')
      .$type<Array<{ id: string; label: string; done: boolean }>>()
      .notNull()
      .default([]),
    completionNotes: text('completion_notes').notNull().default(''),
    updatedBy: integer('updated_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('project_tasks_project_idx').on(table.projectId),
    index('project_tasks_assignee_idx').on(table.assignedTo),
    index('project_tasks_status_idx').on(table.status),
  ]
);

// 15. Private Project Files
export const projectFiles = pgTable(
  'project_files',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    serviceRequestId: integer('service_request_id').references(() => serviceRequests.id, {
      onDelete: 'set null',
    }),
    contractId: integer('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    uploadedBy: integer('uploaded_by')
      .references(() => profiles.id, { onDelete: 'set null' }),
    category: text('category').notNull().default('other'), // client_asset | brief | deliverable | preview | report | contract_doc | other
    originalName: text('original_name').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    visibility: text('visibility').notNull().default('client_and_team'), // client_and_team | internal_only
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('project_files_client_idx').on(table.clientId),
    index('project_files_project_idx').on(table.projectId),
  ]
);

// 16. Contract Documents
export const contractDocuments = pgTable(
  'contract_documents',
  {
    id: serial('id').primaryKey(),
    contractId: integer('contract_id')
      .references(() => contracts.id, { onDelete: 'cascade' })
      .notNull(),
    fileId: integer('file_id')
      .references(() => projectFiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('contract_documents_contract_idx').on(table.contractId)]
);

// 17. Revision & Scope Change Requests
export const revisionRequests = pgTable(
  'revision_requests',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    deliverableRef: text('deliverable_ref').notNull(),
    description: text('description').notNull(),
    isChangeRequest: boolean('is_change_request').notNull().default(false),
    status: text('status').notNull().default('submitted'),
    adminResponse: text('admin_response').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('revision_requests_project_idx').on(table.projectId),
    index('revision_requests_client_idx').on(table.clientId),
  ]
);

// 18. Conversations
export const conversations = pgTable(
  'conversations',
  {
    id: serial('id').primaryKey(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    contractId: integer('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    type: text('type').notNull().default('support'), // project | contract | support
    status: text('status').notNull().default('open'),
    lastMessageAt: timestamp('last_message_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('conversations_client_idx').on(table.clientId),
    index('conversations_project_idx').on(table.projectId),
  ]
);

// 19. Conversation Members
export const conversationMembers = pgTable(
  'conversation_members',
  {
    id: serial('id').primaryKey(),
    conversationId: integer('conversation_id')
      .references(() => conversations.id, { onDelete: 'cascade' })
      .notNull(),
    profileId: integer('profile_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    lastReadAt: timestamp('last_read_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('conversation_members_unique_idx').on(table.conversationId, table.profileId),
  ]
);

// 20. Messages
export const messages = pgTable(
  'messages',
  {
    id: serial('id').primaryKey(),
    conversationId: integer('conversation_id')
      .references(() => conversations.id, { onDelete: 'cascade' })
      .notNull(),
    senderId: integer('sender_id')
      .references(() => profiles.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    attachmentFileId: integer('attachment_file_id').references(() => projectFiles.id, {
      onDelete: 'set null',
    }),
    isInternalNote: boolean('is_internal_note').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('messages_conversation_idx').on(table.conversationId)]
);

// 21. Invoices
export const invoices = pgTable(
  'invoices',
  {
    id: serial('id').primaryKey(),
    invoiceNumber: text('invoice_number').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    companyId: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
    contractId: integer('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    serviceDescription: text('service_description').notNull(),
    subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull().default('0'),
    taxAmount: numeric('tax_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    paidAmount: numeric('paid_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    currency: text('currency').notNull().default('USD'),
    dueDate: text('due_date').notNull().default(''),
    paymentTerms: text('payment_terms').notNull().default('Due within 14 days'),
    paymentInstructions: text('payment_instructions').notNull().default('Bank transfer or verified M-Pesa paybill (configure in platform settings).'),
    status: text('status').notNull().default('issued'), // draft | issued | awaiting_payment | partially_paid | paid | overdue | cancelled | refunded
    departmentId: integer('department_id'),
    revenueCategory: text('revenue_category').notNull().default('service_fee'), // service_fee | retainer | third_party_pass_through | ad_spend_funds
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('invoices_client_idx').on(table.clientId),
    index('invoices_status_idx').on(table.status),
    index('invoices_department_idx').on(table.departmentId),
  ]
);

// 22. Invoice Items
export const invoiceItems = pgTable(
  'invoice_items',
  {
    id: serial('id').primaryKey(),
    invoiceId: integer('invoice_id')
      .references(() => invoices.id, { onDelete: 'cascade' })
      .notNull(),
    description: text('description').notNull(),
    quantity: numeric('quantity', { precision: 10, scale: 2 }).notNull().default('1'),
    unitPrice: numeric('unit_price', { precision: 12, scale: 2 }).notNull().default('0'),
    lineTotal: numeric('line_total', { precision: 12, scale: 2 }).notNull().default('0'),
  },
  (table) => [index('invoice_items_invoice_idx').on(table.invoiceId)]
);

// 23. Payments (always require verification / reconciliation — never auto-mark paid!)
export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    invoiceId: integer('invoice_id')
      .references(() => invoices.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('USD'),
    method: text('method').notNull().default('bank_transfer'), // mpesa | bank_transfer | card | other
    externalReference: text('external_reference').notNull().default(''),
    clientNotes: text('client_notes').notNull().default(''),
    status: text('status').notNull().default('pending_verification'), // pending_verification | verified | rejected
    verifiedBy: integer('verified_by').references(() => profiles.id, { onDelete: 'set null' }),
    verifiedAt: timestamp('verified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('payments_invoice_idx').on(table.invoiceId),
    index('payments_client_idx').on(table.clientId),
  ]
);

// 24. Subscriptions
export const subscriptions = pgTable(
  'subscriptions',
  {
    id: serial('id').primaryKey(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    servicePackageId: integer('service_package_id')
      .references(() => servicePackages.id, { onDelete: 'restrict' })
      .notNull(),
    contractId: integer('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('requested'), // requested | active | upgrade_requested | cancellation_requested | paused | cancelled
    billingCycle: text('billing_cycle').notNull().default('monthly'),
    agreedPrice: numeric('agreed_price', { precision: 12, scale: 2 }),
    currency: text('currency').notNull().default('USD'),
    nextRenewalDate: text('next_renewal_date').notNull().default(''),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('subscriptions_client_idx').on(table.clientId)]
);

// 25. Notifications
export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    recipientId: integer('recipient_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    linkPath: text('link_path').notNull().default('/portal'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_recipient_idx').on(table.recipientId)]
);

// 26. Staff Assignments
export const staffAssignments = pgTable(
  'staff_assignments',
  {
    id: serial('id').primaryKey(),
    staffId: integer('staff_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'cascade' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    assignedBy: integer('assigned_by').references(() => profiles.id, { onDelete: 'set null' }),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('staff_assignments_staff_idx').on(table.staffId),
    index('staff_assignments_project_idx').on(table.projectId),
  ]
);

// 27. Audit Logs
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email').notNull().default(''),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull().default(''),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text('ip_address').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_logs_created_idx').on(table.createdAt)]
);

// 28. Platform Settings
export const platformSettings = pgTable('platform_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: integer('updated_by').references(() => profiles.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 29. Public Phase 1 Inquiries (now persistently stored in PostgreSQL!)
export const publicInquiries = pgTable(
  'public_inquiries',
  {
    id: serial('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    type: text('type').notNull().default('service_quote'),
    clientName: text('client_name').notNull(),
    companyName: text('company_name').notNull().default(''),
    email: text('email').notNull(),
    phone: text('phone').notNull().default(''),
    serviceCategory: text('service_category').notNull().default(''),
    specificService: text('specific_service').notNull().default(''),
    contractModel: text('contract_model').notNull().default(''),
    budgetRange: text('budget_range').notNull().default(''),
    preferredTimeline: text('preferred_timeline').notNull().default(''),
    projectDescription: text('project_description').notNull(),
    additionalRequirements: text('additional_requirements').notNull().default(''),
    status: text('status').notNull().default('new'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('public_inquiries_created_idx').on(table.createdAt)]
);

// ============================================================================
// PHASE 3: ENTERPRISE OPERATIONS, AGENCY MANAGEMENT & ADMIN CONTROL CENTER
// ============================================================================

// 30. Departments (Divisions A–R + future expandable departments)
export const departments = pgTable(
  'departments',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    headProfileId: integer('head_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    monthlyTargetRevenue: numeric('monthly_target_revenue', { precision: 12, scale: 2 })
      .notNull()
      .default('0'),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('departments_active_idx').on(table.isActive)]
);

// 31. Staff Invitations (token stored ONLY as SHA-256 hash)
export const staffInvitations = pgTable(
  'staff_invitations',
  {
    id: serial('id').primaryKey(),
    tokenHash: text('token_hash').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull().default(''),
    staffRole: text('staff_role').notNull().default('web_developer'),
    jobTitle: text('job_title').notNull().default(''),
    departmentId: integer('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    employmentType: text('employment_type').notNull().default('full_time'), // full_time | part_time | contractor
    invitedBy: integer('invited_by').references(() => profiles.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('pending'), // pending | accepted | revoked | expired
    expiresAt: timestamp('expires_at').notNull(),
    acceptedAt: timestamp('accepted_at'),
    acceptedByProfileId: integer('accepted_by_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('staff_invitations_email_idx').on(table.email),
    index('staff_invitations_status_idx').on(table.status),
  ]
);

// 32. Task Comments & Activity
export const taskComments = pgTable(
  'task_comments',
  {
    id: serial('id').primaryKey(),
    taskId: integer('task_id')
      .references(() => projectTasks.id, { onDelete: 'cascade' })
      .notNull(),
    authorId: integer('author_id').references(() => profiles.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('task_comments_task_idx').on(table.taskId)]
);

// 33. CRM Leads & Sales Pipeline
export const crmLeads = pgTable(
  'crm_leads',
  {
    id: serial('id').primaryKey(),
    leadRef: text('lead_ref').notNull().unique(),
    contactName: text('contact_name').notNull(),
    companyName: text('company_name').notNull().default(''),
    email: text('email').notNull(),
    phone: text('phone').notNull().default(''),
    source: text('source').notNull().default('website'),
    serviceInterest: text('service_interest').notNull().default(''),
    departmentId: integer('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    estimatedValue: numeric('estimated_value', { precision: 12, scale: 2 }).notNull().default('0'),
    currency: text('currency').notNull().default('USD'),
    assignedTo: integer('assigned_to').references(() => profiles.id, { onDelete: 'set null' }),
    nextFollowUpDate: text('next_follow_up_date').notNull().default(''),
    consultationDate: text('consultation_date').notNull().default(''),
    segment: text('segment').notNull().default('sme'), // startup | sme | institutional | enterprise | individual
    status: text('status').notNull().default('new_lead'), // new_lead | contacted | consultation_scheduled | qualified | proposal_sent | negotiation | won | lost | follow_up_required
    notes: text('notes').notNull().default(''),
    convertedClientId: integer('converted_client_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    convertedContractId: integer('converted_contract_id').references(() => contracts.id, {
      onDelete: 'set null',
    }),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('crm_leads_status_idx').on(table.status),
    index('crm_leads_assigned_idx').on(table.assignedTo),
  ]
);

// 34. Sales Opportunities (Renewals, Extensions, Upsells, Cross-sells)
export const salesOpportunities = pgTable(
  'sales_opportunities',
  {
    id: serial('id').primaryKey(),
    oppRef: text('opp_ref').notNull().unique(),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    contractId: integer('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    departmentId: integer('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    opportunityType: text('opportunity_type').notNull().default('upsell'), // renewal | extension | upsell | cross_sell | new_business
    title: text('title').notNull(),
    recommendedServices: jsonb('recommended_services').$type<string[]>().notNull().default([]),
    estimatedValue: numeric('estimated_value', { precision: 12, scale: 2 }).notNull().default('0'),
    currency: text('currency').notNull().default('USD'),
    stage: text('stage').notNull().default('identified'), // identified | proposal_sent | negotiation | won | lost
    expectedCloseDate: text('expected_close_date').notNull().default(''),
    assignedTo: integer('assigned_to').references(() => profiles.id, { onDelete: 'set null' }),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('sales_opps_client_idx').on(table.clientId),
    index('sales_opps_stage_idx').on(table.stage),
  ]
);

// 35. Advertising Campaign Operations (Ad Spend separated from Management Fee!)
export const adCampaigns = pgTable(
  'ad_campaigns',
  {
    id: serial('id').primaryKey(),
    campaignRef: text('campaign_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    assignedTo: integer('assigned_to').references(() => profiles.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    platform: text('platform').notNull().default('facebook'), // facebook | instagram | tiktok | google_ads | youtube_ads
    objective: text('objective').notNull().default(''),
    targetAudience: text('target_audience').notNull().default(''),
    geoTarget: text('geo_target').notNull().default(''),
    startDate: text('start_date').notNull().default(''),
    endDate: text('end_date').notNull().default(''),
    adBudget: numeric('ad_budget', { precision: 12, scale: 2 }).notNull().default('0'), // client ad spend — NOT company revenue
    managementFee: numeric('management_fee', { precision: 12, scale: 2 }).notNull().default('0'), // BusinessHub fee
    currency: text('currency').notNull().default('USD'),
    status: text('status').notNull().default('planning'), // planning | pending_creative | pending_client_approval | ready_to_launch | active | paused | completed
    creativeApprovalStatus: text('creative_approval_status').notNull().default('pending'), // pending | internal_approved | client_approved | revisions_requested
    clientApproved: boolean('client_approved').notNull().default(false),
    accountAuthorized: boolean('account_authorized').notNull().default(false),
    oauthConnected: boolean('oauth_connected').notNull().default(false),
    landingPageUrl: text('landing_page_url').notNull().default(''),
    trackingConfig: text('tracking_config').notNull().default(''),
    creativeAssets: jsonb('creative_assets').$type<string[]>().notNull().default([]),
    launchChecklist: jsonb('launch_checklist')
      .$type<Array<{ id: string; label: string; done: boolean }>>()
      .notNull()
      .default([]),
    verifiedMetrics: jsonb('verified_metrics')
      .$type<{
        dataSource?: string;
        asOfDate?: string;
        spendToDate?: number | null;
        impressions?: number | null;
        clicks?: number | null;
        conversions?: number | null;
        notes?: string;
      }>()
      .notNull()
      .default({}),
    optimizationNotes: text('optimization_notes').notNull().default(''),
    reportSummary: text('report_summary').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('ad_campaigns_client_idx').on(table.clientId),
    index('ad_campaigns_status_idx').on(table.status),
  ]
);

// 36. Social Media Accounts (Strictly NO passwords stored)
export const socialAccounts = pgTable(
  'social_accounts',
  {
    id: serial('id').primaryKey(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    platform: text('platform').notNull(), // facebook | instagram | tiktok | linkedin | youtube
    handle: text('handle').notNull(),
    accountUrl: text('account_url').notNull().default(''),
    connectionStatus: text('connection_status').notNull().default('manual_workflow'), // manual_workflow | oauth_pending | oauth_connected | disconnected
    oauthProvider: text('oauth_provider').notNull().default(''),
    ownerConfirmed: boolean('owner_confirmed').notNull().default(false),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('social_accounts_client_idx').on(table.clientId)]
);

// 37. Social Media Posts & Content Calendar
export const socialPosts = pgTable(
  'social_posts',
  {
    id: serial('id').primaryKey(),
    accountId: integer('account_id').references(() => socialAccounts.id, { onDelete: 'set null' }),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    campaignId: integer('campaign_id').references(() => adCampaigns.id, { onDelete: 'set null' }),
    assignedTo: integer('assigned_to').references(() => profiles.id, { onDelete: 'set null' }),
    platform: text('platform').notNull().default('instagram'),
    title: text('title').notNull(),
    caption: text('caption').notNull().default(''),
    hashtags: text('hashtags').notNull().default(''),
    assetUrl: text('asset_url').notNull().default(''),
    scheduledFor: text('scheduled_for').notNull().default(''),
    approvalStatus: text('approval_status').notNull().default('draft'), // draft | internal_review | client_approval_pending | approved | revision_requested
    publishingStatus: text('publishing_status').notNull().default('planned'), // planned | scheduled | published | cancelled
    performanceNotes: text('performance_notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('social_posts_client_idx').on(table.clientId),
    index('social_posts_scheduled_idx').on(table.scheduledFor),
  ]
);

// 38. Creative Studio Deliverables
export const creativeDeliverables = pgTable(
  'creative_deliverables',
  {
    id: serial('id').primaryKey(),
    refCode: text('ref_code').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    assignedTo: integer('assigned_to').references(() => profiles.id, { onDelete: 'set null' }),
    deliverableType: text('deliverable_type').notNull().default('branding'), // website_design | logo | branding | social_creative | ad_poster | video_editing | product_photo | company_profile | presentation | marketing_material
    title: text('title').notNull(),
    creativeBrief: text('creative_brief').notNull().default(''),
    version: integer('version').notNull().default(1),
    draftUrl: text('draft_url').notNull().default(''),
    fileId: integer('file_id').references(() => projectFiles.id, { onDelete: 'set null' }),
    versionHistory: jsonb('version_history')
      .$type<Array<{ version: number; url: string; note: string; uploadedAt: string }>>()
      .notNull()
      .default([]),
    internalReviewStatus: text('internal_review_status').notNull().default('in_production'), // in_production | under_review | approved | revisions_needed
    clientApprovalStatus: text('client_approval_status').notNull().default('pending'), // pending | approved | revision_requested
    revisionNotes: text('revision_notes').notNull().default(''),
    deliveryStatus: text('delivery_status').notNull().default('draft'), // draft | review | final_ready | delivered
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('creative_deliverables_client_idx').on(table.clientId)]
);

// 39. Academic & Professional Document Operations
export const documentOrders = pgTable(
  'document_orders',
  {
    id: serial('id').primaryKey(),
    orderRef: text('order_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    assignedEditorId: integer('assigned_editor_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    serviceType: text('service_type').notNull().default('editing'), // editing | proofreading | referencing | formatting | research_support | business_report | cv_preparation | professional_doc | presentation
    title: text('title').notNull(),
    instructions: text('instructions').notNull().default(''),
    confidentialityLevel: text('confidentiality_level').notNull().default('confidential'), // standard | confidential | restricted
    integrityConfirmed: boolean('integrity_confirmed').notNull().default(true),
    version: integer('version').notNull().default(1),
    fileId: integer('file_id').references(() => projectFiles.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('intake'), // intake | assigned | editing | quality_review | client_revision | delivered | completed
    dueDate: text('due_date').notNull().default(''),
    completionNotes: text('completion_notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('document_orders_client_idx').on(table.clientId)]
);

// 40. Online Application Assistance Operations (Strictly NO official portal passwords)
export const applicationAssistRecords = pgTable(
  'application_assist_records',
  {
    id: serial('id').primaryKey(),
    appRef: text('app_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    assignedSpecialistId: integer('assigned_specialist_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    applicationType: text('application_type').notNull().default('job_application'), // job_application | university | scholarship | business_registration | government_portal | tender | supplier_registration | visa_prep | online_form
    portalName: text('portal_name').notNull().default(''),
    title: text('title').notNull(),
    deadline: text('deadline').notNull().default(''),
    checklist: jsonb('checklist')
      .$type<Array<{ id: string; label: string; done: boolean }>>()
      .notNull()
      .default([]),
    reviewStatus: text('review_status').notNull().default('intake'), // intake | docs_collecting | ready_for_review | client_confirmed | submitted | completed
    clientConfirmed: boolean('client_confirmed').notNull().default(false),
    clientSupervised: boolean('client_supervised').notNull().default(true),
    submissionStatus: text('submission_status').notNull().default('not_submitted'), // not_submitted | pending_client_action | submitted | confirmed
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('application_assist_client_idx').on(table.clientId)]
);

// 41. Expenses & Project Cost Ledger
export const expenses = pgTable(
  'expenses',
  {
    id: serial('id').primaryKey(),
    expenseRef: text('expense_ref').notNull().unique(),
    category: text('category').notNull().default('operating'), // operating | staff_cost | contractor_payment | third_party_cost | ad_spend_pass_through | software_tools | refund
    departmentId: integer('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    payeeProfileId: integer('payee_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    vendorName: text('vendor_name').notNull().default(''),
    description: text('description').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('USD'),
    expenseDate: text('expense_date').notNull(),
    status: text('status').notNull().default('pending'), // pending | approved | paid | rejected
    isClientPassThrough: boolean('is_client_pass_through').notNull().default(false),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    approvedBy: integer('approved_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('expenses_category_idx').on(table.category),
    index('expenses_date_idx').on(table.expenseDate),
    index('expenses_project_idx').on(table.projectId),
  ]
);

// 42. Support Tickets
export const supportTickets = pgTable(
  'support_tickets',
  {
    id: serial('id').primaryKey(),
    ticketRef: text('ticket_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    departmentId: integer('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    assignedTo: integer('assigned_to').references(() => profiles.id, { onDelete: 'set null' }),
    category: text('category').notNull().default('general'), // general | technical | billing | contract | project | urgent
    priority: text('priority').notNull().default('medium'), // low | medium | high | urgent
    subject: text('subject').notNull(),
    description: text('description').notNull(),
    status: text('status').notNull().default('open'), // open | assigned | in_progress | awaiting_client | escalated | resolved | closed
    firstRespondedAt: timestamp('first_responded_at'),
    escalatedAt: timestamp('escalated_at'),
    resolvedAt: timestamp('resolved_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('support_tickets_client_idx').on(table.clientId),
    index('support_tickets_status_idx').on(table.status),
    index('support_tickets_assigned_idx').on(table.assignedTo),
  ]
);

// 43. Support Ticket Messages (public replies separated from internal notes)
export const supportTicketMessages = pgTable(
  'support_ticket_messages',
  {
    id: serial('id').primaryKey(),
    ticketId: integer('ticket_id')
      .references(() => supportTickets.id, { onDelete: 'cascade' })
      .notNull(),
    senderId: integer('sender_id').references(() => profiles.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    isInternalNote: boolean('is_internal_note').notNull().default(false),
    attachmentFileId: integer('attachment_file_id').references(() => projectFiles.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('support_ticket_msgs_ticket_idx').on(table.ticketId)]
);

// 44. Company Knowledge Base & SOPs
export const knowledgeDocuments = pgTable(
  'knowledge_documents',
  {
    id: serial('id').primaryKey(),
    docRef: text('doc_ref').notNull().unique(),
    title: text('title').notNull(),
    category: text('category').notNull().default('sop'), // policy | sop | contract_template | proposal_template | invoice_template | branding_guide | staff_guide | onboarding | checklist | technical_doc
    departmentId: integer('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    content: text('content').notNull().default(''),
    externalUrl: text('external_url').notNull().default(''),
    version: text('version').notNull().default('1.0'),
    accessScope: text('access_scope').notNull().default('all_staff'), // all_staff | managers_only | finance_and_admins | admins_only
    updatedBy: integer('updated_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('knowledge_docs_category_idx').on(table.category)]
);

// 45. Internal Team Channels & Messages (strictly separated from client conversations!)
export const internalChannels = pgTable('internal_channels', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  channelType: text('channel_type').notNull().default('general'), // general | project | department | executive
  projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
  departmentId: integer('department_id').references(() => departments.id, {
    onDelete: 'set null',
  }),
  createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const internalMessages = pgTable(
  'internal_messages',
  {
    id: serial('id').primaryKey(),
    channelId: integer('channel_id')
      .references(() => internalChannels.id, { onDelete: 'cascade' })
      .notNull(),
    senderId: integer('sender_id').references(() => profiles.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('internal_messages_channel_idx').on(table.channelId)]
);

// 46. Internal Department & Company Announcements
export const announcements = pgTable(
  'announcements',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    departmentId: integer('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    priority: text('priority').notNull().default('normal'), // normal | important | urgent
    authorId: integer('author_id').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('announcements_created_idx').on(table.createdAt)]
);

// 47. Automation Rules & Execution Audit Logs
export const automationRules = pgTable('automation_rules', {
  id: serial('id').primaryKey(),
  ruleKey: text('rule_key').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  triggerEvent: text('trigger_event').notNull(),
  isEnabled: boolean('is_enabled').notNull().default(true),
  config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
  runCount: integer('run_count').notNull().default(0),
  lastRunAt: timestamp('last_run_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const automationLogs = pgTable(
  'automation_logs',
  {
    id: serial('id').primaryKey(),
    ruleKey: text('rule_key').notNull(),
    status: text('status').notNull().default('executed'), // executed | skipped | failed
    summary: text('summary').notNull(),
    entityType: text('entity_type').notNull().default(''),
    entityId: text('entity_id').notNull().default(''),
    actorId: integer('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('automation_logs_created_idx').on(table.createdAt)]
);

// 48. Phase 4 — AI Usage, Cost & Error Tracking
export const aiUsageLogs = pgTable(
  'ai_usage_logs',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    actorRole: text('actor_role').notNull().default('client'),
    clientScopeId: integer('client_scope_id').references(() => profiles.id, { onDelete: 'set null' }),
    feature: text('feature').notNull(), // bi_analysis | staff_assistant | client_assistant | client_analysis | marketing | content | seo | lead_research | proposal | report | rag_copilot | service_rec | workflow
    provider: text('provider').notNull().default('gemini'),
    model: text('model').notNull().default('gemini-helium'),
    promptChars: integer('prompt_chars').notNull().default(0),
    outputChars: integer('output_chars').notNull().default(0),
    estimatedTokens: integer('estimated_tokens').notNull().default(0),
    estimatedCostUsd: numeric('estimated_cost_usd', { precision: 10, scale: 6 }).notNull().default('0'),
    latencyMs: integer('latency_ms').notNull().default(0),
    status: text('status').notNull().default('success'), // success | error | rate_limited | provider_unconfigured
    errorMessage: text('error_message').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('ai_usage_actor_idx').on(table.actorId),
    index('ai_usage_feature_idx').on(table.feature),
    index('ai_usage_created_idx').on(table.createdAt),
  ]
);

// 49. Phase 4 — AI Assistant Threads (Isolated per user & scope)
export const aiAssistantThreads = pgTable(
  'ai_assistant_threads',
  {
    id: serial('id').primaryKey(),
    ownerId: integer('owner_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    clientContextId: integer('client_context_id').references(() => profiles.id, { onDelete: 'set null' }),
    scope: text('scope').notNull().default('staff_growth'), // staff_growth | client_portal | knowledge_copilot
    title: text('title').notNull(),
    status: text('status').notNull().default('active'), // active | archived
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('ai_threads_owner_idx').on(table.ownerId),
    index('ai_threads_scope_idx').on(table.scope),
  ]
);

// 50. Phase 4 — AI Assistant Messages
export const aiAssistantMessages = pgTable(
  'ai_assistant_messages',
  {
    id: serial('id').primaryKey(),
    threadId: integer('thread_id')
      .references(() => aiAssistantThreads.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(), // user | assistant
    body: text('body').notNull(),
    model: text('model').notNull().default(''),
    sources: jsonb('sources').$type<Array<{ ref: string; title: string; type: string }>>().notNull().default([]),
    isAiGenerated: boolean('is_ai_generated').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ai_messages_thread_idx').on(table.threadId)]
);

// 51. Phase 4 — AI Client Business Analysis Reports (Human approval required before client sees!)
export const aiClientAnalyses = pgTable(
  'ai_client_analyses',
  {
    id: serial('id').primaryKey(),
    analysisRef: text('analysis_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    websiteUrl: text('website_url').notNull().default(''),
    businessSummary: text('business_summary').notNull().default(''),
    reportContent: jsonb('report_content')
      .$type<{
        verifiedFacts?: string[];
        profileAnalysis?: string;
        websiteReview?: string;
        brandingReview?: string;
        digitalPresence?: string;
        socialAnalysis?: string;
        adPerformanceReview?: string;
        customerAcquisition?: string;
        competitorOverview?: string;
        growthOpportunities?: string[];
        recommendedServices?: string[];
        automationStrategies?: string[];
        missingDataNotes?: string[];
      }>()
      .notNull()
      .default({}),
    staffNotes: text('staff_notes').notNull().default(''),
    status: text('status').notNull().default('draft'), // draft | reviewed | approved_for_client | archived
    modelUsed: text('model_used').notNull().default(''),
    generatedBy: integer('generated_by').references(() => profiles.id, { onDelete: 'set null' }),
    approvedBy: integer('approved_by').references(() => profiles.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('ai_client_analyses_client_idx').on(table.clientId),
    index('ai_client_analyses_status_idx').on(table.status),
  ]
);

// 52. Phase 4 — AI Content & Creative Studio Drafts
export const aiContentDrafts = pgTable(
  'ai_content_drafts',
  {
    id: serial('id').primaryKey(),
    draftRef: text('draft_ref').notNull().unique(),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    projectId: integer('project_id').references(() => projects.id, { onDelete: 'set null' }),
    contentType: text('content_type').notNull().default('social_caption'), // social_caption | ad_copy | blog_draft | website_copy | business_profile | product_description | email_draft | campaign_concept | video_script | short_video_idea | creative_brief | content_calendar | brand_voice | presentation_outline | seo_content
    platform: text('platform').notNull().default('general'),
    title: text('title').notNull(),
    tone: text('tone').notNull().default('professional'),
    promptBrief: text('prompt_brief').notNull().default(''),
    generatedBody: text('generated_body').notNull().default(''),
    variants: jsonb('variants').$type<string[]>().notNull().default([]),
    workflowStatus: text('workflow_status').notNull().default('draft'), // draft | in_review | approved | exported | archived
    modelUsed: text('model_used').notNull().default(''),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    approvedBy: integer('approved_by').references(() => profiles.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('ai_content_drafts_status_idx').on(table.workflowStatus),
    index('ai_content_drafts_client_idx').on(table.clientId),
  ]
);

// 53. Phase 4 — AI SEO & Website Growth Audits
export const aiSeoAudits = pgTable(
  'ai_seo_audits',
  {
    id: serial('id').primaryKey(),
    auditRef: text('audit_ref').notNull().unique(),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    websiteUrl: text('website_url').notNull(),
    targetMarket: text('target_market').notNull().default(''),
    focusKeywords: text('focus_keywords').notNull().default(''),
    dataSource: text('data_source').notNull().default('manual_analysis'), // manual_analysis | gsc_connected | ga4_connected
    verifiedMetrics: jsonb('verified_metrics')
      .$type<{
        sourceLabel?: string;
        asOfDate?: string;
        clicks?: number | null;
        impressions?: number | null;
        avgPosition?: number | null;
        sessions?: number | null;
        conversionRatePct?: number | null;
      }>()
      .notNull()
      .default({}),
    recommendations: jsonb('recommendations')
      .$type<{
        pageTitleSuggestion?: string;
        metaDescriptionSuggestion?: string;
        keywordIdeas?: string[];
        contentStructure?: string[];
        internalLinking?: string[];
        altTextGuidance?: string[];
        conversionIdeas?: string[];
        missingDataNotes?: string[];
        rawSummary?: string;
      }>()
      .notNull()
      .default({}),
    tasks: jsonb('tasks')
      .$type<Array<{ id: string; title: string; priority: string; status: string }>>()
      .notNull()
      .default([]),
    status: text('status').notNull().default('draft'), // draft | reviewed | shared
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_seo_audits_client_idx').on(table.clientId)]
);

// 54. Phase 4 — AI Lead Generation & Business Opportunity Finder (Zero scraping / spam)
export const aiOpportunityLeads = pgTable(
  'ai_opportunity_leads',
  {
    id: serial('id').primaryKey(),
    oppLeadRef: text('opp_lead_ref').notNull().unique(),
    businessName: text('business_name').notNull(),
    websiteUrl: text('website_url').notNull().default(''),
    industry: text('industry').notNull().default(''),
    marketRegion: text('market_region').notNull().default(''),
    sourceType: text('source_type').notNull().default('manual_research'), // manual_research | crm_record | authorized_directory | public_info
    observedNeeds: text('observed_needs').notNull().default(''),
    opportunityScore: integer('opportunity_score').notNull().default(50),
    qualificationLabel: text('qualification_label').notNull().default('needs_review'), // high_potential | moderate | low | needs_review
    suggestedServices: jsonb('suggested_services').$type<string[]>().notNull().default([]),
    researchSummary: text('research_summary').notNull().default(''),
    salesApproach: text('sales_approach').notNull().default(''),
    status: text('status').notNull().default('draft'), // draft | reviewed | promoted_to_crm | dismissed
    promotedCrmLeadId: integer('promoted_crm_lead_id').references(() => crmLeads.id, {
      onDelete: 'set null',
    }),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_opp_leads_status_idx').on(table.status)]
);

// 55. Phase 4 — AI Sales & Proposal Drafts (Approval required before quotation/send)
export const aiProposalDrafts = pgTable(
  'ai_proposal_drafts',
  {
    id: serial('id').primaryKey(),
    proposalRef: text('proposal_ref').notNull().unique(),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    crmLeadId: integer('crm_lead_id').references(() => crmLeads.id, { onDelete: 'set null' }),
    proposalType: text('proposal_type').notNull().default('website_development'), // website_development | marketing_plan | branding | social_management | ad_management | ai_automation | annual_support | outsourced_dept | custom
    title: text('title').notNull(),
    clientBrief: text('client_brief').notNull().default(''),
    referencedServices: jsonb('referenced_services').$type<string[]>().notNull().default([]),
    draftBody: text('draft_body').notNull().default(''),
    estimatedSubtotal: numeric('estimated_subtotal', { precision: 12, scale: 2 }).notNull().default('0'),
    currency: text('currency').notNull().default('USD'),
    pricingNote: text('pricing_note').notNull().default('Human review required to confirm official pricing & terms.'),
    status: text('status').notNull().default('draft'), // draft | reviewed | approved | converted_to_quote
    quotationId: integer('quotation_id').references(() => quotations.id, { onDelete: 'set null' }),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    approvedBy: integer('approved_by').references(() => profiles.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_proposals_status_idx').on(table.status)]
);

// 56. Phase 4 — AI Reporting & Performance Insights Archive
export const aiReports = pgTable(
  'ai_reports',
  {
    id: serial('id').primaryKey(),
    reportRef: text('report_ref').notNull().unique(),
    reportType: text('report_type').notNull().default('agency_performance'), // agency_performance | client_growth | revenue_profit | sales_pipeline | marketing_campaigns | ad_performance | website_analytics | social_performance | project_delivery | department_ops | staff_workload | client_retention | growth_opportunities
    periodDays: integer('period_days').notNull().default(30),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    departmentId: integer('department_id').references(() => departments.id, { onDelete: 'set null' }),
    campaignId: integer('campaign_id').references(() => adCampaigns.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    verifiedSnapshot: jsonb('verified_snapshot').$type<Record<string, unknown>>().notNull().default({}),
    missingDataNotes: jsonb('missing_data_notes').$type<string[]>().notNull().default([]),
    narrative: text('narrative').notNull().default(''),
    status: text('status').notNull().default('draft'), // draft | reviewed | shared
    sharedWithClient: boolean('shared_with_client').notNull().default(false),
    modelUsed: text('model_used').notNull().default(''),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_reports_type_idx').on(table.reportType)]
);

// 57. Phase 4 — External Ad & Analytics Platform Integrations (NO passwords stored!)
export const externalIntegrations = pgTable('external_integrations', {
  id: serial('id').primaryKey(),
  provider: text('provider').notNull().unique(), // meta_ads | google_ads | tiktok_ads | youtube_ads | google_search_console | google_analytics
  displayName: text('display_name').notNull(),
  category: text('category').notNull().default('advertising'), // advertising | analytics
  status: text('status').notNull().default('credentials_required'), // credentials_required | account_authorization_pending | connected | error | disconnected
  accountLabel: text('account_label').notNull().default(''),
  externalAccountId: text('external_account_id').notNull().default(''),
  oauthScopes: jsonb('oauth_scopes').$type<string[]>().notNull().default([]),
  tokenExpiresAt: timestamp('token_expires_at'),
  lastSyncAt: timestamp('last_sync_at'),
  lastError: text('last_error').notNull().default(''),
  manualReportingEnabled: boolean('manual_reporting_enabled').notNull().default(true),
  updatedBy: integer('updated_by').references(() => profiles.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 58. Phase 4 — External Integration Audit & Sync Logs
export const integrationLogs = pgTable(
  'integration_logs',
  {
    id: serial('id').primaryKey(),
    provider: text('provider').notNull(),
    eventType: text('event_type').notNull(), // status_check | oauth_connect | sync | rate_limit | disconnect | error
    status: text('status').notNull().default('info'), // info | success | warning | error
    message: text('message').notNull(),
    actorId: integer('actor_id').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('integration_logs_provider_idx').on(table.provider)]
);

// 59. Phase 4 — Knowledge Base RAG Chunks (Permission-aware retrieval!)
export const aiKnowledgeChunks = pgTable(
  'ai_knowledge_chunks',
  {
    id: serial('id').primaryKey(),
    documentId: integer('document_id')
      .references(() => knowledgeDocuments.id, { onDelete: 'cascade' })
      .notNull(),
    chunkIndex: integer('chunk_index').notNull().default(0),
    docTitle: text('doc_title').notNull(),
    docRef: text('doc_ref').notNull(),
    docVersion: text('doc_version').notNull().default('1.0'),
    accessScope: text('access_scope').notNull().default('all_staff'),
    content: text('content').notNull(),
    keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
    indexedAt: timestamp('indexed_at').defaultNow().notNull(),
  },
  (table) => [index('ai_kb_chunks_doc_idx').on(table.documentId)]
);

// 60. Phase 4 — AI-Assisted Workflow Execution Runs & Approval Gates
export const aiWorkflowRuns = pgTable(
  'ai_workflow_runs',
  {
    id: serial('id').primaryKey(),
    runRef: text('run_ref').notNull().unique(),
    ruleKey: text('rule_key').notNull(),
    triggerEvent: text('trigger_event').notNull(),
    actionType: text('action_type').notNull().default('summary'), // summary | draft_email | create_task | notify_manager | recommend_next_step | prepare_report | request_approval
    entityType: text('entity_type').notNull().default(''),
    entityId: text('entity_id').notNull().default(''),
    inputSummary: text('input_summary').notNull().default(''),
    aiOutput: text('ai_output').notNull().default(''),
    status: text('status').notNull().default('pending_approval'), // pending_approval | approved | executed | rejected | failed | paused
    retryCount: integer('retry_count').notNull().default(0),
    errorMessage: text('error_message').notNull().default(''),
    requestedBy: integer('requested_by').references(() => profiles.id, { onDelete: 'set null' }),
    reviewedBy: integer('reviewed_by').references(() => profiles.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ai_workflow_runs_status_idx').on(table.status)]
);

// 61. Phase 4 — AI Service Recommendations (Never auto-enrolled into contracts!)
export const aiServiceRecommendations = pgTable(
  'ai_service_recommendations',
  {
    id: serial('id').primaryKey(),
    recRef: text('rec_ref').notNull().unique(),
    clientId: integer('client_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    serviceName: text('service_name').notNull(),
    divisionName: text('division_name').notNull().default(''),
    rationale: text('rationale').notNull(),
    deliverables: text('deliverables').notNull().default(''),
    suggestedTimeline: text('suggested_timeline').notNull().default(''),
    dependencies: text('dependencies').notNull().default(''),
    bundleSuggestion: text('bundle_suggestion').notNull().default(''),
    estimatedCostNote: text('estimated_cost_note').notNull().default('Custom quote required after scope review'),
    status: text('status').notNull().default('draft'), // draft | approved_to_share | shared | accepted_by_client | dismissed
    sharedWithClient: boolean('shared_with_client').notNull().default(false),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_service_recs_client_idx').on(table.clientId)]
);

// 62. Kenya Marketplace — Categories (Expandable without code changes)
export const marketplaceCategories = pgTable(
  'marketplace_categories',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    shortName: text('short_name').notNull(),
    sectorGroup: text('sector_group').notNull().default('digital'), // government | tax_finance | business | education_career | property_transport | tech_creative | specialized
    description: text('description').notNull().default(''),
    iconKey: text('icon_key').notNull().default('Layers'),
    requiresComplianceNote: boolean('requires_compliance_note').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('mkt_categories_sector_idx').on(table.sectorGroup)]
);

// 63. Kenya Marketplace — Counties (All 47 Kenyan Counties)
export const marketplaceCounties = pgTable(
  'marketplace_counties',
  {
    id: serial('id').primaryKey(),
    code: text('code').notNull().unique(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    region: text('region').notNull().default('Kenya'),
    officialPortalUrl: text('official_portal_url').notNull().default(''),
    servicesOffered: jsonb('services_offered').$type<string[]>().notNull().default([]),
    onlineReadinessNote: text('online_readiness_note')
      .notNull()
      .default('Online availability varies by county portal and department. Confirm current process on the official county portal or eCitizen before submitting.'),
    researchVerifiedAt: text('research_verified_at').notNull().default('2026-12-31'),
    isActive: boolean('is_active').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('mkt_counties_region_idx').on(table.region)]
);

// 64. Kenya Marketplace — Services Catalog (SEO-ready, official-link-backed, database-driven)
export const marketplaceServices = pgTable(
  'marketplace_services',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    categorySlug: text('category_slug')
      .references(() => marketplaceCategories.slug, { onDelete: 'restrict' })
      .notNull(),
    subcategory: text('subcategory').notNull().default(''),
    summary: text('summary').notNull(),
    problemSolved: text('problem_solved').notNull().default(''),
    howWeAssist: text('how_we_assist').notNull().default(''),
    requirements: jsonb('requirements').$type<string[]>().notNull().default([]),
    processSteps: jsonb('process_steps').$type<string[]>().notNull().default([]),
    deliverables: jsonb('deliverables').$type<string[]>().notNull().default([]),
    officialLinks: jsonb('official_links')
      .$type<Array<{ label: string; url: string }>>()
      .notNull()
      .default([]),
    faqs: jsonb('faqs')
      .$type<Array<{ q: string; a: string }>>()
      .notNull()
      .default([]),
    relatedSlugs: jsonb('related_slugs').$type<string[]>().notNull().default([]),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
    pricingModel: text('pricing_model').notNull().default('custom_quote'), // fixed_price | custom_quote | hourly_consultation | project_based | monthly_retainer | subscription | professional_booking | referral_service | guided_assistance | done_for_you
    serviceFeeAmount: numeric('service_fee_amount', { precision: 12, scale: 2 }),
    govFeeNote: text('gov_fee_note')
      .notNull()
      .default('Official government or third-party statutory charges (if applicable) are paid directly by the client through the official portal and are strictly separate from BusinessHub Global assistance fees.'),
    currency: text('currency').notNull().default('KES'),
    deliveryType: text('delivery_type').notNull().default('administrative_guidance'), // administrative_guidance | done_for_you | licensed_professional_required | referral_only
    requiresLicense: boolean('requires_license').notNull().default(false),
    licenseLabel: text('license_label').notNull().default(''),
    disclaimer: text('disclaimer').notNull().default(''),
    countyScope: text('county_scope').notNull().default('national'), // national | county_specific
    availableCounties: jsonb('available_counties').$type<string[]>().notNull().default([]),
    isFeatured: boolean('is_featured').notNull().default(false),
    isAvailable: boolean('is_available').notNull().default(true),
    researchVerifiedAt: text('research_verified_at').notNull().default('2026-12-31'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('mkt_services_category_idx').on(table.categorySlug),
    index('mkt_services_available_idx').on(table.isAvailable),
    index('mkt_services_featured_idx').on(table.isFeatured),
  ]
);

// 65. Kenya Marketplace — Verified Professional Service Providers (NO fake seeded pros!)
export const marketplaceProviders = pgTable(
  'marketplace_providers',
  {
    id: serial('id').primaryKey(),
    providerRef: text('provider_ref').notNull().unique(),
    profileId: integer('profile_id').references(() => profiles.id, { onDelete: 'set null' }),
    fullName: text('full_name').notNull(),
    businessName: text('business_name').notNull().default(''),
    providerType: text('provider_type').notNull().default('independent_pro'), // employee | contractor | independent_pro | referral_partner
    categorySlug: text('category_slug')
      .references(() => marketplaceCategories.slug, { onDelete: 'restrict' })
      .notNull(),
    specialty: text('specialty').notNull(),
    bio: text('bio').notNull().default(''),
    qualifications: text('qualifications').notNull().default(''),
    licenseReference: text('license_reference').notNull().default(''),
    portfolioUrl: text('portfolio_url').notNull().default(''),
    countiesServed: jsonb('counties_served').$type<string[]>().notNull().default([]),
    languages: jsonb('languages').$type<string[]>().notNull().default(['English', 'Swahili']),
    pricingNote: text('pricing_note').notNull().default('Request quote'),
    consultationAvailable: boolean('consultation_available').notNull().default(true),
    availabilityStatus: text('availability_status').notNull().default('available'), // available | limited | unavailable
    verificationStatus: text('verification_status').notNull().default('pending_verification'), // pending_verification | verified | suspended
    verifiedBy: integer('verified_by').references(() => profiles.id, { onDelete: 'set null' }),
    verifiedAt: timestamp('verified_at'),
    isPublic: boolean('is_public').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('mkt_providers_category_idx').on(table.categorySlug),
    index('mkt_providers_verify_idx').on(table.verificationStatus),
  ]
);

// 66. Kenya Marketplace — Universal Customer Service Requests (Links to CRM & Client Portal!)
export const marketplaceRequests = pgTable(
  'marketplace_requests',
  {
    id: serial('id').primaryKey(),
    requestRef: text('request_ref').notNull().unique(),
    serviceId: integer('service_id').references(() => marketplaceServices.id, { onDelete: 'set null' }),
    serviceSlug: text('service_slug').notNull().default(''),
    serviceTitle: text('service_title').notNull(),
    countySlug: text('county_slug').notNull().default(''),
    providerId: integer('provider_id').references(() => marketplaceProviders.id, { onDelete: 'set null' }),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull().default(''),
    description: text('description').notNull(),
    preferredModel: text('preferred_model').notNull().default('guided_assistance'),
    status: text('status').notNull().default('new'), // new | under_review | quoted | assigned | in_progress | completed | cancelled
    linkedServiceRequestId: integer('linked_service_request_id').references(() => serviceRequests.id, {
      onDelete: 'set null',
    }),
    linkedCrmLeadId: integer('linked_crm_lead_id').references(() => crmLeads.id, {
      onDelete: 'set null',
    }),
    adminNotes: text('admin_notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('mkt_requests_status_idx').on(table.status),
    index('mkt_requests_client_idx').on(table.clientId),
  ]
);

// 67. Kenya Marketplace — Verified Customer Reviews
export const marketplaceReviews = pgTable(
  'marketplace_reviews',
  {
    id: serial('id').primaryKey(),
    serviceId: integer('service_id')
      .references(() => marketplaceServices.id, { onDelete: 'cascade' })
      .notNull(),
    providerId: integer('provider_id').references(() => marketplaceProviders.id, { onDelete: 'set null' }),
    requestId: integer('request_id').references(() => marketplaceRequests.id, { onDelete: 'set null' }),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    isVerifiedPurchase: boolean('is_verified_purchase').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('mkt_reviews_service_idx').on(table.serviceId)]
);

// 68. International Marketplace — Countries & Markets (Expandable via Admin Console)
export const intlCountries = pgTable(
  'intl_countries',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    isoCode: text('iso_code').notNull().unique(),
    name: text('name').notNull(),
    regionGroup: text('region_group').notNull().default('other'), // priority | europe | asia | africa | latin_america | other
    subregion: text('subregion').notNull().default(''),
    defaultCurrency: text('default_currency').notNull().default('USD'),
    currencySymbol: text('currency_symbol').notNull().default('$'),
    defaultLocale: text('default_locale').notNull().default('en-US'),
    spellingVariant: text('spelling_variant').notNull().default('en-US'), // en-GB | en-US | en
    timeZone: text('time_zone').notNull().default('UTC'),
    officialLanguage: text('official_language').notNull().default('English'),
    supportedLanguages: jsonb('supported_languages').$type<string[]>().notNull().default(['English']),
    taxLabel: text('tax_label').notNull().default('Tax'),
    officialPortalLabel: text('official_portal_label').notNull().default(''),
    officialPortalUrl: text('official_portal_url').notNull().default(''),
    availabilityStatus: text('availability_status').notNull().default('awaiting_verification'), // available | partial | awaiting_verification | unavailable
    introduction: text('introduction').notNull().default(''),
    complianceNotes: text('compliance_notes').notNull().default(''),
    popularTasks: jsonb('popular_tasks').$type<string[]>().notNull().default([]),
    faqs: jsonb('faqs').$type<Array<{ q: string; a: string }>>().notNull().default([]),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    isPriority: boolean('is_priority').notNull().default(false),
    isIndexable: boolean('is_indexable').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    researchVerifiedAt: text('research_verified_at').notNull().default('2026-12-31'),
    sortOrder: integer('sort_order').notNull().default(100),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('intl_countries_region_idx').on(table.regionGroup),
    index('intl_countries_status_idx').on(table.availabilityStatus),
  ]
);

// 69. International Marketplace — Cities, States, Provinces, Emirates, Counties
export const intlRegions = pgTable(
  'intl_regions',
  {
    id: serial('id').primaryKey(),
    countrySlug: text('country_slug')
      .references(() => intlCountries.slug, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    regionType: text('region_type').notNull().default('region'), // city | state | province | emirate | county | territory | region
    officialPortalUrl: text('official_portal_url').notNull().default(''),
    availabilityStatus: text('availability_status').notNull().default('awaiting_verification'), // available | partial | awaiting_verification | unavailable
    onlineReadinessNote: text('online_readiness_note').notNull().default(''),
    isActive: boolean('is_active').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('intl_regions_country_idx').on(table.countrySlug),
  ]
);

// 70. International Marketplace — Categories A–N (Expandable via Admin Console)
export const intlCategories = pgTable(
  'intl_categories',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    code: text('code').notNull().default(''),
    name: text('name').notNull(),
    shortName: text('short_name').notNull(),
    description: text('description').notNull().default(''),
    iconKey: text('icon_key').notNull().default('Globe'),
    regulatedNotice: text('regulated_notice').notNull().default(''),
    requiresLicensedCheck: boolean('requires_licensed_check').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  }
);

// 71. International Marketplace — Global Master Services Catalog
export const intlServices = pgTable(
  'intl_services',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    categorySlug: text('category_slug')
      .references(() => intlCategories.slug, { onDelete: 'restrict' })
      .notNull(),
    subcategory: text('subcategory').notNull().default(''),
    summary: text('summary').notNull(),
    problemSolved: text('problem_solved').notNull().default(''),
    howWeAssist: text('how_we_assist').notNull().default(''),
    customerTypes: jsonb('customer_types').$type<string[]>().notNull().default(['individual', 'company']),
    deliveryType: text('delivery_type').notNull().default('administrative_guidance'), // administrative_guidance | document_prep | licensed_professional_required | translation | official_submission_support | referral_only
    pricingModel: text('pricing_model').notNull().default('custom_quote'), // fixed_price | hourly | consultation | document_based | monthly_retainer | annual_agreement | corporate_contract | subscription_bundle | urgent_priority | multi_service_bundle | custom_quote
    remoteAvailable: boolean('remote_available').notNull().default(true),
    requiresLicense: boolean('requires_license').notNull().default(false),
    licenseLabel: text('license_label').notNull().default(''),
    disclaimer: text('disclaimer').notNull().default(''),
    requirements: jsonb('requirements').$type<string[]>().notNull().default([]),
    processSteps: jsonb('process_steps').$type<string[]>().notNull().default([]),
    deliverables: jsonb('deliverables').$type<string[]>().notNull().default([]),
    faqs: jsonb('faqs').$type<Array<{ q: string; a: string }>>().notNull().default([]),
    keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    isFeatured: boolean('is_featured').notNull().default(false),
    isAvailable: boolean('is_available').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('intl_services_cat_idx').on(table.categorySlug),
    index('intl_services_featured_idx').on(table.isFeatured),
  ]
);

// 72. International Marketplace — Country-Specific Service Availability & Verified Official Links
export const intlCountryServices = pgTable(
  'intl_country_services',
  {
    id: serial('id').primaryKey(),
    countrySlug: text('country_slug')
      .references(() => intlCountries.slug, { onDelete: 'cascade' })
      .notNull(),
    serviceSlug: text('service_slug')
      .references(() => intlServices.slug, { onDelete: 'cascade' })
      .notNull(),
    availabilityStatus: text('availability_status').notNull().default('awaiting_verification'), // available | partial | awaiting_verification | unavailable
    localTitle: text('local_title').notNull().default(''),
    localSummary: text('local_summary').notNull().default(''),
    officialPortalLabel: text('official_portal_label').notNull().default(''),
    officialPortalUrl: text('official_portal_url').notNull().default(''),
    currency: text('currency').notNull().default('USD'),
    baseFeeAmount: numeric('base_fee_amount', { precision: 12, scale: 2 }),
    feeNote: text('fee_note')
      .notNull()
      .default('Official government or regulatory charges are paid directly by the client to the relevant authority and are strictly separate from BusinessHub Global service fees.'),
    localRequirements: jsonb('local_requirements').$type<string[]>().notNull().default([]),
    localDisclaimer: text('local_disclaimer').notNull().default(''),
    requiresLocalLicense: boolean('requires_local_license').notNull().default(false),
    licenseAuthority: text('license_authority').notNull().default(''),
    researchVerifiedAt: text('research_verified_at').notNull().default('2026-12-31'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('intl_cs_country_idx').on(table.countrySlug),
    index('intl_cs_service_idx').on(table.serviceSlug),
  ]
);

// 73. International Marketplace — Configurable Service Packages & Commercial Models
export const intlServicePackages = pgTable(
  'intl_service_packages',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    countrySlug: text('country_slug').notNull().default('worldwide'), // 'worldwide' or specific country slug
    categorySlug: text('category_slug').notNull().default(''),
    name: text('name').notNull(),
    pricingModel: text('pricing_model').notNull().default('custom_quote'),
    currency: text('currency').notNull().default('USD'),
    priceAmount: numeric('price_amount', { precision: 12, scale: 2 }),
    billingCycle: text('billing_cycle').notNull().default('one_time'), // one_time | hourly | monthly | annual | custom
    summary: text('summary').notNull(),
    inclusions: jsonb('inclusions').$type<string[]>().notNull().default([]),
    exclusions: jsonb('exclusions').$type<string[]>().notNull().default([]),
    turnaroundNote: text('turnaround_note').notNull().default('Confirmed upon scope review'),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('intl_pkg_country_idx').on(table.countrySlug)]
);

// 74. International Marketplace — Admin-Managed Official Research Sources
export const intlResearchSources = pgTable(
  'intl_research_sources',
  {
    id: serial('id').primaryKey(),
    countrySlug: text('country_slug')
      .references(() => intlCountries.slug, { onDelete: 'cascade' })
      .notNull(),
    categorySlug: text('category_slug').notNull().default(''),
    sourceName: text('source_name').notNull(),
    officialUrl: text('official_url').notNull(),
    verificationStatus: text('verification_status').notNull().default('verified'), // verified | needs_review | outdated
    lastCheckedAt: text('last_checked_at').notNull().default('2026-12-31'),
    nextReviewDue: text('next_review_due').notNull().default(''),
    demandNotes: text('demand_notes').notNull().default(''),
    createdBy: integer('created_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('intl_research_country_idx').on(table.countrySlug)]
);

// 75. International Marketplace — Universal Country-Aware Requests (Full 16-State Lifecycle)
export const intlRequests = pgTable(
  'intl_requests',
  {
    id: serial('id').primaryKey(),
    requestRef: text('request_ref').notNull().unique(),
    countrySlug: text('country_slug').notNull().default('worldwide'),
    regionName: text('region_name').notNull().default(''),
    serviceSlug: text('service_slug').notNull().default(''),
    serviceTitle: text('service_title').notNull(),
    packageSlug: text('package_slug').notNull().default(''),
    customerType: text('customer_type').notNull().default('individual'), // individual | entrepreneur | company | student | immigrant | family | nonprofit
    preferredLanguage: text('preferred_language').notNull().default('English'),
    preferredCurrency: text('preferred_currency').notNull().default('USD'),
    urgency: text('urgency').notNull().default('standard'), // standard | priority | urgent
    budgetNote: text('budget_note').notNull().default(''),
    providerId: integer('provider_id').references(() => marketplaceProviders.id, { onDelete: 'set null' }),
    clientId: integer('client_id').references(() => profiles.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull().default(''),
    description: text('description').notNull(),
    consentAccepted: boolean('consent_accepted').notNull().default(false),
    consentTimestamp: timestamp('consent_timestamp'),
    status: text('status').notNull().default('submitted'), // draft | submitted | awaiting_review | awaiting_documents | quoted | awaiting_customer_approval | awaiting_payment | assigned | in_progress | pending_customer_action | pending_official_authority | under_review | revision_requested | completed | cancelled | disputed
    quotedAmount: numeric('quoted_amount', { precision: 12, scale: 2 }),
    quotedCurrency: text('quoted_currency').notNull().default('USD'),
    linkedCrmLeadId: integer('linked_crm_lead_id').references(() => crmLeads.id, { onDelete: 'set null' }),
    linkedServiceRequestId: integer('linked_service_request_id').references(() => serviceRequests.id, {
      onDelete: 'set null',
    }),
    adminNotes: text('admin_notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('intl_requests_country_idx').on(table.countrySlug),
    index('intl_requests_status_idx').on(table.status),
    index('intl_requests_client_idx').on(table.clientId),
  ]
);

// 76. International Marketplace — Disputes & Escalations
export const intlDisputes = pgTable(
  'intl_disputes',
  {
    id: serial('id').primaryKey(),
    disputeRef: text('dispute_ref').notNull().unique(),
    requestId: integer('request_id')
      .references(() => intlRequests.id, { onDelete: 'cascade' })
      .notNull(),
    openedBy: integer('opened_by').references(() => profiles.id, { onDelete: 'set null' }),
    reason: text('reason').notNull(),
    details: text('details').notNull(),
    status: text('status').notNull().default('open'), // open | investigating | resolved | closed
    resolutionNote: text('resolution_note').notNull().default(''),
    resolvedBy: integer('resolved_by').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('intl_disputes_status_idx').on(table.status)]
);

