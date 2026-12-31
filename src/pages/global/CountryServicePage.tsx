import { ArrowLeft, ArrowRight, ExternalLink, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../lib/authContext';
import { authFetch } from '../../lib/firebase';
import {
  applyIntlSeo,
  formatAvailability,
  formatIntlDelivery,
  type IntlCountry,
  type IntlPackage,
  type IntlRegion,
  type IntlResearchSource,
  type IntlService,
} from './intlShared';

interface CountryServicePageProps {
  countrySlug: string;
  onNavigate: (path: string) => void;
}

export function CountryServicePage({ countrySlug, onNavigate }: CountryServicePageProps) {
  const { user, profile } = useAuth();
  const [country, setCountry] = useState<IntlCountry | null>(null);
  const [regions, setRegions] = useState<IntlRegion[]>([]);
  const [localizedServices, setLocalizedServices] = useState<IntlService[]>([]);
  const [remoteServices, setRemoteServices] = useState<IntlService[]>([]);
  const [sources, setSources] = useState<IntlResearchSource[]>([]);
  const [packages, setPackages] = useState<IntlPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Country request form
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [serviceTitle, setServiceTitle] = useState('');
  const [customerType, setCustomerType] = useState('individual');
  const [urgency, setUrgency] = useState('standard');
  const [regionName, setRegionName] = useState('');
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
    let active = true;
    setLoading(true);
    setNotFound(false);
    setDoneRef('');
    fetch(`/api/intl/countries/${encodeURIComponent(countrySlug)}`)
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (!data?.country) {
          setNotFound(true);
          return;
        }
        setCountry(data.country);
        setRegions(Array.isArray(data.regions) ? data.regions : []);
        setLocalizedServices(Array.isArray(data.localizedServices) ? data.localizedServices : []);
        setRemoteServices(Array.isArray(data.remoteServices) ? data.remoteServices : []);
        setSources(Array.isArray(data.researchSources) ? data.researchSources : []);
        setPackages(Array.isArray(data.packages) ? data.packages : []);
        setServiceTitle(`${data.country.name} Online Service Assistance`);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [countrySlug]);

  useEffect(() => {
    if (!country) return;
    return applyIntlSeo({
      title: country.seoTitle || `${country.name} Online Services | BusinessHub Global`,
      description: country.seoDescription || country.introduction.slice(0, 160),
      canonicalPath: `/#/global/${country.slug}`,
      hreflang: country.defaultLocale,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: `BusinessHub Global Services — ${country.name}`,
        description: country.introduction,
        areaServed: country.name,
      },
    });
  }, [country]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!country) return;
    setBusy(true);
    setErr('');
    try {
      const payload = {
        countrySlug: country.slug,
        regionName,
        serviceTitle,
        customerType,
        preferredLanguage: country.supportedLanguages[0] || 'English',
        preferredCurrency: country.defaultCurrency,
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
      setErr('Network error while submitting.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16">
        <div className="h-64 rounded-lg border border-slate-200 bg-slate-50 animate-pulse" />
      </div>
    );
  }

  if (notFound || !country) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0B1528]">Country guide not found</h1>
        <button
          type="button"
          onClick={() => onNavigate('/global')}
          className="px-5 py-2.5 rounded-md bg-[#0B1528] text-white text-sm font-semibold cursor-pointer"
        >
          Back to International Marketplace
        </button>
      </div>
    );
  }

  const avail = formatAvailability(country.availabilityStatus);

  return (
    <div className="bg-white">
      <section className="bg-[#060D1A] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-5">
          <button
            type="button"
            onClick={() => onNavigate('/global')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            All International Markets
          </button>
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-xs text-[#C6A15B]">
              {country.isoCode} · {country.subregion.toUpperCase()} · {avail.label.toUpperCase()}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold">{country.name} Online Services</h1>
            <p className="text-base text-slate-300 leading-relaxed">{country.introduction}</p>
          </div>
          <div className="flex flex-wrap gap-6 pt-3 border-t border-white/10 text-xs">
            <div>
              <p className="text-slate-400">Currency</p>
              <p className="font-semibold text-white mt-0.5">{country.defaultCurrency} ({country.currencySymbol.trim()})</p>
            </div>
            <div>
              <p className="text-slate-400">Time Zone</p>
              <p className="font-semibold text-white mt-0.5">{country.timeZone}</p>
            </div>
            <div>
              <p className="text-slate-400">Languages</p>
              <p className="font-semibold text-white mt-0.5">{country.supportedLanguages.join(', ')}</p>
            </div>
            <div>
              <p className="text-slate-400">Tax Regime</p>
              <p className="font-semibold text-white mt-0.5">{country.taxLabel}</p>
            </div>
            {country.officialPortalUrl && (
              <a
                href={country.officialPortalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#C6A15B] text-[#060D1A] font-semibold hover:bg-[#D4B16C]"
              >
                {country.officialPortalLabel || 'Official Portal'}
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-10">
          <div className="p-5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs text-amber-950 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Regulatory &amp; Availability Notice ({country.name})</span>
            </div>
            <p className="leading-relaxed">{country.complianceNotes}</p>
          </div>

          {country.slug === 'kenya' && (
            <div className="p-6 rounded-lg bg-[#0B1528] text-white space-y-3">
              <h2 className="font-display text-lg font-bold">Looking for Kenya&apos;s Full 57-Service &amp; 47-County Marketplace?</h2>
              <p className="text-xs text-slate-300">
                Access eCitizen, KRA iTax, BRS, AGPO, KUCCPS/HELB, NTSA, Ardhisasa, SHA/NSSF, and M-Pesa Daraja services directly.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/kenya')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#C6A15B] text-[#060D1A] text-xs font-semibold cursor-pointer"
              >
                Open Kenya Marketplace <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {localizedServices.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#0B1528]">Verified Country-Specific Services</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {localizedServices.map((svc) => (
                  <button
                    key={svc.slug}
                    type="button"
                    onClick={() => onNavigate(`/global/service/${svc.slug}?country=${country.slug}`)}
                    className="text-left p-5 rounded-lg border border-slate-200 hover:border-[#1D4ED8] space-y-2 cursor-pointer"
                  >
                    <p className="text-[11px] font-semibold text-[#1D4ED8] uppercase">
                      {formatAvailability(svc.availabilityStatus || 'available').label}
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#0B1528]">
                      {svc.displayTitle || svc.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{svc.displaySummary || svc.summary}</p>
                    {svc.officialPortalUrl && (
                      <p className="text-[11px] font-mono text-slate-400 truncate">{svc.officialPortalLabel || svc.officialPortalUrl}</p>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {regions.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-slate-200">
              <h2 className="font-display text-xl font-bold text-[#0B1528]">Regions, States &amp; Cities</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {regions.map((r) => (
                  <div key={r.slug} className="p-4 rounded-md border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-[#0B1528]">{r.name}</span>
                      <span className="uppercase text-[10px] text-slate-500">{r.regionType}</span>
                    </div>
                    <p className="text-slate-600">{r.onlineReadinessNote}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-4 pt-6 border-t border-slate-200">
            <h2 className="font-display text-xl font-bold text-[#0B1528]">Remote Services Available in {country.name}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {remoteServices.slice(0, 12).map((svc) => (
                <button
                  key={svc.slug}
                  type="button"
                  onClick={() => onNavigate(`/global/service/${svc.slug}?country=${country.slug}`)}
                  className="text-left p-4 rounded-md border border-slate-200 hover:border-[#0B1528] space-y-1 cursor-pointer"
                >
                  <p className="text-[10px] font-semibold uppercase text-[#1D4ED8]">{formatIntlDelivery(svc.deliveryType)}</p>
                  <p className="font-display text-sm font-bold text-[#0B1528]">{svc.title}</p>
                  <p className="text-xs text-slate-600 line-clamp-2">{svc.summary}</p>
                </button>
              ))}
            </div>
          </section>

          {sources.length > 0 && (
            <section className="space-y-3 pt-6 border-t border-slate-200">
              <h2 className="font-display text-xl font-bold text-[#0B1528]">Verified Official Reference Sources</h2>
              <div className="space-y-2">
                {sources.map((src) => (
                  <a
                    key={src.id}
                    href={src.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 p-3.5 rounded-md border border-slate-200 hover:border-[#1D4ED8] text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#0B1528]">{src.sourceName}</p>
                      <p className="text-slate-500 mt-0.5">Last checked: {src.lastCheckedAt}</p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-lg border border-slate-200 bg-slate-50 p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0B1528]">Request Help in {country.name}</h2>
            <p className="text-xs text-slate-600">
              Default currency: <strong>{country.defaultCurrency}</strong>. Scope, local specialist licensing, and pricing confirmed before work begins.
            </p>
            {doneRef ? (
              <div className="p-4 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-2">
                <p className="font-bold">Request saved: {doneRef}</p>
                <p>Our international desk has logged your request in CRM and will respond with next steps.</p>
                <button type="button" onClick={() => setDoneRef('')} className="font-semibold underline cursor-pointer">
                  Send another request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Full name *" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm" />
                <input required type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="Email address *" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm" />
                <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone / WhatsApp (optional)" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm" />
                <input value={serviceTitle} onChange={(e) => setServiceTitle(e.target.value)} placeholder="Service needed" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm" />
                <div className="grid grid-cols-2 gap-2.5">
                  <select value={customerType} onChange={(e) => setCustomerType(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs">
                    <option value="individual">Individual</option>
                    <option value="entrepreneur">Entrepreneur</option>
                    <option value="company">Company / SME</option>
                    <option value="student">Student</option>
                    <option value="immigrant">Immigrant / Expat</option>
                    <option value="family">Family</option>
                    <option value="nonprofit">Nonprofit / NGO</option>
                  </select>
                  <select value={urgency} onChange={(e) => setUrgency(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs">
                    <option value="standard">Standard timeline</option>
                    <option value="priority">Priority</option>
                    <option value="urgent">Urgent triage</option>
                  </select>
                </div>
                {regions.length > 0 && (
                  <select value={regionName} onChange={(e) => setRegionName(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs">
                    <option value="">Select state / region / city (optional)</option>
                    {regions.map((r) => (
                      <option key={r.slug} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                )}
                <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your task, deadline, and goals (never share passwords or OTPs)..." className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
                <label className="flex items-start gap-2 text-[11px] text-slate-600">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
                  <span>I understand BusinessHub Global is an independent platform, regulated advice requires licensed pros, and I will never share login passwords or MFA codes.</span>
                </label>
                {err && <p className="text-xs text-red-600">{err}</p>}
                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-md bg-[#0B1528] text-white text-sm font-semibold hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer">
                  {busy ? 'Submitting...' : 'Submit International Request'}
                </button>
              </form>
            )}

            {packages.length > 0 && (
              <div className="pt-4 border-t border-slate-200 text-xs text-slate-500">
                <p className="font-semibold text-[#0B1528] mb-1">Available engagement models:</p>
                <p>{packages.slice(0, 3).map((p) => p.name).join(' · ')}</p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
