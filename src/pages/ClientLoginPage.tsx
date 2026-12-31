import { ArrowLeft, Info, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../lib/authContext';
import { sanitizeNextPath } from '../lib/authRedirect';
import {
  getFirebaseRuntimeDiagnostics,
  registerWithEmail,
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase';
import {
  createInitialUserProfile,
  getUserProfile,
  updateOwnUserProfile,
} from '../lib/firestoreService';

interface ClientLoginPageProps {
  onNavigate: (path: string) => void;
  initialTab?: AuthTab;
}

type AuthTab = 'login' | 'register' | 'forgot';

const BUSINESS_CATEGORIES = [
  'Technology & Software',
  'Retail & E-Commerce',
  'Professional Services / Consulting',
  'Education / Institution',
  'Healthcare & Wellness',
  'Hospitality & Real Estate',
  'NGO / Public Program',
  'Individual / Freelancer / Student',
  'Other',
];

function extractFirebaseErrorCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err
    ? String((err as { code?: string }).code ?? '')
    : '';
}

function mapFirebaseAuthError(err: unknown, actionLabel: string): { code: string; message: string } {
  const code = extractFirebaseErrorCode(err);
  const diag = getFirebaseRuntimeDiagnostics();

  // Safe non-secret diagnostic log (never logs API keys, passwords, or tokens)
  console.error('Firebase Auth Diagnostic:', {
    action: actionLabel,
    errorCode: code || 'unknown',
    hostname: diag.hostname,
    projectId: diag.projectId,
    authDomain: diag.authDomain,
    usingEnvOverrides: diag.usingEnvOverrides,
    envOverrideMismatch: diag.envOverrideMismatch,
  });

  if (code === 'auth/unauthorized-domain') {
    const mismatchNote = diag.envOverrideMismatch
      ? ' Note: VITE_FIREBASE_* environment variables currently override firebase-applet-config.json with different project/domain values.'
      : '';
    return {
      code,
      message: `This hostname ("${diag.hostname || 'unknown'}") is not authorized for ${actionLabel} on Firebase project "${diag.projectId}" (authDomain: "${diag.authDomain}"). Add "${diag.hostname}" under Firebase Console → Authentication → Settings → Authorized domains.${mismatchNote}`,
    };
  }
  if (code === 'auth/api-key-not-valid' || code === 'auth/invalid-api-key') {
    return {
      code,
      message:
        'Firebase rejected the configured web API key. Check Google Cloud Console → APIs & Services → Credentials HTTP referrer restrictions and verify VITE_FIREBASE_API_KEY (if set) matches your project.',
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      message:
        'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use Google Sign-In above right away.',
    };
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return {
      code,
      message: 'Incorrect email or password. Please check your credentials or use Reset Password.',
    };
  }
  if (code === 'auth/email-already-in-use') {
    return { code, message: 'An account with this email already exists. Please sign in instead.' };
  }
  if (code === 'auth/weak-password') {
    return { code, message: 'Please choose a stronger password (at least 6 characters).' };
  }
  if (code === 'auth/popup-closed-by-user') {
    return { code, message: 'Google sign-in popup was closed before finishing.' };
  }
  if (code === 'auth/popup-blocked') {
    return { code, message: 'Browser blocked the Google sign-in popup. Please allow popups for this site and try again.' };
  }
  if (code === 'auth/network-request-failed') {
    return { code, message: 'Network error contacting Firebase Authentication. Please check your connection and try again.' };
  }
  return {
    code: code || 'unknown',
    message: err instanceof Error ? err.message : 'Authentication could not be completed.',
  };
}

export function ClientLoginPage({ onNavigate, initialTab = 'login' }: ClientLoginPageProps) {
  const { user, profile, loading, isAdmin, isStaff, refreshProfile } = useAuth();
  const [tab, setTab] = useState<AuthTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const rawNext =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : null;
  const hasExplicitNext = Boolean(rawNext);
  const safeNext = sanitizeNextPath(rawNext, '');

  // Shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [isIndividual, setIsIndividual] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [businessCategory, setBusinessCategory] = useState(BUSINESS_CATEGORIES[0]);
  const [website, setWebsite] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastErrorCode, setLastErrorCode] = useState('');
  const [lastErrorAction, setLastErrorAction] = useState('');
  const [notice, setNotice] = useState('');
  const runtimeDiag = getFirebaseRuntimeDiagnostics();

  useEffect(() => {
    if (loading || !user || !profile) return;
    if (hasExplicitNext && safeNext) {
      onNavigate(safeNext);
      return;
    }
    onNavigate(isAdmin || isStaff ? '/admin' : '/dashboard');
  }, [loading, user, profile, isAdmin, isStaff, hasExplicitNext, safeNext, onNavigate]);

  async function handleGoogleLogin() {
    setError('');
    setLastErrorCode('');
    setLastErrorAction('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithGoogle();
      await refreshProfile();
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, 'Google Sign-In');
      setError(mapped.message);
      setLastErrorCode(mapped.code);
      setLastErrorAction('Google Sign-In');
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLastErrorCode('');
    setLastErrorAction('');
    setNotice('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmail(email.trim(), password);
      await refreshProfile();
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, 'Email Sign-In');
      setError(mapped.message);
      setLastErrorCode(mapped.code);
      setLastErrorAction('Email Sign-In');
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isIndividual && companyName.trim().length < 2) {
      setError('Please enter your company name, or check "Registering as an individual".');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const cred = await registerWithEmail(fullName.trim(), email.trim(), password);
      const existing = await getUserProfile(cred.user.uid).catch(() => null);
      if (!existing) {
        await createInitialUserProfile({
          uid: cred.user.uid,
          email: email.trim().toLowerCase(),
          fullName: fullName.trim(),
          phone: phone.trim(),
          country: country.trim(),
          companyName: isIndividual ? '' : companyName.trim(),
          businessCategory,
          website: website.trim(),
          isIndividual,
        });
      } else {
        await updateOwnUserProfile(cred.user.uid, {
          fullName: fullName.trim(),
          companyName: isIndividual ? '' : companyName.trim(),
          phone: phone.trim(),
          country: country.trim(),
          businessCategory,
          website: website.trim(),
          businessDescription: '',
          contactPreference: 'email',
          isIndividual,
        });
      }
      setNotice('Account created! We sent a verification link to your email address.');
      await refreshProfile();
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, 'Account Registration');
      setError(mapped.message);
      setLastErrorCode(mapped.code);
      setLastErrorAction('Account Registration');
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLastErrorCode('');
    setLastErrorAction('');
    setNotice('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter the email address associated with your account.');
      return;
    }
    setBusy(true);
    try {
      await resetPasswordByEmail(email.trim());
      setNotice('If an account exists for that email, a password reset link has been sent.');
    } catch (err) {
      const mapped = mapFirebaseAuthError(err, 'Password Reset');
      setError(mapped.message);
      setLastErrorCode(mapped.code);
      setLastErrorAction('Password Reset');
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-[#E3E9F3] bg-white px-3.5 py-2.5 text-sm text-[#172033] placeholder:text-[#64748B] focus:border-[#0756D8] focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15';

  return (
    <div className="bg-[#F8FAFF] min-h-[82vh] py-12 lg:py-20">
      <div className="max-w-[1120px] mx-auto px-5 sm:px-8 space-y-6">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#102A72] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to website
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E3E9F3] rounded-xl overflow-hidden bg-white shadow-[0_12px_32px_rgba(16,42,114,0.06)]">
          {/* Left brand panel */}
          <div className="lg:col-span-5 bg-[#102A72] text-white p-8 sm:p-11 flex flex-col justify-between gap-10 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0756D8] via-[#E60073] to-[#7616B8]"
            />
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-white/90">
                <Lock className="w-4 h-4 text-pink-200" aria-hidden="true" />
                BusinessHub Global Account Access
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight leading-tight">
                One secure workspace for every order, quote &amp; project.
              </h1>
              <p className="text-sm text-blue-100/85 leading-relaxed">
                Sign in or register to place service orders, request formal quotations, exchange
                project documents, communicate with your team, and track invoices.
              </p>
            </div>

            <div className="space-y-3 text-xs text-blue-100/80 border-t border-white/15 pt-6">
              <p className="font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-pink-200" aria-hidden="true" />
                Protected Customer Access
              </p>
              <p>Sessions authenticated via Firebase Authentication.</p>
              <p>Private orders, quotes, and billing isolated strictly per account.</p>
              <p>Privileged staff and admin roles can never be self-assigned.</p>
            </div>
          </div>

          {/* Right auth forms */}
          <div className="lg:col-span-7 p-7 sm:p-11 space-y-6">
            {hasExplicitNext && safeNext && (
              <div className="rounded-lg border border-[#0756D8]/25 bg-[#0756D8]/[0.05] px-4 py-3 text-sm text-[#102A72]">
                <strong className="font-semibold">Account required to continue:</strong> Please sign
                in or create a customer account to complete your request. You will be returned to
                your selected service automatically after authentication.
              </div>
            )}

            {/* Primary Google Login */}
            <div className="space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="w-full py-3 px-4 rounded-md border border-[#E3E9F3] bg-white hover:bg-[#F8FAFF] hover:border-[#0756D8]/40 text-sm font-semibold text-[#172033] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </button>
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-[#E3E9F3]" />
                <span className="flex-shrink mx-3 text-xs text-[#64748B]">or email &amp; password</span>
                <div className="flex-grow border-t border-[#E3E9F3]" />
              </div>
            </div>

            {/* Segmented Auth Tabs */}
            <div className="flex gap-1 p-1 bg-[#F8FAFF] border border-[#E3E9F3] rounded-lg">
              {([
                { id: 'login', label: 'Sign In' },
                { id: 'register', label: 'Create Account' },
                { id: 'forgot', label: 'Reset Password' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setError('');
                    setNotice('');
                  }}
                  className={`flex-1 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tab === item.id ? 'bg-white text-[#102A72] shadow-sm' : 'text-[#64748B] hover:text-[#102A72]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {error && (
              <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}
            {notice && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {notice}
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={handleEmailLogin} noValidate className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-[#172033] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#172033] mb-1.5">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className={inputClass}
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 px-4 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleRegister} noValidate className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-[#172033]">
                  <input
                    id="is-individual"
                    type="checkbox"
                    checked={isIndividual}
                    onChange={(e) => setIsIndividual(e.target.checked)}
                    className="rounded border-[#E3E9F3]"
                  />
                  <label htmlFor="is-individual">I am registering as an individual (no company)</label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-[#172033] mb-1">
                      Full name *
                    </label>
                    <input id="reg-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} required />
                  </div>
                  {!isIndividual && (
                    <div>
                      <label htmlFor="reg-company" className="block text-xs font-medium text-[#172033] mb-1">
                        Company / business name *
                      </label>
                      <input id="reg-company" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputClass} required />
                    </div>
                  )}
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-[#172033] mb-1">
                      Email address *
                    </label>
                    <input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-[#172033] mb-1">
                      Phone number
                    </label>
                    <input id="reg-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="reg-country" className="block text-xs font-medium text-[#172033] mb-1">
                      Country
                    </label>
                    <input id="reg-country" type="text" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Kenya, UK, USA" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="reg-cat" className="block text-xs font-medium text-[#172033] mb-1">
                      Business category
                    </label>
                    <select id="reg-cat" value={businessCategory} onChange={(e) => setBusinessCategory(e.target.value)} className={inputClass}>
                      {BUSINESS_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-web" className="block text-xs font-medium text-[#172033] mb-1">
                    Company website (optional)
                  </label>
                  <input id="reg-web" type="text" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." className={inputClass} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-pass" className="block text-xs font-medium text-[#172033] mb-1">
                      Password *
                    </label>
                    <input id="reg-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} required />
                  </div>
                  <div>
                    <label htmlFor="reg-pass2" className="block text-xs font-medium text-[#172033] mb-1">
                      Confirm password *
                    </label>
                    <input id="reg-pass2" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} required />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 px-4 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Creating account...' : 'Create Customer Account'}
                </button>
              </form>
            )}

            {tab === 'forgot' && (
              <form onSubmit={handleForgot} noValidate className="space-y-4">
                <p className="text-sm text-[#64748B]">
                  Enter your account email to receive a password reset link via Firebase Authentication.
                </p>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className={inputClass}
                  required
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 px-4 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Sending link...' : 'Send Reset Link'}
                </button>
              </form>
            )}

            <div className="flex items-start gap-2.5 text-xs text-[#64748B] pt-2 border-t border-[#E3E9F3]">
              <Info className="w-4 h-4 text-[#7616B8] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Google Sign-In works immediately. To use email/password registration and password
                resets, ensure the <strong>Email/Password</strong> sign-in provider is enabled in
                your Firebase Console under Authentication → Sign-in method.
              </p>
            </div>

            {(import.meta.env.DEV || Boolean(lastErrorCode)) && (
              <div className="rounded-lg border border-[#E3E9F3] bg-[#F8FAFF] px-4 py-3 text-[11px] font-mono text-[#435061] space-y-1">
                <p className="font-sans font-semibold text-xs text-[#102A72]">
                  Temporary Auth Diagnostics (non-secret)
                </p>
                <p>Hostname: {runtimeDiag.hostname || '(ssr)'}</p>
                <p>Project ID: {runtimeDiag.projectId} ({runtimeDiag.configSources.projectId})</p>
                <p>Auth Domain: {runtimeDiag.authDomain} ({runtimeDiag.configSources.authDomain})</p>
                {runtimeDiag.envOverrideMismatch && (
                  <p className="text-red-700 font-semibold">
                    Warning: VITE_FIREBASE_* env override differs from firebase-applet-config.json
                  </p>
                )}
                {lastErrorCode && (
                  <p className="text-red-700">
                    Error: {lastErrorCode} ({lastErrorAction})
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
