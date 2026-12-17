'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileDown, FileSpreadsheet, RefreshCw } from 'lucide-react';

interface RegRow {
  id: string;
  status: string;
  payment_status: string;
  payment_ref: string | null;
  participant_category: string;
  organization: string | null;
  full_name: string;
  checked_in_at: string | null;
}

export default function RegistrationsAdminClient({
  eventId,
  registrations: initial,
  canVerifyPayments,
}: {
  eventId?: string;
  registrations: RegRow[];
  canVerifyPayments: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<RegRow[]>(initial);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setRows(initial);
    setRefreshing(false);
  }, [initial]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        router.refresh();
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [router]);

  function handleManualRefresh() {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 1200);
  }

  async function verify(regId: string, decision: 'verified' | 'rejected') {
    setBusyId(regId);
    setMessage('');
    try {
      const res = await fetch(`/api/registrations/${regId}/verify-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Verification failed.');

      setRows((prev) =>
        prev.map((r) =>
          r.id === regId
            ? {
                ...r,
                status: decision === 'verified' ? 'confirmed' : 'cancelled',
                payment_status: decision,
              }
            : r
        )
      );
      setMessage(
        decision === 'verified'
          ? `Payment verified and ticket ${data.ticket_code} issued.${data.email_sent ? ' Email sent.' : ''}`
          : 'Payment rejected.'
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  }

  const filtered = rows.filter(
    (r) =>
      query.trim() === '' ||
      r.full_name.toLowerCase().includes(query.toLowerCase()) ||
      (r.payment_ref ?? '').toLowerCase().includes(query.toLowerCase()) ||
      (r.organization ?? '').toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <input
          type="search"
          placeholder="Search participant, organization, or payment reference"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full sm:max-w-[420px]"
        />

        {eventId && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="btn inline-flex items-center gap-1.5"
              style={{ fontSize: 12, fontWeight: 600, padding: '8px 14px' }}
              title="Refresh live registrations and check-in counts"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <a
              href={`/api/events/${eventId}/exports/badges`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn inline-flex items-center gap-1.5"
              style={{ fontSize: 12, fontWeight: 600, padding: '8px 14px' }}
              title="Print standard A4 badge sheets with attendee name and individual gate QR tokens"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>Printable QR Badges (PDF)</span>
            </a>
            <a
              href={`/api/events/${eventId}/exports/registrations?format=xlsx`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn inline-flex items-center gap-1.5"
              style={{ fontSize: 12, fontWeight: 600, padding: '8px 14px' }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export Excel (XLSX)</span>
            </a>
          </div>
        )}
      </div>

      {message && (
        <p role="status" aria-live="polite" style={{ color: 'var(--accent-ink)', margin: 0 }}>
          {message}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="card">
          <p className="card-meta" style={{ margin: 0 }}>
            No registrations match this search.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filtered.map((r) => (
            <article key={r.id} className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{r.full_name}</strong>{' '}
                  <span className="card-meta">
                    ({r.participant_category}
                    {r.organization ? ` · ${r.organization}` : ''})
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-accent">{r.status.replace('_', ' ')}</span>
                  <span className="mono-meta">
                    {r.checked_in_at
                      ? `Checked in ${new Date(r.checked_in_at).toLocaleTimeString('en-IN')}`
                      : 'Not checked in'}
                  </span>
                </div>
              </div>

              {r.payment_ref && (
                <p className="mono-meta" style={{ margin: 0 }}>
                  Payment Ref: {r.payment_ref} ({r.payment_status.replace('_', ' ')})
                </p>
              )}

              {canVerifyPayments && r.payment_status === 'pending_verification' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={busyId === r.id}
                    onClick={() => void verify(r.id, 'verified')}
                  >
                    Verify Payment &amp; Issue Ticket
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => void verify(r.id, 'rejected')}
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
