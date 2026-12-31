import { ArrowLeft, ArrowRight, Check, Lock, ShieldCheck } from 'lucide-react';
import { FaqAccordion } from '../components/FaqAccordion';
import { SmartImage } from '../components/SmartImage';
import { SITE_CONFIG } from '../config/siteConfig';
import { SERVICE_DIVISIONS, getDivisionBySlug } from '../data/servicesData';
import { useAuth } from '../lib/authContext';
import { buildLoginRedirectUrl } from '../lib/authRedirect';

interface ServiceDetailPageProps {
  slug: string;
  highlightedService?: string;
  onNavigate: (path: string) => void;
}

const SERVICE_WORKFLOW_STEPS = [
  'Select your service or sub-service offering.',
  'Log in or register a customer account.',
  'Submit your structured project brief.',
  'BusinessHub reviews requirements and feasibility.',
  'Receive a written quote or package confirmation.',
  'Approve scope, timeline, and terms.',
  'Complete payment via the configured payment method.',
  'Project kicks off inside your client dashboard.',
  'Track milestone progress and communicate directly.',
  'Review deliverables and request included revisions.',
  'Approve final handover and download files.',
];

export function ServiceDetailPage({
  slug,
  highlightedService,
  onNavigate,
}: ServiceDetailPageProps) {
  const { user } = useAuth();
  const division = getDivisionBySlug(slug);

  if (!division) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-24 text-center space-y-5">
        <h1 className="font-display text-3xl font-bold text-[#102A72]">Division not found</h1>
        <p className="text-[#64748B]">
          The requested service division could not be located in our catalog.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/services')}
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Services Directory
        </button>
      </div>
    );
  }

  const currentIdx = SERVICE_DIVISIONS.findIndex((d) => d.slug === division.slug);
  const nextDivision = SERVICE_DIVISIONS[(currentIdx + 1) % SERVICE_DIVISIONS.length];

  function handleOrderAction(subServiceName?: string) {
    const orderPath = subServiceName
      ? `/services/${division!.slug}/order?service=${encodeURIComponent(subServiceName)}`
      : `/services/${division!.slug}/order`;
    if (!user) {
      onNavigate(buildLoginRedirectUrl(orderPath, 'login'));
      return;
    }
    onNavigate(orderPath);
  }

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="bg-[#102A72] text-white py-14 lg:py-20 relative overflow-hidden">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bh-brand-bar" />
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-8">
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="inline-flex items-center gap-1.5 text-sm text-blue-100/80 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            All 18 service divisions
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-semibold text-pink-200 tracking-wide">
                  Division {division.code} · {division.cluster}
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
                  {division.name}
                </h1>
                <p className="text-base sm:text-lg text-blue-100/85 leading-relaxed max-w-2xl">
                  {division.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => handleOrderAction(highlightedService)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-md bg-[#E60073] text-white hover:bg-[#7616B8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {!user && <Lock className="w-4 h-4" aria-hidden="true" />}
                  Order This Service
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/pricing')}
                  className="text-sm font-semibold text-white border-b border-white/40 hover:border-pink-300 pb-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  View package options
                </button>
              </div>
              {!user && (
                <p className="text-xs text-blue-100/75">
                  Visitors can browse freely. Ordering or requesting a formal quote requires a free account.
                </p>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="h-64 lg:h-full rounded-xl overflow-hidden border border-white/15">
                <SmartImage
                  src={division.image}
                  alt={division.name}
                  title={`Division ${division.code}: ${division.shortName}`}
                  tone="navy"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overview Meta Strip */}
      <section className="bg-[#F8FAFF] border-b border-[#E3E9F3]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="text-xs text-[#64748B]">Estimated Delivery</p>
            <p className="font-semibold text-[#102A72] mt-1">{division.estimatedDuration}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Pricing Model</p>
            <p className="font-semibold text-[#102A72] mt-1">{division.pricingModel}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Starting Estimate</p>
            <p className="font-semibold text-[#0756D8] mt-1">{division.startingSampleRate}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Who It Is For</p>
            <p className="font-semibold text-[#102A72] mt-1">{division.idealFor.join(' · ')}</p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-20">
          {/* Scope: Benefits & Deliverables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#102A72]">
                Benefits &amp; What Is Included
              </h2>
              <ul className="space-y-3 border-t border-[#E3E9F3] pt-5">
                {division.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-3 text-sm sm:text-[15px] text-[#475569]">
                    <Check className="w-4 h-4 text-[#0756D8] shrink-0 mt-1" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#102A72]">
                Standard Deliverables
              </h2>
              <ul className="space-y-3 border-t border-[#E3E9F3] pt-5">
                {division.deliverables.map((del) => (
                  <li key={del} className="flex items-start gap-3 text-sm sm:text-[15px] text-[#475569]">
                    <Check className="w-4 h-4 text-[#7616B8] shrink-0 mt-1" aria-hidden="true" />
                    <span>{del}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Requirements, Exclusions & Account Safety */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-[#F8FAFF] border border-[#E3E9F3] rounded-xl p-6 sm:p-8">
            <div className="space-y-3">
              <h3 className="font-display text-lg font-bold text-[#102A72]">
                Customer Requirements
              </h3>
              <ul className="space-y-2 text-sm text-[#475569]">
                <li>• Clear project brief, objectives, and target timeline.</li>
                <li>• Existing brand assets, documents, or reference links.</li>
                <li>• Stakeholder feedback during milestone reviews.</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h3 className="font-display text-lg font-bold text-[#102A72]">
                Common Exclusions
              </h3>
              <ul className="space-y-2 text-sm text-[#475569]">
                <li>• Third-party ad spend, domain renewals, or government fees.</li>
                <li>• Dishonest academic work or fabricated credentials.</li>
                <li>• Regulated legal/tax representation unless assigned to a licensed specialist.</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h3 className="font-display text-lg font-bold text-[#102A72] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E60073]" aria-hidden="true" />
                Zero-Password Policy
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                We never request account passwords or one-time verification codes. Whenever platform
                access is required, we use official delegated access or customer-controlled sessions.
              </p>
            </div>
          </div>

          {/* Complete Sub-Service Breakdown */}
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#7616B8]">
                Division {division.code} Services · {division.subServices.length} Specific Offerings
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A72]">
                Choose a specific service to order
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {division.subServices.map((sub) => {
                const isSelected =
                  highlightedService &&
                  highlightedService.toLowerCase() === sub.name.toLowerCase();
                return (
                  <div
                    key={sub.id}
                    className={`flex flex-col justify-between p-6 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-[#0756D8] bg-[#EEF4FF]'
                        : 'border-[#E3E9F3] bg-white hover:border-[#0756D8]/50'
                    }`}
                  >
                    <div className="space-y-2">
                      <p className="text-xs text-[#64748B]">
                        {sub.pricingModel} · {sub.typicalDuration}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#102A72]">{sub.name}</h3>
                      <p className="text-sm text-[#475569] leading-relaxed">{sub.summary}</p>
                    </div>
                    <div className="pt-5">
                      <button
                        type="button"
                        onClick={() => handleOrderAction(sub.name)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0756D8] hover:text-[#7616B8] transition-colors cursor-pointer"
                      >
                        Order {sub.name}
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-[#64748B]">{SITE_CONFIG.notices.pricingDisclaimer}</p>
          </div>

          {/* 11-Step Actual Process */}
          <div className="space-y-6 border-t border-[#E3E9F3] pt-14">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0756D8]">How Delivery Works</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A72]">
                Our transparent 11-step service workflow
              </h2>
            </div>
            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4 text-sm text-[#475569]">
              {SERVICE_WORKFLOW_STEPS.map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="font-mono text-xs font-semibold text-[#0756D8] tabular-nums mt-0.5">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Division FAQ */}
          {division.faq.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-[#E3E9F3] pt-14">
              <div className="lg:col-span-4 space-y-2">
                <h2 className="font-display text-2xl font-bold text-[#102A72]">Division FAQ</h2>
                <p className="text-sm text-[#64748B]">
                  Common questions before scoping {division.shortName}.
                </p>
              </div>
              <div className="lg:col-span-8">
                <FaqAccordion items={division.faq} defaultOpenIndex={0} />
              </div>
            </div>
          )}

          {/* Next Division */}
          <div className="pt-10 border-t border-[#E3E9F3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#64748B]">Next division in catalog</p>
              <p className="font-display text-xl font-bold text-[#102A72]">
                {nextDivision.code}. {nextDivision.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/services/${nextDivision.slug}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md border border-[#E3E9F3] text-[#102A72] hover:bg-[#0756D8] hover:text-white hover:border-[#0756D8] transition-colors cursor-pointer whitespace-nowrap"
            >
              Explore next division
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
