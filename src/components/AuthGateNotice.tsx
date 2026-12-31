import { MailCheck, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../lib/authContext';
import { resendVerificationEmail } from '../lib/firebase';

export function EmailVerificationBanner() {
  const { user, emailVerified, refreshEmailVerification } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!user || emailVerified) return null;

  async function handleResend() {
    setBusy(true);
    setMessage('');
    try {
      await resendVerificationEmail();
      setMessage('Verification email sent. Please check your inbox and spam folder.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to send verification email right now.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCheck() {
    setBusy(true);
    setMessage('');
    try {
      const ok = await refreshEmailVerification();
      setMessage(ok ? 'Email verified. All account actions are now unlocked.' : 'Still awaiting verification. Click the link in your email first.');
    } catch {
      setMessage('Could not check verification status right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-[#E60073]/25 bg-[#E60073]/[0.05] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-2.5 text-sm text-[#172033]">
        <MailCheck className="w-4 h-4 text-[#E60073] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-semibold">Verify your email to submit orders and updates</p>
          <p className="text-xs text-[#64748B]">
            For security, orders, quotes, payments, and support submissions require a verified email address.
            {message ? ` ${message}` : ''}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={busy}
          onClick={handleResend}
          className="px-3 py-1.5 text-xs font-semibold rounded-md border border-[#E3E9F3] bg-white text-[#102A72] hover:border-[#0756D8] cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          Resend link
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleCheck}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          I verified
        </button>
      </div>
    </div>
  );
}
