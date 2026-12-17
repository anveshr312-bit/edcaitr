'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
import { SmoothInput } from '../ui/SmoothInput';

export function PasswordSetupCard({ variant = 'account' }: { variant?: 'account' | 'workspace' }) {
  const [supabase] = useState(() => createClient());
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [providers, setProviders] = useState<{ google: boolean; email: boolean } | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      const identities = data.user?.identities ?? [];
      const hasGoogle = identities.some((i) => i.provider === 'google');
      const hasEmail = identities.some((i) => i.provider === 'email');
      setProviders({ google: hasGoogle, email: hasEmail });
    });
  }, [supabase]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setMessage(null);

    if (newPassword.length < 8) {
      setMessage({ text: 'Password must be at least 8 characters.', isError: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ text: 'Passwords do not match.', isError: true });
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setProviders((prev) => ({ google: prev?.google ?? false, email: true }));
      setMessage({
        text: 'Password saved. You can now sign in with email and password on any device.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update password.';
      if (msg.toLowerCase().includes('different from the old password')) {
        setProviders((prev) => ({ google: prev?.google ?? false, email: true }));
        setMessage({
          text: 'This password is already set on your account. Enter a different password to change it.',
          isError: true,
        });
      } else {
        setMessage({ text: msg, isError: true });
      }
    } finally {
      setBusy(false);
    }
  }

  const isWorkspace = variant === 'workspace';
  const cardClass = isWorkspace
    ? 'rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4'
    : 'rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 sm:p-7 space-y-5';
  const inputWrapperClass = isWorkspace
    ? 'bg-[#F4F3EF] dark:bg-[#171614] border-black/[0.08] dark:border-white/[0.1]'
    : 'bg-[var(--surface-subtle)] border-[var(--border-hairline)]';

  return (
    <div className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#C01E30]/10 text-[#C01E30]">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h3 className="m-0 text-base font-semibold text-[var(--color-2-mood)] dark:text-[#F4F3EF]">
              {providers?.email ? 'Change Password' : 'Set Password'}
            </h3>
            <p className="m-0 text-xs text-[var(--text-secondary)] dark:text-[#A39E96]">
              Sign in with email &amp; password on any device, even if you joined with Google.
            </p>
          </div>
        </div>

        {providers && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
            {providers.google && (
              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)]">
                Google active
              </span>
            )}
            {providers.email && (
              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-400">
                Email + Password active
              </span>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="!max-w-none w-full space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-2-mood)] dark:text-[#F4F3EF]">
              New password
            </label>
            <div className="relative">
              <SmoothInput
                type={showPasswords ? 'text' : 'password'}
                minLength={8}
                required
                autoComplete="new-password"
                placeholder="Min 8 characters"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (message) setMessage(null);
                }}
                wrapperClassName={inputWrapperClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--color-2-mood)] dark:text-[#F4F3EF]">
              Confirm password
            </label>
            <SmoothInput
              type={showPasswords ? 'text' : 'password'}
              minLength={8}
              required
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (message) setMessage(null);
              }}
              wrapperClassName={inputWrapperClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--color-2-mood)] cursor-pointer"
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{showPasswords ? 'Hide passwords' : 'Show passwords'}</span>
          </button>

          <button
            type="submit"
            disabled={busy || !newPassword || !confirmPassword}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-[#202020] dark:bg-[#F4F3EF] px-4 py-2 text-xs font-semibold text-white dark:text-[#171614] border-0 cursor-pointer disabled:opacity-50"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{providers?.email ? 'Update Password' : 'Save Password'}</span>
          </button>
        </div>

        {message && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              message.isError
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {message.isError ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}
      </form>
    </div>
  );
}
