import { ArrowRight, Check, Info } from 'lucide-react';
import { useState } from 'react';
import { SITE_CONFIG } from '../config/siteConfig';
import { CONTRACT_MODEL_TABS, PRICING_PACKAGES } from '../data/companyData';
import type { ContractModelId } from '../types';

interface PricingPageProps {
  onNavigate: (path: string) => void;
}

const COMPARISON_ROWS = [
  {
    feature: 'Engagement Structure',
    oneTime: 'Fixed project scope',
    monthly: 'Rolling monthly retainer',
    annual: '12-month agreement + SLA',
    enterprise: 'Custom dedicated department',
  },
  {
    feature: 'Primary Use Case',
    oneTime: 'Websites, profiles, single launches',
    monthly: 'Ads, social ops, IT & admin',
    annual: 'Multi-quarter growth & care',
    enterprise: 'Full digital outsourcing',
  },
  {
    feature: 'Account Coordination',
    oneTime: 'Project lead per sprint',
    monthly: 'Assigned coordinator',
    annual: 'Dedicated partner lead',
    enterprise: 'Account director + pod',
  },
  {
    feature: 'Executive Reporting',
    oneTime: 'Launch handover brief',
    monthly: 'Monthly KPI summary',
    annual: 'Quarterly strategy reviews',
    enterprise: 'Custom BI & leadership cadence',
  },
  {
    feature: 'Priority Across All 18 Divisions',
    oneTime: 'Standard scheduling',
    monthly: 'Priority on active scope',
    annual: 'Preferred partner rates',
    enterprise: 'Cross-division flexible allocation',
  },
];

export function PricingPage({ onNavigate }: PricingPageProps) {
  const [activeModel, setActiveModel] = useState<ContractModelId>('one-time');
  const visiblePackages = PRICING_PACKAGES.filter((p) => p.model === activeModel);
  const currentTabMeta = CONTRACT_MODEL_TABS.find((t) => t.id === activeModel);

  return (
    <div className="bg-white">
      <section className="bg-[#07111F] text-white py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-xs font-semibold text-[#B89352] tracking-wide">
            Pricing &amp; Packages · Editable Sample Estimates
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Structured contracts for every stage of digital growth.
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
            Engage BusinessHub Global for a single project, a recurring monthly contract, an
            annual partnership, or full digital department outsourcing.
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
          {/* Transparent pricing notice */}
          <div className="flex items-start gap-3 rounded-md border border-[#E5E0D6] bg-[#FAF9F6] p-4 text-sm text-[#435061]">
            <Info className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
            <p>{SITE_CONFIG.notices.pricingDisclaimer}</p>
          </div>

          {/* Contract model switcher */}
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 p-1.5 bg-[#F2EFE9] rounded-lg w-fit max-w-full">
              {CONTRACT_MODEL_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveModel(tab.id)}
                  className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeModel === tab.id
                      ? 'bg-[#0D1C33] text-white shadow-sm'
                      : 'text-[#435061] hover:text-[#0D1C33]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {currentTabMeta && (
              <p className="text-sm text-[#667080]">{currentTabMeta.subtitle}</p>
            )}
          </div>

          {/* Packages Grid */}
          <div
            className={`grid grid-cols-1 gap-7 ${
              visiblePackages.length === 1
                ? 'max-w-2xl'
                : visiblePackages.length === 2
                ? 'md:grid-cols-2'
                : 'md:grid-cols-3'
            }`}
          >
            {visiblePackages.map((pkg) => (
              <article
                key={pkg.id}
                className={`flex flex-col justify-between p-7 sm:p-8 rounded-lg border ${
                  pkg.highlighted
                    ? 'border-[#0D1C33] bg-[#0D1C33] text-white'
                    : 'border-[#E5E0D6] bg-white text-[#0D1726]'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <p
                      className={`text-xs font-medium ${
                        pkg.highlighted ? 'text-[#B89352]' : 'text-[#667080]'
                      }`}
                    >
                      {pkg.audience}
                    </p>
                    <h2 className="font-display text-2xl font-bold">{pkg.name}</h2>
                  </div>

                  <div>
                    <p className="font-display text-3xl sm:text-4xl font-bold tabular-nums">
                      {pkg.samplePrice}
                    </p>
                    <p
                      className={`text-xs mt-1.5 ${
                        pkg.highlighted ? 'text-slate-400' : 'text-[#667080]'
                      }`}
                    >
                      {pkg.billingNote}
                    </p>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      pkg.highlighted ? 'text-slate-300' : 'text-[#435061]'
                    }`}
                  >
                    {pkg.description}
                  </p>

                  <ul
                    className={`space-y-3 pt-4 border-t ${
                      pkg.highlighted ? 'border-white/15' : 'border-[#E5E0D6]'
                    }`}
                  >
                    {pkg.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            pkg.highlighted ? 'text-[#B89352]' : 'text-[#1E4E8C]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-8 space-y-3">
                  <p
                    className={`text-xs ${
                      pkg.highlighted ? 'text-slate-400' : 'text-[#667080]'
                    }`}
                  >
                    {pkg.slaNote}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(`/quote?model=${encodeURIComponent(pkg.name)}`)
                    }
                    className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      pkg.highlighted
                        ? 'bg-[#B89352] text-[#07111F] hover:bg-[#CAA86A]'
                        : 'bg-[#0D1C33] text-white hover:bg-[#1E4E8C]'
                    }`}
                  >
                    {pkg.ctaLabel}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Comparison Table */}
          <div className="pt-12 space-y-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1C33]">
              Compare Engagement Models
            </h2>
            <div className="overflow-x-auto border border-[#E5E0D6] rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                    <th className="py-4 px-5">Dimension</th>
                    <th className="py-4 px-5">One-Time Project</th>
                    <th className="py-4 px-5">Monthly Retainer</th>
                    <th className="py-4 px-5">Annual Agreement</th>
                    <th className="py-4 px-5">Enterprise Outsourcing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D6]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#FAF9F6]/70">
                      <td className="py-4 px-5 font-semibold text-[#0D1C33]">{row.feature}</td>
                      <td className="py-4 px-5 text-[#435061]">{row.oneTime}</td>
                      <td className="py-4 px-5 text-[#435061]">{row.monthly}</td>
                      <td className="py-4 px-5 text-[#435061]">{row.annual}</td>
                      <td className="py-4 px-5 text-[#435061]">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
