import { ArrowUpRight, Mail, MapPin, Phone, Clock } from 'lucide-react';
import { InquiryForm } from '../components/InquiryForm';
import { buildWhatsAppUrl, SITE_CONFIG } from '../config/siteConfig';

interface ContactPageProps {
  onNavigate: (path: string) => void;
}

export function ContactPage({ onNavigate }: ContactPageProps) {
  return (
    <div className="bg-[#FAF9F6] min-h-[75vh]">
      <section className="bg-[#07111F] text-white py-14 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-4">
          <p className="text-xs font-semibold text-[#B89352] tracking-wide">Contact Us</p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Speak with BusinessHub Global.
          </h1>
          <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
            Reach out for consultations, partnership inquiries, corporate tenders, or general
            questions. All contact details below are editable placeholders configured in{' '}
            <code className="text-xs bg-white/10 px-1.5 py-0.5 rounded">siteConfig.ts</code>.
          </p>
        </div>
      </section>

      <section className="py-12 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Contact Details */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-7 space-y-6">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">
                Direct Channels (Configurable)
              </h2>

              <div className="space-y-5 text-sm">
                <div className="flex items-start gap-3.5">
                  <Mail className="w-5 h-5 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0D1C33]">Business Email</p>
                    <a
                      href={`mailto:${SITE_CONFIG.contact.email}`}
                      className="text-[#435061] hover:text-[#1E4E8C] break-all"
                    >
                      {SITE_CONFIG.contact.email}
                    </a>
                    <p className="text-xs text-[#667080] mt-1">
                      Contracts &amp; Enterprise: {SITE_CONFIG.contact.partnershipsEmail}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Phone className="w-5 h-5 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0D1C33]">Phone &amp; WhatsApp</p>
                    <p className="text-[#435061]">{SITE_CONFIG.contact.phoneDisplay}</p>
                    <a
                      href={buildWhatsAppUrl(
                        'Hello BusinessHub Global, I would like to book a consultation.'
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4E8C] hover:text-[#0D1C33] mt-1.5"
                    >
                      Launch WhatsApp inquiry
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <MapPin className="w-5 h-5 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0D1C33]">Operations Desk</p>
                    <p className="text-[#435061]">{SITE_CONFIG.contact.officeLabel}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Clock className="w-5 h-5 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0D1C33]">Operating Hours</p>
                    <p className="text-[#435061]">{SITE_CONFIG.contact.hours}</p>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-[#E5E0D6] space-y-2.5">
                <p className="text-xs font-semibold text-[#667080]">Social Channels</p>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {SITE_CONFIG.social.map((s) => (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#364354] hover:text-[#1E4E8C] transition-colors"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E5E0D6] rounded-lg p-7 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0D1C33]">
                Need a detailed project quote?
              </h2>
              <p className="text-sm text-[#435061]">
                Use the full quote intake form to select your exact service division, engagement
                model, and budget range.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/quote')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#0D1C33] cursor-pointer"
              >
                Open Request a Quote form
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* General Inquiry Form */}
          <div className="lg:col-span-7 bg-white border border-[#E5E0D6] rounded-lg p-6 sm:p-10">
            <h2 className="font-display text-2xl font-bold text-[#0D1C33] mb-2">
              Send a message or request a consultation
            </h2>
            <p className="text-sm text-[#435061] mb-6">
              Share your question below and we will log it with an immediate tracking reference.
            </p>
            <InquiryForm mode="general_contact" submitLabel="Send Message" />
          </div>
        </div>
      </section>
    </div>
  );
}
