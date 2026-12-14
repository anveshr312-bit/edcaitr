'use client';

import { useState } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
import { invalidateAuthMeCache, invalidateNotificationsCache } from '../../lib/clientCache';

export function DeleteAccountButton({
  className = '',
  label = 'Delete Account',
}: {
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleDelete() {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/account/delete', { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? 'Could not delete account.');
      }
      const supabase = createClient();
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      invalidateAuthMeCache();
      invalidateNotificationsCache();
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account deletion failed.');
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setConfirmText('');
          setError('');
        }}
        className={
          className ||
          'inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer'
        }
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => !busy && setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="m-0 font-display text-base font-semibold text-[#202020] dark:text-[#F4F3EF]">
                  Delete your account?
                </h3>
                <p className="mt-1 mb-0 text-xs text-[#777570] dark:text-[#A39E96] leading-relaxed">
                  This permanently deletes your profile, registrations, and applications. Type{' '}
                  <strong className="text-[#C51E2E]">DELETE</strong> to confirm.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-[#777570] hover:text-[#202020] dark:hover:text-white border-0 bg-transparent cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type DELETE"
              autoFocus
              className="w-full rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#141312] px-3.5 py-2.5 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
            />

            {error && (
              <p className="m-0 text-xs font-medium text-[#C51E2E]" role="alert">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-transparent px-4 py-2 text-xs font-semibold text-[#4C4943] dark:text-[#D5D1C9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || confirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C51E2E] px-4 py-2 text-xs font-semibold text-white border-0 cursor-pointer disabled:opacity-45"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{busy ? 'Deleting…' : 'Delete Forever'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
