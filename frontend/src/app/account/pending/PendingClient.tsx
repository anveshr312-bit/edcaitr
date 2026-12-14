'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Clock, Globe, Loader2, RotateCcw } from 'lucide-react';
import { EdcLogo } from '../../../components/ui/Primitives';
import { DeleteAccountButton } from '../../../components/account/DeleteAccountButton';

export default function PendingClient({
  applicationType,
  createdAt,
}: {
  applicationType: string;
  createdAt: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const roleLabel =
    applicationType === 'advisor_application' ? 'Advisor' : 'Core Team Member';

  const submittedDate = new Date(createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  async function handleRevoke() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/applications', { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? 'Could not revoke application.');
      }
      window.location.assign('/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revoke failed.');
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-full bg-[#FCFBF8] text-[#202020] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <EdcLogo className="h-9 w-auto" />
        </div>

        <div className="rounded-[24px] border border-black/[0.06] bg-white p-6 sm:p-8 shadow-[0_18px_40px_-24px_rgba(32,32,32,0.16)] space-y-5 text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-500/12 text-amber-600 flex items-center justify-center">
            <Clock className="h-6 w-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="m-0 font-display text-2xl font-semibold tracking-tight text-[#202020]">
              Your application is under review
            </h1>
            <p className="m-0 text-sm text-[#777570]">
              Role requested: <strong className="text-[#202020]">{roleLabel}</strong> · Submitted {submittedDate}
            </p>
          </div>

          <p className="m-0 rounded-xl bg-[#F4F3EF] px-4 py-3 text-xs text-[#4C4943] leading-relaxed">
            Your account portal and member profile are paused until an Advisor or Director approves your request. You can still browse the public website anytime.
          </p>

          <div className="space-y-2.5 pt-1">
            <Link
              href="/"
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#202020] px-4 py-2.5 text-sm font-semibold text-white no-underline hover:opacity-90 transition-opacity"
            >
              <Globe className="h-4 w-4" />
              <span>Browse Public Website</span>
            </Link>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRevoke()}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl border border-black/10 bg-[#FCFBF8] px-4 py-2.5 text-sm font-semibold text-[#202020] hover:bg-[#F4F3EF] transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              <span>{busy ? 'Revoking…' : 'Change or Revoke Application'}</span>
            </button>

            <div className="pt-2 flex justify-center">
              <DeleteAccountButton />
            </div>
          </div>

          {error && (
            <p className="m-0 text-xs font-medium text-[#C51E2E]" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
