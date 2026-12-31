import {
  ArrowLeft,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  ClipboardList,
  Cpu,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FolderOpen,
  GitBranch,
  Globe,
  History,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Radio,
  Settings,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wallet,
  Workflow,
  X,
  CheckSquare,
  FileBarChart2,
  PlugZap,
  PenTool,
  UserPlus,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useAuth } from '../lib/authContext';

export interface PortalNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: number;
  group?: string;
}

interface PortalLayoutProps {
  title: string;
  subtitle?: string;
  sectionLabel: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onNavigateSite: (path: string) => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

export const CLIENT_NAV_ITEMS: PortalNavItem[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'requests', label: 'Service Requests', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'quotations', label: 'Quotations', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { id: 'contracts', label: 'Contracts', icon: <FileCheck2 className="w-4 h-4" /> },
  { id: 'projects', label: 'Projects', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'revisions', label: 'Revisions', icon: <GitBranch className="w-4 h-4" /> },
  { id: 'files', label: 'Files & Assets', icon: <FolderOpen className="w-4 h-4" /> },
  { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4" /> },
  { id: 'support', label: 'Support Tickets', icon: <LifeBuoy className="w-4 h-4" /> },
  { id: 'ai-assistant', label: 'AI Growth Assistant', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'invoices', label: 'Invoices & Billing', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'packages', label: 'Packages', icon: <Package className="w-4 h-4" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
  { id: 'profile', label: 'Profile & Companies', icon: <Settings className="w-4 h-4" /> },
];

export function buildAdminNavItems(role: string, permissions?: string[]): PortalNavItem[] {
  const isAdmin = role === 'admin';
  const has = (perm: string) => (permissions ? permissions.includes(perm) : isAdmin);
  const hasAny = (...perms: string[]) => perms.some((p) => has(p));

  const items: PortalNavItem[] = [];

  if (has('control_center.view')) {
    items.push({ id: 'control-center', label: 'Control Center', icon: <TrendingUp className="w-4 h-4" />, group: 'Command' });
  }
  items.push({ id: 'overview', label: isAdmin ? 'Operations Snapshot' : 'Assigned Overview', icon: <LayoutDashboard className="w-4 h-4" />, group: 'Command' });

  if (hasAny('departments.view', 'team.view')) {
    items.push({ id: 'departments', label: 'Departments & Team', icon: <Building2 className="w-4 h-4" />, group: 'Agency Ops' });
  }
  if (hasAny('projects.view_all', 'projects.view_assigned')) {
    items.push({ id: 'projects-ops', label: 'Projects (13-Stage)', icon: <Briefcase className="w-4 h-4" />, group: 'Agency Ops' });
  }
  if (hasAny('tasks.view_all', 'tasks.view_assigned')) {
    items.push({ id: 'tasks', label: 'Task Board', icon: <CheckSquare className="w-4 h-4" />, group: 'Agency Ops' });
  }
  items.push({ id: 'revisions', label: 'Revisions', icon: <GitBranch className="w-4 h-4" />, group: 'Agency Ops' });

  if (hasAny('crm.view', 'sales.view')) {
    items.push({ id: 'crm', label: 'CRM & Renewals', icon: <Target className="w-4 h-4" />, group: 'Growth & Sales' });
  }
  if (hasAny('campaigns.view', 'social.view', 'creative.view', 'documents.view', 'applications.view')) {
    items.push({ id: 'growth', label: 'Growth & Studio', icon: <Megaphone className="w-4 h-4" />, group: 'Growth & Sales' });
  }
  if (has('marketplace.manage')) {
    items.push({ id: 'kenya-marketplace', label: 'Kenya Marketplace', icon: <MapPin className="w-4 h-4" />, group: 'Growth & Sales' });
  }
  if (has('intl_marketplace.manage')) {
    items.push({ id: 'international-marketplace', label: 'Global Marketplace', icon: <Globe className="w-4 h-4" />, group: 'Growth & Sales' });
  }
  if (isAdmin) {
    items.push({ id: 'inquiries', label: 'Public Inquiries', icon: <Inbox className="w-4 h-4" />, group: 'Growth & Sales' });
    items.push({ id: 'requests', label: 'Service Requests', icon: <ClipboardList className="w-4 h-4" />, group: 'Growth & Sales' });
    items.push({ id: 'quotations', label: 'Quotations', icon: <FileSpreadsheet className="w-4 h-4" />, group: 'Growth & Sales' });
    items.push({ id: 'contracts', label: 'Contracts', icon: <FileCheck2 className="w-4 h-4" />, group: 'Growth & Sales' });
  }

  if (has('finance.view')) {
    items.push({ id: 'finance', label: 'Finance Control', icon: <Wallet className="w-4 h-4" />, group: 'Finance' });
  }
  if (hasAny('finance.view', 'invoices.manage', 'payments.reconcile') || isAdmin) {
    items.push({ id: 'invoices', label: 'Invoices & Payments', icon: <CreditCard className="w-4 h-4" />, group: 'Finance' });
  }
  if (isAdmin) {
    items.push({ id: 'subscriptions', label: 'Subscriptions', icon: <Package className="w-4 h-4" />, group: 'Finance' });
  }

  if (has('support.view')) {
    items.push({ id: 'support', label: 'Support Tickets', icon: <LifeBuoy className="w-4 h-4" />, group: 'Support & Team' });
  }
  items.push({ id: 'messages', label: 'Client Messages', icon: <MessageSquare className="w-4 h-4" />, group: 'Support & Team' });
  if (has('comms.internal')) {
    items.push({ id: 'comms', label: 'Team Comms', icon: <Radio className="w-4 h-4" />, group: 'Support & Team' });
  }
  if (has('knowledge.view')) {
    items.push({ id: 'knowledge', label: 'Knowledge & SOPs', icon: <BookOpen className="w-4 h-4" />, group: 'Support & Team' });
  }

  if (has('automations.view')) {
    items.push({ id: 'automations', label: 'Automations', icon: <Workflow className="w-4 h-4" />, group: 'Governance' });
  }
  if (has('reports.export')) {
    items.push({ id: 'reports', label: 'Reports & Exports', icon: <FileBarChart2 className="w-4 h-4" />, group: 'Governance' });
  }
  if (isAdmin) {
    items.push({ id: 'users', label: 'Clients & Staff', icon: <Users className="w-4 h-4" />, group: 'Governance' });
    items.push({ id: 'audit', label: 'Audit Logs', icon: <History className="w-4 h-4" />, group: 'Governance' });
    items.push({ id: 'settings', label: 'Platform Settings', icon: <Shield className="w-4 h-4" />, group: 'Governance' });
  }

  if (hasAny('ai.intelligence.view', 'ai.assistant.use')) {
    items.push({ id: 'ai-bi', label: 'AI BI & Assistant', icon: <Sparkles className="w-4 h-4" />, group: 'AI & Intelligence' });
  }
  if (has('ai.analysis.manage')) {
    items.push({ id: 'ai-client-analysis', label: 'Client AI Analysis', icon: <Bot className="w-4 h-4" />, group: 'AI & Intelligence' });
  }
  if (hasAny('ai.content.use', 'ai.integrations.manage')) {
    items.push({ id: 'ai-marketing', label: 'AI Marketing & OAuth', icon: <PlugZap className="w-4 h-4" />, group: 'AI & Intelligence' });
  }
  if (hasAny('ai.content.use', 'ai.seo.manage')) {
    items.push({ id: 'ai-content-seo', label: 'Content & SEO Studio', icon: <PenTool className="w-4 h-4" />, group: 'AI & Intelligence' });
  }
  if (hasAny('ai.leads.manage', 'ai.proposals.manage')) {
    items.push({ id: 'ai-leads-proposals', label: 'Leads & Proposals AI', icon: <UserPlus className="w-4 h-4" />, group: 'AI & Intelligence' });
  }
  if (hasAny('ai.reports.manage', 'knowledge.view', 'automations.view')) {
    items.push({ id: 'ai-reports-rag', label: 'Reports & RAG Copilot', icon: <BookOpen className="w-4 h-4" />, group: 'AI & Intelligence' });
  }
  if (has('ai.admin.manage')) {
    items.push({ id: 'ai-provider', label: 'AI Quotas & Provider', icon: <Cpu className="w-4 h-4" />, group: 'AI & Intelligence' });
  }

  return items;
}

export function PortalLayout({
  title,
  subtitle,
  sectionLabel,
  navItems,
  activeTab,
  onSelectTab,
  onNavigateSite,
  headerActions,
  children,
}: PortalLayoutProps) {
  const { profile, signOutUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleTab = (id: string) => {
    setSidebarOpen(false);
    onSelectTab(id);
  };

  return (
    <div className="min-h-screen flex bg-[#FAF9F6] text-[#0D1726]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-[#07111F] text-[#C6D0DE] border-r border-[#F7F5F0]/10 shrink-0">
        <div className="h-[68px] px-5 flex items-center justify-between border-b border-[#F7F5F0]/10">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSite('/');
            }}
            className="font-display text-lg font-semibold text-[#F7F5F0] tracking-tight whitespace-nowrap"
          >
            BusinessHub Global
          </a>
        </div>

        <div className="px-5 py-3.5 border-b border-[#F7F5F0]/10 text-xs text-[#9AA8BC]">
          <p className="font-semibold text-[#CAA86A]">{sectionLabel}</p>
          <p className="truncate mt-0.5 text-[#F7F5F0]">{profile?.fullName || profile?.email}</p>
        </div>

        <nav aria-label={sectionLabel} className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {navItems.map((item, idx) => {
            const active = activeTab === item.id;
            const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
            const showGroup = item.group && item.group !== prevGroup;
            return (
              <div key={item.id}>
                {showGroup && (
                  <p className="px-3 pt-4 pb-1 text-[11px] font-medium tracking-wide text-[#7E8EA3]">
                    {item.group}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => handleTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/10 text-[#F7F5F0]'
                      : 'text-[#9AA8BC] hover:bg-white/5 hover:text-[#F7F5F0]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="font-mono text-[11px] font-semibold text-[#CAA86A] tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#F7F5F0]/10 space-y-1 text-sm">
          {profile && (profile.role === 'admin' || profile.role === 'staff') && (
            <button
              type="button"
              onClick={() =>
                onNavigateSite(
                  sectionLabel.includes('Admin') || sectionLabel.includes('Staff')
                    ? '/dashboard'
                    : '/admin'
                )
              }
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[#CAA86A] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              <span>
                {sectionLabel.includes('Admin') || sectionLabel.includes('Staff')
                  ? 'Switch to Client View'
                  : profile.role === 'admin'
                  ? 'Admin Console'
                  : 'Staff Workspace'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateSite('/')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Website</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOutUser();
              onNavigateSite('/');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-slate-400 hover:text-red-300 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-black/60 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] bg-[#07111F] text-slate-300 flex flex-col h-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[64px] px-5 flex items-center justify-between border-b border-white/10">
              <span className="font-display text-base font-bold text-white">{sectionLabel}</span>
              <button
                type="button"
                aria-label="Close portal menu"
                onClick={() => setSidebarOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer ${
                    activeTab === item.id ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-3 border-t border-white/10 space-y-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  onNavigateSite('/');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Website</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  onNavigateSite('/');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-red-300 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-[68px] bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E0D6] px-5 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open portal navigation"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-[#D4CDC0] text-[#0D1726] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-[#07111F] truncate">{title}</h1>
              {subtitle && <p className="text-xs text-[#667080] truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">{headerActions}</div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1320px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
