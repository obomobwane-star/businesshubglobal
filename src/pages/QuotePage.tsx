import { ArrowUpRight } from 'lucide-react';
import { InquiryForm } from '../components/InquiryForm';
import { buildWhatsAppUrl, SITE_CONFIG } from '../config/siteConfig';

interface QuotePageProps {
  initialDivisionSlug?: string;
  initialSubService?: string;
  initialContractModel?: string;
}

export function QuotePage({
  initialDivisionSlug,
  initialSubService,
  initialContractModel,
}: QuotePageProps) {
  return (
    <div className="bg-[#FAF9F6] min-h-[75vh]">
      <section className="bg-[#07111F] text-white py-14 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-4">
          <p className="text-xs font-semibold text-[#B89352] tracking-wide">
            Service Request &amp; Quote Intake
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Request a tailored proposal.
          </h1>
          <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
            Outline your goals, preferred timeline, and relevant service division. We structure
            clear written scopes covering deliverables, milestones, and final pricing.
          </p>
        </div>
      </section>

      <section className="py-12 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 bg-white border border-[#E5E0D6] rounded-lg p-6 sm:p-10">
            <InquiryForm
              mode="service_quote"
              initialDivisionSlug={initialDivisionSlug}
              initialSubService={initialSubService}
              initialContractModel={initialContractModel}
            />
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 sm:p-7 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0D1C33]">What happens next</h2>
              <ol className="space-y-3 text-sm text-[#435061]">
                <li>
                  <span className="font-mono text-xs text-[#1E4E8C] mr-2">01.</span>
                  Intake reference is generated immediately for tracking.
                </li>
                <li>
                  <span className="font-mono text-xs text-[#1E4E8C] mr-2">02.</span>
                  A coordinator reviews scope across the relevant division(s).
                </li>
                <li>
                  <span className="font-mono text-xs text-[#1E4E8C] mr-2">03.</span>
                  You receive a written proposal confirming deliverables, timeline, and fees.
                </li>
              </ol>
            </div>

            <div className="bg-[#0D1C33] text-white rounded-lg p-6 sm:p-7 space-y-4">
              <h2 className="font-display text-lg font-bold">Direct WhatsApp Inquiry</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Prefer a faster conversation before writing a full brief? Open a pre-filled
                WhatsApp chat (configurable placeholder number).
              </p>
              <a
                href={buildWhatsAppUrl(
                  'Hello BusinessHub Global, I would like to request a quote for digital services.'
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#B89352] text-[#07111F] hover:bg-[#CAA86A] transition-colors whitespace-nowrap"
              >
                Open WhatsApp Chat
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <div className="text-xs text-[#667080] space-y-1 px-1">
              <p className="font-medium text-[#364354]">Configurable Contact Placeholders</p>
              <p>{SITE_CONFIG.contact.email}</p>
              <p>{SITE_CONFIG.contact.phoneDisplay}</p>
              <p>{SITE_CONFIG.contact.hours}</p>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
