import { ArrowLeft, Info, Lock } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../lib/authContext';
import {
  authFetch,
  registerWithEmail,
  resetPasswordByEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase';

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

function mapFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: string }).code) : '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). You can sign in immediately with Google above.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please check your credentials or reset your password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before finishing.';
  }
  return err instanceof Error ? err.message : 'Authentication could not be completed.';
}

export function ClientLoginPage({ onNavigate, initialTab = 'login' }: ClientLoginPageProps) {
  const { user, profile, loading, refreshProfile } = useAuth();
  const [tab, setTab] = useState<AuthTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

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
  const [notice, setNotice] = useState('');
  const [inviteProcessed, setInviteProcessed] = useState(false);

  const inviteToken = new URLSearchParams(window.location.search).get('invite') || '';

  useEffect(() => {
    if (loading || !user || !profile) return;
    if (inviteToken && !inviteProcessed) {
      setInviteProcessed(true);
      setBusy(true);
      void (async () => {
        try {
          const res = await authFetch('/api/portal/accept-invite', {
            method: 'POST',
            body: JSON.stringify({ token: inviteToken }),
          });
          const data = await res.json();
          if (!res.ok) {
            setError(data.error || 'Could not accept staff invitation.');
            setBusy(false);
            return;
          }
          await refreshProfile();
          setNotice('Invitation accepted! Redirecting to your agency workspace...');
          onNavigate('/admin');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Invitation acceptance failed.');
          setBusy(false);
        }
      })();
      return;
    }
    if (!inviteToken) {
      onNavigate(profile.role === 'admin' || profile.role === 'staff' ? '/admin' : '/portal');
    }
  }, [loading, user, profile, inviteToken, inviteProcessed, refreshProfile, onNavigate]);

  async function handleGoogleLogin() {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithGoogle();
      await refreshProfile();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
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
      setError(mapFirebaseAuthError(err));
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
      await registerWithEmail(fullName.trim(), email.trim(), password);
      // Save extended profile directly into PostgreSQL
      await authFetch('/api/portal/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          companyName: isIndividual ? '' : companyName.trim(),
          phone: phone.trim(),
          country: country.trim(),
          businessCategory,
          website: website.trim(),
          isIndividual,
        }),
      });
      await refreshProfile();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot(e: FormEvent) {
    e.preventDefault();
    setError('');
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
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2.5 text-sm text-[#0D1726] placeholder:text-[#667080] focus:border-[#1E4E8C] focus:outline-none focus:ring-2 focus:ring-[#1E4E8C]/15';

  return (
    <div className="bg-[#FAF9F6] min-h-[82vh] py-12 lg:py-20">
      <div className="max-w-[1120px] mx-auto px-5 sm:px-8 space-y-6">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-sm text-[#435061] hover:text-[#0D1726] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to website
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#E5E0D6] rounded-lg overflow-hidden bg-white shadow-[0_8px_24px_rgba(7,17,31,0.04)]">
          {/* Left panel */}
          <div className="lg:col-span-5 bg-[#07111F] text-[#F7F5F0] p-8 sm:p-11 flex flex-col justify-between gap-10">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#CAA86A]">
                <Lock className="w-4 h-4" aria-hidden="true" />
                BusinessHub Global Client Portal
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight leading-tight">
                Manage projects, contracts, files &amp; billing in one workspace.
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Sign in securely to submit service requests, approve quotations, track milestones,
                exchange project files, communicate with your team, and review invoices.
              </p>
            </div>

            <div className="space-y-3 text-xs text-slate-300 border-t border-white/10 pt-6">
              <p className="font-semibold text-white">Security &amp; Access Controls</p>
              <p>• Sessions verified cryptographically via Firebase Auth.</p>
              <p>• Private records isolated per account with PostgreSQL RBAC.</p>
              <p>• Passwords are never stored by BusinessHub Global.</p>
            </div>
          </div>

          {/* Right auth forms */}
          <div className="lg:col-span-7 p-7 sm:p-11 space-y-6">
            {/* Primary Google Login (always provisioned immediately) */}
            <div className="space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="w-full py-3 px-4 rounded-md border border-[#D4CDC0] bg-white hover:bg-[#FAF9F6] text-sm font-semibold text-[#0D1C33] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </button>
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-[#E5E0D6]" />
                <span className="flex-shrink mx-3 text-xs text-slate-400">or email &amp; password</span>
                <div className="flex-grow border-t border-[#E5E0D6]" />
              </div>
            </div>

            {/* Segmented Auth Tabs */}
            <div className="flex gap-1 p-1 bg-[#F2EFE9] rounded-lg">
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
                    tab === item.id ? 'bg-white text-[#0D1C33] shadow-sm' : 'text-[#435061] hover:text-[#0D1C33]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {inviteToken && (
              <div className="rounded-md border border-[#B89352]/50 bg-[#B89352]/10 px-4 py-3 text-sm text-[#0D1C33]">
                <strong className="font-semibold">Team Invitation Detected:</strong> Sign in or create an
                account using your invited email address to automatically join the BusinessHub Global
                agency workspace.
              </div>
            )}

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
                  <label htmlFor="login-email" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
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
                  <label htmlFor="login-password" className="block text-sm font-medium text-[#1E2B3D] mb-1.5">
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
                  className="w-full py-3 px-4 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Signing in...' : 'Sign In to Portal'}
                </button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleRegister} noValidate className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-[#364354]">
                  <input
                    id="is-individual"
                    type="checkbox"
                    checked={isIndividual}
                    onChange={(e) => setIsIndividual(e.target.checked)}
                    className="rounded border-[#D4CDC0]"
                  />
                  <label htmlFor="is-individual">I am registering as an individual (no company)</label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-[#364354] mb-1">
                      Full name *
                    </label>
                    <input id="reg-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} required />
                  </div>
                  {!isIndividual && (
                    <div>
                      <label htmlFor="reg-company" className="block text-xs font-medium text-[#364354] mb-1">
                        Company / business name *
                      </label>
                      <input id="reg-company" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputClass} required />
                    </div>
                  )}
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-[#364354] mb-1">
                      Email address *
                    </label>
                    <input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-[#364354] mb-1">
                      Phone number
                    </label>
                    <input id="reg-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="reg-country" className="block text-xs font-medium text-[#364354] mb-1">
                      Country
                    </label>
                    <input id="reg-country" type="text" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Kenya, UK, USA" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="reg-cat" className="block text-xs font-medium text-[#364354] mb-1">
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
                  <label htmlFor="reg-web" className="block text-xs font-medium text-[#364354] mb-1">
                    Company website (optional)
                  </label>
                  <input id="reg-web" type="text" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." className={inputClass} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-pass" className="block text-xs font-medium text-[#364354] mb-1">
                      Password *
                    </label>
                    <input id="reg-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} required />
                  </div>
                  <div>
                    <label htmlFor="reg-pass2" className="block text-xs font-medium text-[#364354] mb-1">
                      Confirm password *
                    </label>
                    <input id="reg-pass2" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} required />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 px-4 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Creating account...' : 'Create Client Account'}
                </button>
              </form>
            )}

            {tab === 'forgot' && (
              <form onSubmit={handleForgot} noValidate className="space-y-4">
                <p className="text-sm text-[#435061]">
                  Enter your account email to receive a password reset link via Firebase Auth.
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
                  className="w-full py-3 px-4 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Sending link...' : 'Send Reset Link'}
                </button>
              </form>
            )}

            <div className="flex items-start gap-2.5 text-xs text-[#667080] pt-2 border-t border-slate-100">
              <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Google Sign-In works immediately. To enable email/password registration and
                password resets, enable the <strong>Email/Password</strong> provider inside your
                Firebase Console under Authentication → Sign-in method.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
