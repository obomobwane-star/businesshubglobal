import { ArrowUpRight, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { buildWhatsAppUrl, SITE_CONFIG } from '../config/siteConfig';
import { SERVICE_DIVISIONS } from '../data/servicesData';
import { submitInquiry } from '../lib/inquiryClient';
import type { InquiryPayload, InquiryRecord } from '../types';

export interface InquiryFormProps {
  mode?: 'service_quote' | 'general_contact' | 'consultation';
  initialDivisionSlug?: string;
  initialSubService?: string;
  initialContractModel?: string;
  submitLabel?: string;
}

const BUDGET_RANGES = [
  'Under $500 (Small Task / Starter)',
  '$500 – $1,500',
  '$1,500 – $5,000',
  '$5,000 – $15,000',
  '$15,000+ (Enterprise / Annual)',
  'Prefer to discuss during consultation',
];

const TIMELINES = [
  'Urgent (1–7 days)',
  'Standard (2–4 weeks)',
  'Flexible (1–3 months)',
  'Ongoing monthly retainer',
  'Annual contract planning',
];

const CONTRACT_MODELS = [
  'One-time project',
  'Monthly service contract',
  'Annual service agreement',
  'Custom enterprise / digital department outsourcing',
  'Not sure yet — recommend best fit',
];

export function InquiryForm({
  mode = 'service_quote',
  initialDivisionSlug = '',
  initialSubService = '',
  initialContractModel = '',
  submitLabel,
}: InquiryFormProps) {
  const initialDivision = useMemo(
    () => SERVICE_DIVISIONS.find((d) => d.slug === initialDivisionSlug),
    [initialDivisionSlug]
  );

  const [clientName, setClientName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceCategory, setServiceCategory] = useState(
    initialDivision ? `${initialDivision.code}. ${initialDivision.name}` : ''
  );
  const [specificService, setSpecificService] = useState(initialSubService);
  const [contractModel, setContractModel] = useState(initialContractModel || CONTRACT_MODELS[0]);
  const [budgetRange, setBudgetRange] = useState(BUDGET_RANGES[1]);
  const [preferredTimeline, setPreferredTimeline] = useState(TIMELINES[1]);
  const [projectDescription, setProjectDescription] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedRecord, setSubmittedRecord] = useState<InquiryRecord | null>(null);

  useEffect(() => {
    if (initialDivision) {
      setServiceCategory(`${initialDivision.code}. ${initialDivision.name}`);
    }
  }, [initialDivision]);

  useEffect(() => {
    if (initialSubService) {
      setSpecificService(initialSubService);
    }
  }, [initialSubService]);

  useEffect(() => {
    if (initialContractModel) {
      setContractModel(initialContractModel);
    }
  }, [initialContractModel]);

  const selectedDivisionObj = useMemo(
    () =>
      SERVICE_DIVISIONS.find(
        (d) => `${d.code}. ${d.name}` === serviceCategory || d.name === serviceCategory
      ),
    [serviceCategory]
  );

  function validateLocally(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (clientName.trim().length < 2) {
      errors.clientName = 'Please enter your full name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (phone.trim() && !/^[+\d\s().-]{7,24}$/.test(phone.trim())) {
      errors.phone = 'Please enter a valid phone number.';
    }
    if (mode === 'service_quote' && !serviceCategory) {
      errors.serviceCategory = 'Please select a service division.';
    }
    if (projectDescription.trim().length < 15) {
      errors.projectDescription = 'Please provide at least a short sentence describing your needs (15+ characters).';
    }
    return errors;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const errors = validateLocally();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError('Please review the highlighted fields before submitting.');
      return;
    }

    setSubmitting(true);
    const payload: InquiryPayload = {
      type: mode,
      clientName: clientName.trim(),
      companyName: companyName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      serviceCategory,
      specificService,
      contractModel,
      budgetRange,
      preferredTimeline,
      projectDescription: projectDescription.trim(),
      additionalRequirements: additionalRequirements.trim(),
    };

    const result = await submitInquiry(payload);
    setSubmitting(false);

    if (!result.ok || !result.record) {
      setFormError(result.message);
      if (result.fieldErrors) {
        setFieldErrors(result.fieldErrors);
      }
      return;
    }

    setSubmittedRecord(result.record);
  }

  function handleReset() {
    setSubmittedRecord(null);
    setFormError('');
    setFieldErrors({});
    setClientName('');
    setCompanyName('');
    setEmail('');
    setPhone('');
    setProjectDescription('');
    setAdditionalRequirements('');
  }

  if (submittedRecord) {
    const waSummary = `Hello BusinessHub Global, my inquiry reference is ${submittedRecord.referenceCode}. Name: ${submittedRecord.clientName}. Service: ${submittedRecord.serviceCategory || 'General Inquiry'}${submittedRecord.specificService ? ` — ${submittedRecord.specificService}` : ''}. Summary: ${submittedRecord.projectDescription}`;

    return (
      <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 sm:p-10 space-y-6">
        <div className="flex items-start gap-4">
          <CheckCircle2 className="w-6 h-6 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#667080]">
              Saved to BusinessHub database · Outbound email awaits SMTP setup
            </p>
            <h3 className="font-display text-2xl font-bold text-[#0D1C33]">
              Request recorded successfully
            </h3>
            <p className="text-sm leading-relaxed text-[#435061] max-w-xl">
              Your inquiry has been validated and stored persistently in our PostgreSQL database
              for review inside the Admin Console. Automated email notifications activate once live
              SMTP credentials are configured.
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 py-6 border-y border-[#E5E0D6] text-sm">
          <div>
            <dt className="text-[#667080]">Reference Number</dt>
            <dd className="font-mono font-medium text-[#0D1C33] tabular-nums mt-0.5">
              {submittedRecord.referenceCode}
            </dd>
          </div>
          <div>
            <dt className="text-[#667080]">Submitted At</dt>
            <dd className="text-[#0D1C33] tabular-nums mt-0.5">
              {new Date(submittedRecord.receivedAt).toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-[#667080]">Client Name</dt>
            <dd className="font-medium text-[#0D1C33] mt-0.5">{submittedRecord.clientName}</dd>
          </div>
          <div>
            <dt className="text-[#667080]">Email</dt>
            <dd className="text-[#0D1C33] mt-0.5">{submittedRecord.email}</dd>
          </div>
          {submittedRecord.serviceCategory && (
            <div>
              <dt className="text-[#667080]">Division</dt>
              <dd className="text-[#0D1C33] mt-0.5">{submittedRecord.serviceCategory}</dd>
            </div>
          )}
          {submittedRecord.specificService && (
            <div>
              <dt className="text-[#667080]">Specific Service</dt>
              <dd className="text-[#0D1C33] mt-0.5">{submittedRecord.specificService}</dd>
            </div>
          )}
        </dl>

        <div className="flex flex-wrap items-center gap-4">
          <a
            href={buildWhatsAppUrl(waSummary)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors whitespace-nowrap"
          >
            Send Summary via WhatsApp
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-[#364354] hover:text-[#0D1C33] border border-[#D4CDC0] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Submit Another Request
          </button>
        </div>
      </div>
    );
  }

  const inputBase =
    'w-full rounded-md border bg-white px-3.5 py-2.5 text-sm text-[#0D1726] placeholder:text-slate-400 transition-colors focus:border-[#1E4E8C] focus:outline-none focus:ring-2 focus:ring-[#1E4E8C]/15';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Transparent Phase 1 notice */}
      <div className="flex items-start gap-3 rounded-md border border-[#E5E0D6] bg-[#FAF9F6] p-4 text-xs sm:text-sm text-[#435061]">
        <Info className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
        <p>{SITE_CONFIG.notices.intakeModeNotice}</p>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="clientName" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
            Client name <span className="text-red-600">*</span>
          </label>
          <input
            id="clientName"
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Full name"
            className={`${inputBase} ${fieldErrors.clientName ? 'border-red-400' : 'border-[#D4CDC0]'}`}
            required
          />
          {fieldErrors.clientName && (
            <p className="mt-1 text-xs text-red-700">{fieldErrors.clientName}</p>
          )}
        </div>

        <div>
          <label htmlFor="companyName" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
            Company / organization
          </label>
          <input
            id="companyName"
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Optional for individuals"
            className={`${inputBase} border-[#D4CDC0]`}
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
            Email address <span className="text-red-600">*</span>
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className={`${inputBase} ${fieldErrors.email ? 'border-red-400' : 'border-[#D4CDC0]'}`}
            required
          />
          {fieldErrors.email && <p className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>}
        </div>

        <div>
          <label htmlFor="phone" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
            Phone / WhatsApp number
          </label>
          <input
            id="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+254 700 000 000"
            className={`${inputBase} ${fieldErrors.phone ? 'border-red-400' : 'border-[#D4CDC0]'}`}
          />
          {fieldErrors.phone && <p className="mt-1 text-xs text-red-700">{fieldErrors.phone}</p>}
        </div>
      </div>

      {mode !== 'general_contact' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="serviceCategory" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
              Service category <span className="text-red-600">*</span>
            </label>
            <select
              id="serviceCategory"
              value={serviceCategory}
              onChange={(e) => {
                setServiceCategory(e.target.value);
                setSpecificService('');
              }}
              className={`${inputBase} ${
                fieldErrors.serviceCategory ? 'border-red-400' : 'border-[#D4CDC0]'
              }`}
              required={mode === 'service_quote'}
            >
              <option value="">Select a division...</option>
              {SERVICE_DIVISIONS.map((division) => (
                <option key={division.slug} value={`${division.code}. ${division.name}`}>
                  {division.code}. {division.name}
                </option>
              ))}
              <option value="Multi-Division / Full Digital Partner">
                Multi-Division / Full Digital Partner
              </option>
            </select>
            {fieldErrors.serviceCategory && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.serviceCategory}</p>
            )}
          </div>

          <div>
            <label htmlFor="specificService" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
              Specific service (optional)
            </label>
            <select
              id="specificService"
              value={specificService}
              onChange={(e) => setSpecificService(e.target.value)}
              className={`${inputBase} border-[#D4CDC0]`}
              disabled={!selectedDivisionObj && !specificService}
            >
              <option value="">
                {selectedDivisionObj ? 'Choose a specific service...' : 'Select a division first'}
              </option>
              {selectedDivisionObj?.subServices.map((sub) => (
                <option key={sub.id} value={sub.name}>
                  {sub.name}
                </option>
              ))}
              {specificService &&
                !selectedDivisionObj?.subServices.some((s) => s.name === specificService) && (
                  <option value={specificService}>{specificService}</option>
                )}
            </select>
          </div>
        </div>
      )}

      {mode === 'service_quote' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label htmlFor="contractModel" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
              Engagement model
            </label>
            <select
              id="contractModel"
              value={contractModel}
              onChange={(e) => setContractModel(e.target.value)}
              className={`${inputBase} border-[#D4CDC0]`}
            >
              {CONTRACT_MODELS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="budgetRange" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
              Budget range (sample USD)
            </label>
            <select
              id="budgetRange"
              value={budgetRange}
              onChange={(e) => setBudgetRange(e.target.value)}
              className={`${inputBase} border-[#D4CDC0]`}
            >
              {BUDGET_RANGES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="preferredTimeline"
              className="block text-sm font-medium text-[#1E2B3D] mb-1.5"
            >
              Preferred timeline
            </label>
            <select
              id="preferredTimeline"
              value={preferredTimeline}
              onChange={(e) => setPreferredTimeline(e.target.value)}
              className={`${inputBase} border-[#D4CDC0]`}
            >
              {TIMELINES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="projectDescription" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
          Project / inquiry description <span className="text-red-600">*</span>
        </label>
        <textarea
          id="projectDescription"
          rows={5}
          value={projectDescription}
          onChange={(e) => setProjectDescription(e.target.value)}
          placeholder="Outline your goals, deliverables needed, current website or social links, and any key deadlines."
          className={`${inputBase} ${
            fieldErrors.projectDescription ? 'border-red-400' : 'border-[#D4CDC0]'
          }`}
          required
        />
        {fieldErrors.projectDescription && (
          <p className="mt-1 text-xs text-red-700">{fieldErrors.projectDescription}</p>
        )}
      </div>

      {mode === 'service_quote' && (
        <div>
          <label
            htmlFor="additionalRequirements"
            className="block text-sm font-medium text-[#1E2B3D] mb-1.5"
          >
            Additional requirements (optional)
          </label>
          <textarea
            id="additionalRequirements"
            rows={3}
            value={additionalRequirements}
            onChange={(e) => setAdditionalRequirements(e.target.value)}
            placeholder="Compliance constraints, preferred communication channel, languages, or tender dates."
            className={`${inputBase} border-[#D4CDC0]`}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
        >
          {submitting
            ? 'Submitting Request...'
            : submitLabel ||
              (mode === 'general_contact'
                ? 'Send Inquiry'
                : mode === 'consultation'
                ? 'Request Consultation'
                : 'Submit Service Request')}
        </button>

        <a
          href={buildWhatsAppUrl(
            `Hello BusinessHub Global, I would like to inquire about ${
              serviceCategory || 'your services'
            }.`
          )}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#364354] hover:text-[#1E4E8C] transition-colors whitespace-nowrap"
        >
          Or message via WhatsApp
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </div>
    </form>
  );
}
