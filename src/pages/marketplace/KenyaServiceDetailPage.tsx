import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  Star,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../lib/authContext';
import { authFetch } from '../../lib/firebase';
import {
  applyPageSeo,
  formatDeliveryType,
  formatPricingModel,
  formatProviderType,
  formatServiceFee,
  type MarketplaceCategory,
  type MarketplaceCounty,
  type MarketplaceProvider,
  type MarketplaceReview,
  type MarketplaceService,
} from './marketplaceShared';

interface KenyaServiceDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function KenyaServiceDetailPage({ slug, onNavigate }: KenyaServiceDetailPageProps) {
  const { user, profile } = useAuth();
  const [service, setService] = useState<MarketplaceService | null>(null);
  const [category, setCategory] = useState<MarketplaceCategory | null>(null);
  const [related, setRelated] = useState<Array<Pick<MarketplaceService, 'id' | 'slug' | 'title' | 'summary' | 'deliveryType'>>>([]);
  const [reviews, setReviews] = useState<MarketplaceReview[]>([]);
  const [providers, setProviders] = useState<MarketplaceProvider[]>([]);
  const [counties, setCounties] = useState<MarketplaceCounty[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Request Assistance Form
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [countySlug, setCountySlug] = useState('');
  const [preferredModel, setPreferredModel] = useState('guided_assistance');
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successRef, setSuccessRef] = useState('');

  // Review Form (authenticated)
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      if (!customerName && profile.fullName) setCustomerName(profile.fullName);
      if (!customerEmail && profile.email) setCustomerEmail(profile.email);
      if (!customerPhone && profile.phone) setCustomerPhone(profile.phone);
    }
  }, [profile]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setSuccessRef('');
    setFormError('');
    Promise.all([
      fetch(`/api/marketplace/services/${encodeURIComponent(slug)}`).then(async (r) => {
        if (r.status === 404) return null;
        return r.json();
      }),
      fetch('/api/marketplace/counties').then((r) => r.json()),
    ])
      .then(([data, cntRes]) => {
        if (!active) return;
        if (!data || !data.service) {
          setNotFound(true);
          return;
        }
        setService(data.service);
        setCategory(data.category ?? null);
        setRelated(Array.isArray(data.relatedServices) ? data.relatedServices : []);
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setProviders(Array.isArray(data.providers) ? data.providers : []);
        setCounties(Array.isArray(cntRes?.counties) ? cntRes.counties : []);
        setPreferredModel(data.service.pricingModel || 'guided_assistance');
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
  }, [slug]);

  useEffect(() => {
    if (!service) return;
    const schemas: Array<Record<string, unknown>> = [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: service.title,
        description: service.seoDescription || service.summary,
        serviceType: service.subcategory || category?.name || 'Digital Assistance',
        provider: {
          '@type': 'Organization',
          name: 'BusinessHub Global',
        },
        areaServed: 'Kenya',
      },
    ];
    if (service.faqs.length > 0) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: service.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      });
    }
    return applyPageSeo({
      title: service.seoTitle || `${service.title} | BusinessHub Global`,
      description: service.seoDescription || service.summary,
      jsonLd: schemas,
    });
  }, [service, category]);

  async function handleSubmitRequest(e: FormEvent) {
    e.preventDefault();
    if (!service) return;
    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      const payload = {
        serviceSlug: service.slug,
        serviceTitle: service.title,
        countySlug,
        providerId: selectedProviderId || undefined,
        customerName,
        customerEmail,
        customerPhone,
        preferredModel,
        description,
      };
      const res = user
        ? await authFetch('/api/marketplace/requests', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
        : await fetch('/api/marketplace/requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error || 'Could not submit request.');
        if (data?.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }
      setSuccessRef(data?.request?.requestRef || 'SUBMITTED');
      setDescription('');
    } catch {
      setFormError('Network error while submitting your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!service || !user) return;
    setReviewBusy(true);
    setReviewMsg('');
    try {
      const res = await authFetch('/api/marketplace/reviews', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: service.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewMsg(data?.error || 'Could not save review.');
        return;
      }
      if (data?.review) {
        setReviews((prev) => [data.review, ...prev]);
        setReviewComment('');
        setReviewMsg('Thank you — your review has been published.');
      }
    } catch {
      setReviewMsg('Failed to post review.');
    } finally {
      setReviewBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16">
        <div className="h-64 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] animate-pulse" />
      </div>
    );
  }

  if (notFound || !service) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0D1C33]">Service not found</h1>
        <p className="text-sm text-[#435061]">This marketplace listing may have been moved or archived.</p>
        <button
          type="button"
          onClick={() => onNavigate('/kenya')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#0D1C33] text-white text-sm font-semibold hover:bg-[#1E4E8C] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Kenya Services
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white">
      {/* Header Band */}
      <section className="bg-[#07111F] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <button type="button" onClick={() => onNavigate('/kenya')} className="hover:text-white cursor-pointer">
              Kenya Services
            </button>
            <span>/</span>
            {category && (
              <>
                <span className="text-slate-300">{category.shortName}</span>
                <span>/</span>
              </>
            )}
            <span className="text-[#B89352]">{service.subcategory || 'Guide'}</span>
          </div>

          <div className="max-w-3xl space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              {service.title}
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">{service.summary}</p>
          </div>

          <div className="flex flex-wrap gap-6 pt-3 border-t border-white/10 text-xs">
            <div>
              <p className="text-slate-400 uppercase tracking-wide">Delivery Mode</p>
              <p className="font-semibold text-white mt-0.5">{formatDeliveryType(service.deliveryType)}</p>
            </div>
            <div>
              <p className="text-slate-400 uppercase tracking-wide">Assistance Fee</p>
              <p className="font-semibold text-[#B89352] mt-0.5 tabular-nums">{formatServiceFee(service)}</p>
            </div>
            <div>
              <p className="text-slate-400 uppercase tracking-wide">Coverage</p>
              <p className="font-semibold text-white mt-0.5">
                {service.countyScope === 'county_specific' ? 'County-Specific (Kenya)' : 'Nationwide (47 Counties)'}
              </p>
            </div>
            <div>
              <p className="text-slate-400 uppercase tracking-wide">Verified Links Reviewed</p>
              <p className="font-semibold text-white mt-0.5 tabular-nums">{service.researchVerifiedAt}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Sticky Request Sidebar */}
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-10">
          {/* Disclaimer Callout */}
          {(service.disclaimer || service.requiresLicense) && (
            <div className="p-5 rounded-lg border border-amber-200 bg-amber-50/70 space-y-2 text-sm text-amber-950">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  {service.requiresLicense
                    ? `Licensed Specialist Notice${service.licenseLabel ? `: ${service.licenseLabel}` : ''}`
                    : 'Important Compliance Notice'}
                </span>
              </div>
              {service.disclaimer && <p className="text-xs leading-relaxed text-amber-900">{service.disclaimer}</p>}
            </div>
          )}

          {/* Problem & How We Assist */}
          <section className="space-y-4">
            {service.problemSolved && (
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D1C33]">Why Clients Need Help</h2>
                <p className="text-sm text-[#435061] leading-relaxed mt-2">{service.problemSolved}</p>
              </div>
            )}
            {service.howWeAssist && (
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D1C33]">How BusinessHub Global Assists</h2>
                <p className="text-sm text-[#435061] leading-relaxed mt-2">{service.howWeAssist}</p>
              </div>
            )}
          </section>

          {/* Official Links */}
          {service.officialLinks.length > 0 && (
            <section className="space-y-3 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">Official Government / Institutional Portals</h2>
              <p className="text-xs text-[#667080]">
                Always verify current requirements and pay official statutory fees directly on the verified portal below.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {service.officialLinks.map((lnk) => (
                  <a
                    key={lnk.url}
                    href={lnk.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 p-4 rounded-md border border-[#E5E0D6] hover:border-[#1E4E8C] transition-colors text-sm font-semibold text-[#0D1C33]"
                  >
                    <span className="truncate">{lnk.label}</span>
                    <ExternalLink className="w-4 h-4 text-[#1E4E8C] shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* Requirements & Deliverables */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-[#E5E0D6]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1C33] mb-3">What You Need</h2>
              <ul className="space-y-2 text-sm text-[#435061]">
                {service.requirements.map((req, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0D1C33] mb-3">Deliverables</h2>
              <ul className="space-y-2 text-sm text-[#435061]">
                {service.deliverables.map((del, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#B89352] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{del}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Process Steps */}
          {service.processSteps.length > 0 && (
            <section className="space-y-3 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">How the Process Works</h2>
              <ol className="space-y-3">
                {service.processSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[#364354]">
                    <span className="font-mono text-xs font-bold w-6 h-6 rounded-full bg-[#0D1C33] text-white flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Fee Transparency */}
          <section className="p-5 rounded-lg bg-[#FAF9F6] border border-[#E5E0D6] space-y-2">
            <h2 className="font-display text-base font-bold text-[#0D1C33]">Fee Transparency</h2>
            <p className="text-xs text-[#435061] leading-relaxed">{service.govFeeNote}</p>
            <p className="text-xs font-semibold text-[#0D1C33]">
              Assistance model: {formatPricingModel(service.pricingModel)}
              {service.serviceFeeAmount && Number(service.serviceFeeAmount) > 0
                ? ` — ${formatServiceFee(service)}`
                : ' — Final scope quoted before work begins.'}
            </p>
          </section>

          {/* Verified Providers for this Category */}
          {providers.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">Available Professionals</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {providers.map((p) => (
                  <div key={p.id} className="p-4 rounded-md border border-[#E5E0D6] space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide">
                      <span className="text-[#1E4E8C]">{formatProviderType(p.providerType)}</span>
                      <span className={p.verificationStatus === 'verified' ? 'text-emerald-700' : 'text-amber-700'}>
                        {p.verificationStatus === 'verified' ? 'Verified' : 'Pending Review'}
                      </span>
                    </div>
                    <p className="font-display text-sm font-bold text-[#0D1C33]">
                      {p.fullName} {p.businessName ? `· ${p.businessName}` : ''}
                    </p>
                    <p className="text-xs text-[#435061]">{p.specialty}</p>
                    <p className="text-xs font-medium text-[#667080]">{p.pricingNote}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* FAQs */}
          {service.faqs.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">Frequently Asked Questions</h2>
              <div className="divide-y divide-[#E5E0D6] border border-[#E5E0D6] rounded-lg">
                {service.faqs.map((faq, i) => (
                  <div key={i} className="p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-[#0D1C33]">{faq.q}</h3>
                    <p className="text-sm text-[#435061] leading-relaxed">{faq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Verified Reviews */}
          <section className="space-y-4 pt-6 border-t border-[#E5E0D6]">
            <h2 className="font-display text-xl font-bold text-[#0D1C33]">Client Reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#667080]">No client reviews published for this service yet.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-4 rounded-md border border-[#E5E0D6] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0D1C33]">
                        {rev.authorName}
                        {rev.isVerifiedPurchase && (
                          <span className="ml-2 text-emerald-700 font-medium">Verified Order</span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[#B89352] font-mono">
                        <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="text-sm text-[#435061]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {user ? (
              <form onSubmit={handleSubmitReview} className="p-4 rounded-md border border-[#E5E0D6] bg-[#FAF9F6] space-y-3">
                <p className="text-xs font-semibold text-[#0D1C33]">Leave a review</p>
                <div className="flex items-center gap-3 text-xs">
                  <label htmlFor="mkt-rev-rating">Rating:</label>
                  <select
                    id="mkt-rev-rating"
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="rounded border border-[#D4CDC0] px-2 py-1 bg-white"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share honest feedback about this service..."
                  className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm bg-white"
                />
                {reviewMsg && <p className="text-xs text-[#364354]">{reviewMsg}</p>}
                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold hover:bg-[#1E4E8C] disabled:opacity-60 cursor-pointer"
                >
                  {reviewBusy ? 'Posting...' : 'Post Review'}
                </button>
              </form>
            ) : (
              <p className="text-xs text-[#667080]">
                <button
                  type="button"
                  onClick={() => onNavigate('/client-login')}
                  className="text-[#1E4E8C] font-semibold hover:underline cursor-pointer"
                >
                  Sign in
                </button>{' '}
                to submit a review for this service.
              </p>
            )}
          </section>

          {/* Related Services */}
          {related.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">Related Kenyan Services</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {related.map((r) => (
                  <button
                    key={r.slug}
                    type="button"
                    onClick={() => onNavigate(`/kenya/service/${r.slug}`)}
                    className="text-left p-4 rounded-md border border-[#E5E0D6] hover:border-[#1E4E8C] transition-colors space-y-1 cursor-pointer"
                  >
                    <p className="font-display text-sm font-bold text-[#0D1C33]">{r.title}</p>
                    <p className="text-xs text-[#435061] line-clamp-2">{r.summary}</p>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4E8C] pt-1">
                      Open guide <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Request Assistance Panel */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">Request Assistance</h2>
              <p className="text-xs text-[#435061] mt-1">
                Submitted directly to our Kenya Operations Desk &amp; CRM. Signed-in clients also track progress inside the Client Portal.
              </p>
            </div>

            {successRef ? (
              <div className="p-5 rounded-md bg-emerald-50 border border-emerald-200 space-y-2 text-sm text-emerald-950">
                <p className="font-bold">Request received: {successRef}</p>
                <p className="text-xs leading-relaxed">
                  Our team will review your details and reach out with next steps, scope confirmation, and quotation where applicable.
                </p>
                <button
                  type="button"
                  onClick={() => setSuccessRef('')}
                  className="text-xs font-semibold text-emerald-800 underline cursor-pointer pt-1"
                >
                  Submit another request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitRequest} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#364354] mb-1">Full Name *</label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Jane Mwangi"
                    className="w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2.5 text-sm"
                  />
                  {fieldErrors.customerName && <p className="text-xs text-red-600 mt-1">{fieldErrors.customerName}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#364354] mb-1">Email Address *</label>
                    <input
                      required
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2.5 text-sm"
                    />
                    {fieldErrors.customerEmail && <p className="text-xs text-red-600 mt-1">{fieldErrors.customerEmail}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#364354] mb-1">Phone / WhatsApp</label>
                    <input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+254 7..."
                      className="w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2.5 text-sm"
                    />
                    {fieldErrors.customerPhone && <p className="text-xs text-red-600 mt-1">{fieldErrors.customerPhone}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#364354] mb-1">County (Optional)</label>
                    <select
                      value={countySlug}
                      onChange={(e) => setCountySlug(e.target.value)}
                      className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">Nationwide / Not specific</option>
                      {counties.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.code} · {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#364354] mb-1">Preferred Model</label>
                    <select
                      value={preferredModel}
                      onChange={(e) => setPreferredModel(e.target.value)}
                      className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="guided_assistance">Guided Assistance</option>
                      <option value="done_for_you">Done-For-You Prep</option>
                      <option value="custom_quote">Custom Quote</option>
                      <option value="hourly_consultation">Hourly Consultation</option>
                      <option value="professional_booking">Licensed Specialist Booking</option>
                    </select>
                  </div>
                </div>

                {providers.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-[#364354] mb-1">Preferred Provider (Optional)</label>
                    <select
                      value={selectedProviderId}
                      onChange={(e) => setSelectedProviderId(e.target.value)}
                      className="w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">Match me with the right specialist</option>
                      {providers.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.fullName} ({formatProviderType(p.providerType)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#364354] mb-1">
                    Describe Your Request *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Share your goals, timeline, and whether this is for an individual or business..."
                    className="w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2.5 text-sm"
                  />
                  {fieldErrors.description && <p className="text-xs text-red-600 mt-1">{fieldErrors.description}</p>}
                </div>

                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2 leading-relaxed">
                  <strong>Security Notice:</strong> Do NOT include eCitizen, iTax, M-Pesa, bank, or social passwords, PINs, or OTP codes in this form.
                </p>

                {formError && <p className="text-xs text-red-600">{formError}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 rounded-md bg-[#0D1C33] text-white text-sm font-semibold hover:bg-[#1E4E8C] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting Request...' : 'Submit Service Request'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
