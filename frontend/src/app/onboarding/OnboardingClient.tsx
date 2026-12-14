'use client';

import { useState } from 'react';
import { ArrowLeft, Loader2, ShieldCheck, Users } from 'lucide-react';
import { EdcLogo } from '../../components/ui/Primitives';

type Step = 1 | 2 | 3;
type RoleChoice = 'advisor_application' | 'core_team_application';

export default function OnboardingClient() {
  const [step, setStep] = useState<Step>(1);
  const [selectedRole, setSelectedRole] = useState<RoleChoice | null>(null);
  const [statement, setStatement] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleNotMember() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/account/onboarding', { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? 'Could not complete setup.');
      }
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRole) return;
    const clean = statement.trim();
    if (clean.length < 10) {
      setError('Please enter at least 10 characters for verification.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationType: selectedRole,
          statement: clean,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? 'Could not submit application.');
      }
      window.location.assign('/account/pending');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-full bg-[#FCFBF8] text-[#202020] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <EdcLogo className="h-9 w-auto" />
        </div>

        <div className="rounded-[24px] border border-black/[0.06] bg-white p-6 sm:p-8 shadow-[0_18px_40px_-24px_rgba(32,32,32,0.16)] space-y-6">
          {step === 1 && (
            <div className="space-y-6 text-center">
              <div className="space-y-2">
                <h1 className="m-0 font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#202020]">
                  Are you a current EDC member?
                </h1>
                <p className="m-0 text-sm text-[#777570]">
                  Let us set up the right experience for you.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleNotMember()}
                  className="min-h-[52px] rounded-2xl border border-black/10 bg-[#F4F3EF] px-4 py-3 text-sm font-semibold text-[#202020] hover:bg-[#EAE7E0] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : 'No'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setStep(2);
                  }}
                  className="min-h-[52px] rounded-2xl border-0 bg-[#C51E2E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#a61826] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Yes
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] hover:text-[#202020] border-0 bg-transparent p-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>

              <div className="space-y-1">
                <h1 className="m-0 font-display text-2xl font-semibold tracking-tight text-[#202020]">
                  What is your role?
                </h1>
                <p className="m-0 text-sm text-[#777570]">
                  Select your role in EDC Acropolis for quick verification.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('advisor_application');
                    setError('');
                    setStep(3);
                  }}
                  className="w-full flex items-center gap-3.5 rounded-2xl border border-black/10 bg-[#FCFBF8] p-4 text-left hover:border-[#C51E2E]/50 hover:bg-[#F4F3EF] transition-colors cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-xl bg-[#C51E2E]/10 text-[#C51E2E] flex items-center justify-center shrink-0">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#202020]">Advisor</div>
                    <div className="text-xs text-[#777570]">Strategic guidance &amp; governance review</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedRole('core_team_application');
                    setError('');
                    setStep(3);
                  }}
                  className="w-full flex items-center gap-3.5 rounded-2xl border border-black/10 bg-[#FCFBF8] p-4 text-left hover:border-[#C51E2E]/50 hover:bg-[#F4F3EF] transition-colors cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-xl bg-[#C51E2E]/10 text-[#C51E2E] flex items-center justify-center shrink-0">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#202020]">Core Team Member</div>
                    <div className="text-xs text-[#777570]">Event operations, teams &amp; gate check-in</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {step === 3 && selectedRole && (
            <form onSubmit={handleSubmitApplication} className="space-y-4">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777570] hover:text-[#202020] border-0 bg-transparent p-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Change role</span>
              </button>

              <div className="space-y-1">
                <div className="inline-flex items-center rounded-full bg-[#C51E2E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#C51E2E]">
                  {selectedRole === 'advisor_application' ? 'Advisor' : 'Core Team Member'}
                </div>
                <h1 className="m-0 pt-1 font-display text-xl font-semibold tracking-tight text-[#202020]">
                  Quick verification note
                </h1>
              </div>

              <textarea
                rows={4}
                required
                minLength={10}
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                placeholder="Add a short note for verification (e.g., your year, branch, or team)"
                className="w-full rounded-2xl border border-black/10 bg-[#F4F3EF] p-3.5 text-sm text-[#202020] placeholder:text-[#777570] focus:border-[#C51E2E] focus:outline-none"
              />

              <button
                type="submit"
                disabled={busy || statement.trim().length < 10}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border-0 bg-[#C51E2E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#a61826] transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{busy ? 'Submitting…' : 'Submit Application'}</span>
              </button>
            </form>
          )}

          {error && (
            <p className="m-0 text-center text-xs font-medium text-[#C51E2E]" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
