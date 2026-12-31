import { ArrowLeft, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { EmailVerificationBanner } from '../components/AuthGateNotice';
import { PRICING_PACKAGES } from '../data/companyData';
import { SERVICE_DIVISIONS, getDivisionBySlug } from '../data/servicesData';
import { useAuth } from '../lib/authContext';
import { buildLoginRedirectUrl } from '../lib/authRedirect';
import { formatUserFriendlyFirestoreError } from '../lib/firebase';
import { createOrder } from '../lib/firestoreService';

interface ServiceOrderPageProps {
  divisionSlug?: string;
  initialService?: string;
  initialPackage?: string;
  initialRequestType?: 'service_order' | 'formal_quote' | 'consultation' | 'project_brief';
  onNavigate: (path: string) => void;
}

const BUDGET_OPTIONS = [
  'Under $500',
  '$500 – $1,500',
  '$1,500 – $5,000',
  '$5,000 – $15,000',
  '$15,000+',
  'Need custom assessment',
];

const TIMELINE_OPTIONS = [
  'Urgent (1 – 2 weeks)',
  'Standard (3 – 6 weeks)',
  'Quarterly / Flexible',
  'Ongoing monthly retainer',
];

export function ServiceOrderPage({
  divisionSlug,
  initialService,
  initialPackage,
  initialRequestType = 'service_order',
  onNavigate,
}: ServiceOrderPageProps) {
  const { user, profile, loading, emailVerified } = useAuth();
  const matchedDivision = divisionSlug ? getDivisionBySlug(divisionSlug) : undefined;

  const [selectedDivisionSlug, setSelectedDivisionSlug] = useState(
    matchedDivision?.slug || SERVICE_DIVISIONS[0].slug
  );
  const [serviceName, setServiceName] = useState(
    initialService || matchedDivision?.name || SERVICE_DIVISIONS[0].name
  );
  const [packageName, setPackageName] = useState(initialPackage || 'Custom Quote');
  const [requestType, setRequestType] = useState<
    'service_order' | 'formal_quote' | 'consultation' | 'project_brief'
  >(initialRequestType);
  const [country, setCountry] = useState('');
  const [budgetRange, setBudgetRange] = useState(BUDGET_OPTIONS[1]);
  const [preferredTimeline, setPreferredTimeline] = useState(TIMELINE_OPTIONS[1]);
  const [projectBrief, setProjectBrief] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<{ id: string; referenceCode: string } | null>(
    null
  );

  useEffect(() => {
    if (!loading && !user) {
      const current =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : '/request-service';
      onNavigate(buildLoginRedirectUrl(current, 'login'));
    }
  }, [loading, user, onNavigate]);

  useEffect(() => {
    if (profile?.country && !country) {
      setCountry(profile.country);
    }
  }, [profile, country]);

  const currentDivision =
    getDivisionBySlug(selectedDivisionSlug) || SERVICE_DIVISIONS[0];

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-[#F8FAFF] flex items-center justify-center p-8 text-sm text-[#64748B]">
        Verifying your account session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[60vh] bg-[#F8FAFF] flex items-center justify-center p-8">
        <div className="max-w-md w-full bg-white border border-[#E3E9F3] rounded-xl p-8 text-center space-y-4">
          <Lock className="w-6 h-6 text-[#0756D8] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold text-[#102A72]">Sign in required</h1>
          <p className="text-sm text-[#64748B]">
            Redirecting you to sign in so your service request is linked securely to your account.
          </p>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user || !profile) return;
    setError('');

    if (!emailVerified) {
      setError('Please verify your email address before submitting an order.');
      return;
    }
    if (projectBrief.trim().length < 15) {
      setError('Please share at least 15 characters describing your requirements.');
      return;
    }

    setBusy(true);
    try {
      const result = await createOrder({
        ownerId: user.uid,
        customerEmail: profile.email || user.email || '',
        customerName: profile.fullName || user.displayName || 'Customer',
        serviceSlug: currentDivision.slug,
        serviceName: serviceName.trim() || currentDivision.name,
        divisionSlug: currentDivision.slug,
        packageName,
        country: country.trim() || 'Global',
        budgetRange,
        preferredTimeline,
        projectBrief: projectBrief.trim(),
        additionalNotes: additionalNotes.trim(),
        requestType,
      });
      setCreatedOrder(result);
    } catch (err) {
      setError(formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-[#E3E9F3] bg-white px-3.5 py-2.5 text-sm text-[#172033] placeholder:text-[#64748B] focus:border-[#0756D8] focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15';

  return (
    <div className="bg-[#F8FAFF] min-h-[80vh]">
      <section className="bg-[#102A72] text-white py-14 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0756D8] via-[#E60073] to-[#7616B8]"
        />
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-4">
          <button
            type="button"
            onClick={() => onNavigate(`/services/${currentDivision.slug}`)}
            className="inline-flex items-center gap-1.5 text-sm text-blue-100/80 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to {currentDivision.shortName}
          </button>
          <p className="text-xs font-semibold text-pink-200 tracking-wide">
            Authenticated Service Order &amp; Brief
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight max-w-3xl">
            {createdOrder ? 'Order submitted successfully' : `Order: ${serviceName}`}
          </h1>
          <p className="text-sm sm:text-base text-blue-100/85 max-w-2xl">
            Signed in as {profile?.fullName || user.displayName || user.email}. Your order is stored
            privately in your BusinessHub Global account and tracked inside your dashboard.
          </p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-6">
          <EmailVerificationBanner />

          {createdOrder ? (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-8 sm:p-12 text-center space-y-5 max-w-2xl mx-auto">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" aria-hidden="true" />
              <div className="space-y-2">
                <p className="text-xs font-mono text-[#0756D8] font-semibold">
                  Reference: {createdOrder.referenceCode}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#102A72]">
                  Your request is queued for review
                </h2>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  Our coordinators will review your brief and respond with a written scope or formal
                  quote inside your dashboard. No payment has been charged yet.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/orders')}
                  className="px-6 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer"
                >
                  View My Orders
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="px-6 py-2.5 text-sm font-semibold rounded-md border border-[#E3E9F3] text-[#102A72] hover:border-[#0756D8] cursor-pointer"
                >
                  Browse More Services
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={handleSubmit}
                className="lg:col-span-8 bg-white border border-[#E3E9F3] rounded-xl p-6 sm:p-9 space-y-5"
              >
                {error && (
                  <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ord-type" className="block text-xs font-semibold text-[#172033] mb-1.5">
                      Request type
                    </label>
                    <select
                      id="ord-type"
                      value={requestType}
                      onChange={(e) => setRequestType(e.target.value as typeof requestType)}
                      className={inputClass}
                    >
                      <option value="service_order">Place Service Order</option>
                      <option value="formal_quote">Request Formal Quote</option>
                      <option value="consultation">Book Consultation</option>
                      <option value="project_brief">Submit Project Brief</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ord-division" className="block text-xs font-semibold text-[#172033] mb-1.5">
                      Service division
                    </label>
                    <select
                      id="ord-division"
                      value={selectedDivisionSlug}
                      onChange={(e) => {
                        const next = getDivisionBySlug(e.target.value);
                        setSelectedDivisionSlug(e.target.value);
                        if (next) setServiceName(next.name);
                      }}
                      className={inputClass}
                    >
                      {SERVICE_DIVISIONS.map((d) => (
                        <option key={d.slug} value={d.slug}>
                          {d.code}. {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ord-service" className="block text-xs font-semibold text-[#172033] mb-1.5">
                      Specific service
                    </label>
                    <input
                      id="ord-service"
                      type="text"
                      value={serviceName}
                      onChange={(e) => setServiceName(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="ord-package" className="block text-xs font-semibold text-[#172033] mb-1.5">
                      Package option
                    </label>
                    <select
                      id="ord-package"
                      value={packageName}
                      onChange={(e) => setPackageName(e.target.value)}
                      className={inputClass}
                    >
                      <option value="Custom Quote">Custom Quote (Scope First)</option>
                      {PRICING_PACKAGES.map((pkg) => (
                        <option key={pkg.id} value={pkg.name}>
                          {pkg.name} ({pkg.samplePrice})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ord-country" className="block text-xs font-semibold text-[#172033] mb-1.5">
                      Target country / market
                    </label>
                    <input
                      id="ord-country"
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g. Kenya, UK, USA, Worldwide"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="ord-budget" className="block text-xs font-semibold text-[#172033] mb-1.5">
                      Estimated budget
                    </label>
                    <select
                      id="ord-budget"
                      value={budgetRange}
                      onChange={(e) => setBudgetRange(e.target.value)}
                      className={inputClass}
                    >
                      {BUDGET_OPTIONS.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ord-timeline" className="block text-xs font-semibold text-[#172033] mb-1.5">
                    Preferred timeline
                  </label>
                  <select
                    id="ord-timeline"
                    value={preferredTimeline}
                    onChange={(e) => setPreferredTimeline(e.target.value)}
                    className={inputClass}
                  >
                    {TIMELINE_OPTIONS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ord-brief" className="block text-xs font-semibold text-[#172033] mb-1.5">
                    Project brief &amp; objectives *
                  </label>
                  <textarea
                    id="ord-brief"
                    rows={5}
                    value={projectBrief}
                    onChange={(e) => setProjectBrief(e.target.value)}
                    placeholder="Describe your goals, audience, required deliverables, and any relevant URLs or deadlines. Never enter passwords or authentication codes."
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="ord-notes" className="block text-xs font-semibold text-[#172033] mb-1.5">
                    Additional notes or reference links (optional)
                  </label>
                  <textarea
                    id="ord-notes"
                    rows={2}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Existing website URL, document references, or preferred meeting time..."
                    className={inputClass}
                  />
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[#64748B]">
                    No charge is taken now. Work starts only after scope &amp; quote approval.
                  </p>
                  <button
                    type="submit"
                    disabled={busy || !emailVerified}
                    className="px-6 py-3 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {busy ? 'Submitting...' : 'Submit Order Request'}
                  </button>
                </div>
              </form>

              <aside className="lg:col-span-4 space-y-5">
                <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#102A72]">
                    How your order proceeds
                  </h2>
                  <ol className="space-y-2.5 text-sm text-[#64748B]">
                    <li><span className="font-mono text-xs text-[#0756D8] mr-2">01.</span>Order reference is recorded in Firestore under your account.</li>
                    <li><span className="font-mono text-xs text-[#0756D8] mr-2">02.</span>Our team reviews scope, requirements, and timeline.</li>
                    <li><span className="font-mono text-xs text-[#0756D8] mr-2">03.</span>You receive a written quote inside your dashboard to approve or decline.</li>
                    <li><span className="font-mono text-xs text-[#0756D8] mr-2">04.</span>Once approved, milestones and invoices are issued clearly.</li>
                  </ol>
                </div>

                <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-2.5">
                  <p className="text-xs font-semibold text-[#102A72] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#7616B8]" aria-hidden="true" />
                    Never share passwords
                  </p>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    BusinessHub Global never asks for passwords or one-time login codes in briefs or
                    messages. When account access is required, we use official delegated access or
                    guided screen sharing.
                  </p>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
