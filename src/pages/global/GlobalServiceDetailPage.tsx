import { ArrowLeft, CheckCircle2, ExternalLink, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../lib/authContext';
import { authFetch } from '../../lib/firebase';
import {
  applyIntlSeo,
  formatAvailability,
  formatIntlDelivery,
  formatIntlPricing,
  type IntlCategory,
  type IntlCountry,
  type IntlService,
} from './intlShared';

interface GlobalServiceDetailPageProps {
  slug: string;
  countrySlug?: string;
  onNavigate: (path: string) => void;
}

export function GlobalServiceDetailPage({
  slug,
  countrySlug,
  onNavigate,
}: GlobalServiceDetailPageProps) {
  const { user, profile } = useAuth();
  const [service, setService] = useState<IntlService | null>(null);
  const [category, setCategory] = useState<IntlCategory | null>(null);
  const [overrides, setOverrides] = useState<Array<{
    countrySlug: string;
    availabilityStatus: string;
    localTitle: string;
    officialPortalLabel: string;
    officialPortalUrl: string;
    currency: string;
  }>>([]);
  const [countries, setCountries] = useState<IntlCountry[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCountry, setSelectedCountry] = useState(countrySlug || 'worldwide');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerType, setCustomerType] = useState('individual');
  const [urgency, setUrgency] = useState('standard');
  const [description, setDescription] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [doneRef, setDoneRef] = useState('');

  useEffect(() => {
    if (profile) {
      if (!customerName && profile.fullName) setCustomerName(profile.fullName);
      if (!customerEmail && profile.email) setCustomerEmail(profile.email);
    }
  }, [profile]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`/api/intl/services/${encodeURIComponent(slug)}${countrySlug ? `?country=${encodeURIComponent(countrySlug)}` : ''}`).then(async (r) => (r.ok ? r.json() : null)),
      fetch('/api/intl/countries').then((r) => r.json()),
    ])
      .then(([data, cntRes]) => {
        setService(data?.service ?? null);
        setCategory(data?.category ?? null);
        setOverrides(Array.isArray(data?.countryOverrides) ? data.countryOverrides : []);
        setCountries(Array.isArray(cntRes?.countries) ? cntRes.countries : []);
      })
      .finally(() => setLoading(false));
  }, [slug, countrySlug]);

  useEffect(() => {
    if (!service) return;
    return applyIntlSeo({
      title: `${service.title} | BusinessHub Global`,
      description: service.summary.slice(0, 160),
      canonicalPath: `/global/service/${service.slug}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: service.title,
        description: service.summary,
        serviceType: service.subcategory || category?.name || 'Digital Service',
        provider: { '@type': 'Organization', name: 'BusinessHub Global' },
      },
    });
  }, [service, category]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!service) return;
    setBusy(true);
    setErr('');
    const matchedCountry = countries.find((c) => c.slug === selectedCountry);
    try {
      const payload = {
        countrySlug: selectedCountry,
        serviceSlug: service.slug,
        serviceTitle: service.title,
        customerType,
        preferredCurrency: matchedCountry?.defaultCurrency || 'USD',
        urgency,
        customerName,
        customerEmail,
        customerPhone,
        description,
        consentAccepted: consent,
      };
      const res = user
        ? await authFetch('/api/intl/requests', { method: 'POST', body: JSON.stringify(payload) })
        : await fetch('/api/intl/requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
      const data = await res.json();
      if (!res.ok) {
        setErr(data?.error || 'Could not submit request.');
        return;
      }
      setDoneRef(data?.request?.requestRef || 'SUBMITTED');
      setDescription('');
    } catch {
      setErr('Network error.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16">
        <div className="h-64 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] animate-pulse" />
      </div>
    );
  }
  if (!service) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0D1C33]">Service not found</h1>
        <button type="button" onClick={() => onNavigate('/global')} className="px-5 py-2.5 rounded-md bg-[#0D1C33] text-white text-sm font-semibold cursor-pointer">
          Back to Global Services
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <section className="bg-[#07111F] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-4">
          <button type="button" onClick={() => onNavigate('/global')} className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer">
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            International Marketplace
          </button>
          <p className="font-mono text-xs text-[#B89352]">
            {category ? `${category.code}. ${category.shortName.toUpperCase()}` : 'GLOBAL SERVICE'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold max-w-3xl">{service.title}</h1>
          <p className="text-base text-slate-300 max-w-2xl leading-relaxed">{service.summary}</p>
          <div className="flex flex-wrap gap-6 pt-3 border-t border-white/10 text-xs">
            <div>
              <p className="text-slate-400">Delivery Mode</p>
              <p className="font-semibold text-white mt-0.5">{formatIntlDelivery(service.deliveryType)}</p>
            </div>
            <div>
              <p className="text-slate-400">Commercial Model</p>
              <p className="font-semibold text-[#B89352] mt-0.5">{formatIntlPricing(service.pricingModel)}</p>
            </div>
            <div>
              <p className="text-slate-400">Remote Capability</p>
              <p className="font-semibold text-white mt-0.5">{service.remoteAvailable ? 'Available Worldwide' : 'Local / In-Country'}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-10">
          {(service.disclaimer || service.requiresLicense) && (
            <div className="p-5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs text-amber-950 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>{service.licenseLabel || 'Compliance & Scope Notice'}</span>
              </div>
              <p className="leading-relaxed">{service.disclaimer}</p>
            </div>
          )}

          <div className="space-y-4 text-sm text-[#435061] leading-relaxed">
            {service.problemSolved && (
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D1C33] mb-2">What Problem This Solves</h2>
                <p>{service.problemSolved}</p>
              </div>
            )}
            {service.howWeAssist && (
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D1C33] mb-2">How BusinessHub Global Helps</h2>
                <p>{service.howWeAssist}</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-[#E5E0D6]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1C33] mb-3">Requirements</h2>
              <ul className="space-y-2 text-sm text-[#435061]">
                {service.requirements.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1C33] mb-3">Deliverables</h2>
              <ul className="space-y-2 text-sm text-[#435061]">
                {service.deliverables.map((d, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#B89352] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {overrides.length > 0 && (
            <section className="space-y-3 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">Country-Specific Verified Pages</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {overrides.map((ov) => (
                  <div key={ov.countrySlug} className="p-4 rounded-md border border-[#E5E0D6] text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/global/${ov.countrySlug}`)}
                        className="font-display text-sm font-bold text-[#0D1C33] hover:text-[#1E4E8C] cursor-pointer capitalize"
                      >
                        {ov.countrySlug.replace(/-/g, ' ')}
                      </button>
                      <span className={formatAvailability(ov.availabilityStatus).cls}>
                        {formatAvailability(ov.availabilityStatus).label}
                      </span>
                    </div>
                    <p className="text-[#435061]">{ov.localTitle}</p>
                    {ov.officialPortalUrl && (
                      <a href={ov.officialPortalUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1E4E8C] font-semibold">
                        {ov.officialPortalLabel || 'Official Portal'} <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0D1C33]">Start a Service Request</h2>
            {doneRef ? (
              <div className="p-4 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-2">
                <p className="font-bold">Request saved: {doneRef}</p>
                <p>Logged to our CRM and international desk. We will confirm scope and quotation prior to any work.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <select value={selectedCountry} onChange={(e) => setSelectedCountry(e.target.value)} className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2.5 text-sm">
                  <option value="worldwide">Worldwide (Remote Hub)</option>
                  {countries.filter((c) => c.slug !== 'worldwide').map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name} ({c.defaultCurrency})</option>
                  ))}
                </select>
                <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Full name *" className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2.5 text-sm" />
                <input required type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="Email address *" className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2.5 text-sm" />
                <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone / WhatsApp" className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2.5 text-sm" />
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={customerType} onChange={(e) => setCustomerType(e.target.value)} className="rounded-md border border-[#D4CDC0] bg-white px-2.5 py-2 text-xs">
                    <option value="individual">Individual</option>
                    <option value="entrepreneur">Entrepreneur</option>
                    <option value="company">Company</option>
                    <option value="student">Student</option>
                    <option value="immigrant">Immigrant</option>
                    <option value="family">Family</option>
                    <option value="nonprofit">Nonprofit</option>
                  </select>
                  <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className="rounded-md border border-[#D4CDC0] bg-white px-2.5 py-2 text-xs">
                    <option value="standard">Standard</option>
                    <option value="priority">Priority</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your needs and deadline (no passwords/OTPs)..." className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm" />
                <label className="flex items-start gap-2 text-[11px] text-[#435061]">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
                  <span>I understand this is an independent platform, regulated matters need licensed pros, and I will not share passwords or OTPs.</span>
                </label>
                {err && <p className="text-xs text-red-600">{err}</p>}
                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-md bg-[#0D1C33] text-white text-sm font-semibold hover:bg-[#1E4E8C] disabled:opacity-60 cursor-pointer">
                  {busy ? 'Submitting...' : 'Submit Request'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
