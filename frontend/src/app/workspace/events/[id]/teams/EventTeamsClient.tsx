'use client';

import { useEffect, useState, useMemo, type FormEvent } from 'react';

interface TeamDef {
  code: string;
  name: string;
  description: string;
}

interface TeamMember {
  id: string;
  user_id: string;
  team_code: string;
  is_coordinator: boolean;
  full_name: string;
  designation: string | null;
}

interface SpocMember {
  id: string;
  user_id: string;
  is_primary: boolean;
  full_name: string;
  designation: string | null;
}

interface Candidate {
  id: string;
  full_name: string;
  designation: string | null;
  role: string;
}

export default function EventTeamsClient({
  eventId,
  teams,
  initialMembers,
  initialSpocs = [],
  candidates,
  canManage,
}: {
  eventId: string;
  teams: TeamDef[];
  initialMembers: TeamMember[];
  initialSpocs?: SpocMember[];
  candidates: Candidate[];
  canManage: boolean;
}) {
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [spocs, setSpocs] = useState<SpocMember[]>(initialSpocs);
  const [selectedTeam, setSelectedTeam] = useState(teams[0]?.code ?? 'RD');
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [isCoordinator, setIsCoordinator] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // Inline quick-add state for the Task Allocation Matrix
  const [inlineOpCode, setInlineOpCode] = useState<string | null>(null);
  const [inlineUserId, setInlineUserId] = useState('');
  const [inlineIsCoord, setInlineIsCoord] = useState(false);

  // Team Attendance state wired to /api/events/[id]/staff-attendance
  const [staffAttendance, setStaffAttendance] = useState<
    Record<string, 'present' | 'excused' | 'absent'>
  >({});
  const [attendanceSavingId, setAttendanceSavingId] = useState<string | null>(null);
  const [attendanceNotice, setAttendanceNotice] = useState<string>('');

  useEffect(() => {
    let active = true;
    fetch(`/api/events/${eventId}/staff-attendance`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const map: Record<string, 'present' | 'excused' | 'absent'> = {};
        for (const rec of data.records ?? []) {
          if (rec.user_id && rec.status) {
            map[String(rec.user_id)] = rec.status;
          }
        }
        setStaffAttendance(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [eventId]);

  const uniqueAssignedStaff = useMemo(() => {
    const byId = new Map<
      string,
      { user_id: string; full_name: string; roles: string[] }
    >();
    for (const s of spocs) {
      const existing = byId.get(s.user_id);
      const label = s.is_primary ? 'Primary SPOC' : 'SPOC';
      if (existing) {
        existing.roles.push(label);
      } else {
        byId.set(s.user_id, {
          user_id: s.user_id,
          full_name: s.full_name,
          roles: [label],
        });
      }
    }
    for (const m of members) {
      const existing = byId.get(m.user_id);
      const label = m.is_coordinator ? `${m.team_code} Coord` : m.team_code;
      if (existing) {
        if (!existing.roles.includes(label)) existing.roles.push(label);
      } else {
        byId.set(m.user_id, {
          user_id: m.user_id,
          full_name: m.full_name,
          roles: [label],
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      a.full_name.localeCompare(b.full_name)
    );
  }, [spocs, members]);

  async function markStaffAttendance(
    userId: string,
    status: 'present' | 'excused' | 'absent'
  ) {
    setAttendanceSavingId(userId);
    setAttendanceNotice('');
    try {
      const res = await fetch(`/api/events/${eventId}/staff-attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to record attendance.');
      setStaffAttendance((prev) => ({ ...prev, [userId]: status }));
    } catch (err) {
      setAttendanceNotice(
        err instanceof Error ? err.message : 'Could not update team attendance.'
      );
    } finally {
      setAttendanceSavingId(null);
    }
  }

  const filteredCandidates = useMemo(() => {
    return candidates.filter(
      (c) =>
        search.trim() === '' ||
        c.full_name.toLowerCase().includes(search.toLowerCase()) ||
        (c.designation ?? '').toLowerCase().includes(search.toLowerCase())
    );
  }, [candidates, search]);

  // Standard template operations list
  const standardOperations = [
    { code: 'STAGE', label: 'Stage', desc: 'Running order, stage setup, and session handovers' },
    { code: 'AV', label: 'AV', desc: 'Audio, visuals, mic management, screen graphics' },
    { code: 'CLIX', label: 'Clix', desc: 'Photography, shot lists, shortlisted photos' },
    { code: 'ANCHORING', label: 'Anchoring', desc: 'Session anchors, transition scripts, cues' },
    { code: 'RD', label: 'Registration', desc: 'Desk check-in, attendance sync, visitor help' },
    { code: 'DOCS', label: 'Report', desc: 'Session notes, statistics, final documentation' },
    { code: 'LOGISTICS', label: 'Logistics', desc: 'Equipment, supplies, stage setup & return' },
    { code: 'SPOC', label: 'SPOC', desc: 'Single point of contact / overall event coordinators' },
  ];

  // Combine standard operations with any other configured operational teams
  const allOperations = useMemo(() => {
    const list = [...standardOperations];
    const stdCodes = new Set(standardOperations.map((s) => s.code));
    teams.forEach((t) => {
      if (!stdCodes.has(t.code)) {
        list.push({ code: t.code, label: t.name, desc: t.description });
      }
    });
    return list;
  }, [teams]);

  async function assignMember(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedUserId) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/events/${eventId}/team`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: selectedUserId,
          team_code: selectedTeam,
          is_coordinator: isCoordinator,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to assign member.');

      const candidate = candidates.find((c) => c.id === selectedUserId);
      setMembers((prev) => [
        ...prev,
        {
          id: data.member.id,
          user_id: selectedUserId,
          team_code: selectedTeam,
          is_coordinator: isCoordinator,
          full_name: candidate?.full_name ?? 'Member',
          designation: candidate?.designation ?? null,
        },
      ]);
      setSelectedUserId('');
      setIsCoordinator(false);
      setMessage('Member assigned to operational squad.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Assignment failed.');
    } finally {
      setBusy(false);
    }
  }

  async function quickAssignToOp(opCode: string, userId: string, isCoord: boolean) {
    if (!userId) return;
    setBusy(true);
    setMessage('');
    try {
      if (opCode === 'SPOC') {
        const res = await fetch(`/api/events/${eventId}/spocs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: userId,
            is_primary: false,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Failed to assign SPOC.');

        const candidate = candidates.find((c) => c.id === userId);
        setSpocs((prev) => [
          ...prev,
          {
            id: `spoc-${Date.now()}`,
            user_id: userId,
            is_primary: false,
            full_name: candidate?.full_name ?? 'SPOC',
            designation: candidate?.designation ?? null,
          },
        ]);
        setMessage('Assigned as Event SPOC.');
      } else {
        const res = await fetch(`/api/events/${eventId}/team`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: userId,
            team_code: opCode,
            is_coordinator: isCoord,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Failed to assign member.');

        const candidate = candidates.find((c) => c.id === userId);
        setMembers((prev) => [
          ...prev,
          {
            id: data.member.id,
            user_id: userId,
            team_code: opCode,
            is_coordinator: isCoord,
            full_name: candidate?.full_name ?? 'Member',
            designation: candidate?.designation ?? null,
          },
        ]);
        setMessage(`Assigned to ${opCode}.`);
      }
      setInlineOpCode(null);
      setInlineUserId('');
      setInlineIsCoord(false);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Assignment failed.');
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(memberId: string) {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/events/${eventId}/team?member_id=${encodeURIComponent(memberId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? 'Could not remove member.');
      }
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      setMessage('Member removed.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Remove failed.');
    } finally {
      setBusy(false);
    }
  }

  async function removeSpoc(userId: string) {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/events/${eventId}/spocs?user_id=${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? 'Could not unassign SPOC.');
      }
      setSpocs((prev) => prev.filter((s) => s.user_id !== userId));
      setMessage('SPOC unassigned.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Remove failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 32 }}>
      {/* 0. Team Event Attendance Mapping Card */}
      {uniqueAssignedStaff.length > 0 && (
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="m-0 font-display text-[17px] font-medium text-[#202020] dark:text-[#F4F3EF]">
                Core Team &amp; Squad Attendance
              </h2>
              <p className="m-0 mt-0.5 text-xs text-[#777570] dark:text-[#A39E96]">
                {canManage
                  ? 'Mark assigned Anchors as Present, Excused, or Absent — automatically maps into personal Attendance Rate stats.'
                  : 'Verified attendance status recorded by Event SPOCs or Advisors.'}
              </p>
            </div>
            <span className="rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-3 py-1 text-[11px] font-medium text-[#202020] dark:text-[#F4F3EF] tabular-nums">
              {Object.values(staffAttendance).filter((s) => s === 'present').length}/{uniqueAssignedStaff.length} Present
            </span>
          </div>

          {attendanceNotice && (
            <div className="rounded-[12px] bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {attendanceNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {uniqueAssignedStaff.map((person) => {
              const currentStatus = staffAttendance[person.user_id];
              const isSaving = attendanceSavingId === person.user_id;
              return (
                <div
                  key={person.user_id}
                  className="flex flex-col justify-between gap-2.5 rounded-[16px] bg-[#F4F3EF] dark:bg-[#171614] p-3.5 border border-black/[0.04] dark:border-white/[0.06]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#202020] dark:text-[#F4F3EF] truncate">
                      {person.full_name}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#777570] truncate">
                      {person.roles.join(' · ')}
                    </div>
                  </div>

                  {canManage ? (
                    <div className="flex items-center gap-1">
                      {(['present', 'excused', 'absent'] as const).map((st) => {
                        const active = currentStatus === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={isSaving}
                            onClick={() => void markStaffAttendance(person.user_id, st)}
                            className={`m-0 border-0 flex-1 rounded-full py-1 text-[10px] font-medium capitalize cursor-pointer transition-colors disabled:opacity-50 ${
                              active
                                ? st === 'present'
                                  ? 'bg-emerald-600 text-white'
                                  : st === 'excused'
                                    ? 'bg-[#242424] text-white dark:bg-[#F4F3EF] dark:text-[#202020]'
                                    : 'bg-[#C51E2E] text-white'
                                : 'bg-[#FCFBF8] dark:bg-[#242320] text-[#777570] hover:text-[#202020]'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="inline-block w-fit rounded-full bg-[#EAE7E0] dark:bg-[#2A2825] px-2.5 py-0.5 text-[10px] font-medium capitalize text-[#202020] dark:text-[#F4F3EF]">
                      {currentStatus ? currentStatus : 'Not recorded'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 1. Official Task Allocation Matrix Section */}
      <section
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border-hairline)',
          borderRadius: 'var(--radius-panel)',
          overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        }}
      >
        {/* Header bar matching official EDC Crimson branding */}
        <div
          style={{
            background: 'linear-gradient(135deg, #BD1931 0%, #8b1223 100%)',
            padding: '18px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
            color: '#fff',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  padding: '2px 8px',
                  borderRadius: 4,
                }}
              >
                Official Matrix Template
              </span>
              <span style={{ fontSize: 12, opacity: 0.9 }}>
                {members.length + spocs.length} Total Assignments
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#fff' }}>
              Task Allocation Matrix
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.85 }}>
              Live task allocation sheet. Edit operations and assigned members anytime. Ready for instant Excel and PDF export.
            </p>
          </div>

          {canManage && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <a
                href={`/api/events/${eventId}/exports/task-allocation?format=xlsx`}
                download
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 6,
                  background: '#ffffff',
                  color: '#BD1931',
                  fontWeight: 600,
                  fontSize: 13,
                  textDecoration: 'none',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                  transition: 'opacity 0.15s',
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
                Export Excel (.xlsx)
              </a>
              <a
                href={`/api/events/${eventId}/exports/task-allocation?format=pdf`}
                download
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 6,
                  background: 'rgba(255, 255, 255, 0.15)',
                  border: '1px solid rgba(255, 255, 255, 0.35)',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: 13,
                  textDecoration: 'none',
                  transition: 'opacity 0.15s',
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <path d="M9 15h6" />
                  <path d="M9 11h6" />
                </svg>
                Export PDF (.pdf)
              </a>
            </div>
          )}
        </div>

        {/* Status Message */}
        {message && (
          <div
            style={{
              padding: '10px 20px',
              background: 'var(--accent-tint)',
              borderBottom: '1px solid var(--border-hairline)',
              fontSize: 13,
              fontWeight: 500,
              color: 'var(--accent-ink)',
            }}
          >
            {message}
          </div>
        )}

        {/* MOBILE COMPACT OPERATION CARDS (md:hidden) */}
        <div className="md:hidden divide-y divide-[var(--border-hairline)]">
          {allOperations.map((op) => {
            let assignedChips: { id: string; name: string; isCoord?: boolean; isSpoc?: boolean; userId: string }[] = [];
            if (op.code === 'SPOC') {
              const spocChips = spocs.map((s) => ({
                id: s.id,
                name: s.full_name,
                isCoord: true,
                isSpoc: true,
                userId: s.user_id,
              }));
              const coordChips = members
                .filter((m) => m.is_coordinator && !spocs.some((s) => s.user_id === m.user_id))
                .map((m) => ({
                  id: m.id,
                  name: m.full_name,
                  isCoord: true,
                  isSpoc: false,
                  userId: m.user_id,
                }));
              assignedChips = [...spocChips, ...coordChips];
            } else {
              assignedChips = members
                .filter((m) => m.team_code === op.code)
                .map((m) => ({
                  id: m.id,
                  name: m.full_name,
                  isCoord: m.is_coordinator,
                  isSpoc: false,
                  userId: m.user_id,
                }));
            }
            const isAddingHere = inlineOpCode === op.code;

            return (
              <div key={`m-op-${op.code}`} className="p-3.5 space-y-2.5 bg-[var(--surface)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[var(--color-2-mood)]">{op.label}</span>
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                        {op.code}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] m-0 mt-0.5">{op.desc}</p>
                  </div>
                  {canManage && !isAddingHere && (
                    <button
                      type="button"
                      onClick={() => {
                        setInlineOpCode(op.code);
                        setInlineUserId('');
                        setInlineIsCoord(false);
                      }}
                      className="shrink-0 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-2-mood)] cursor-pointer"
                    >
                      + Add
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {assignedChips.length === 0 ? (
                    <span className="text-xs italic text-[var(--text-muted)]">No members assigned yet</span>
                  ) : (
                    assignedChips.map((chip) => (
                      <span
                        key={chip.id}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                          chip.isCoord
                            ? 'border-[#C01E30]/25 bg-[#C01E30]/10 text-[#C01E30]'
                            : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--color-2-mood)]'
                        }`}
                      >
                        <span>{chip.name}</span>
                        {chip.isCoord && (
                          <span className="text-[9px] font-bold uppercase">{chip.isSpoc ? 'SPOC' : 'Lead'}</span>
                        )}
                        {canManage && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (chip.isSpoc) void removeSpoc(chip.userId);
                              else void removeMember(chip.id);
                            }}
                            aria-label={`Unassign ${chip.name}`}
                            className="border-none bg-transparent p-0 pl-1 text-sm leading-none text-[var(--text-muted)] cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))
                  )}
                </div>

                {canManage && isAddingHere && (
                  <div className="rounded-xl border border-[#C01E30]/30 bg-[var(--surface-subtle)] p-3 space-y-2.5">
                    <select
                      value={inlineUserId}
                      onChange={(e) => setInlineUserId(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--color-2-mood)]"
                    >
                      <option value="">Select core member…</option>
                      {filteredCandidates.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.full_name} ({c.designation || c.role.replace('_', ' ')})
                        </option>
                      ))}
                    </select>
                    {op.code !== 'SPOC' && (
                      <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        <input
                          type="checkbox"
                          checked={inlineIsCoord}
                          onChange={(e) => setInlineIsCoord(e.target.checked)}
                        />
                        <span>Team Coordinator</span>
                      </label>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || !inlineUserId}
                        onClick={() => void quickAssignToOp(op.code, inlineUserId, inlineIsCoord)}
                        className="rounded-lg bg-[#C01E30] border-none px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        {busy ? 'Saving…' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInlineOpCode(null);
                          setInlineUserId('');
                        }}
                        className="border-none bg-transparent px-2.5 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* DESKTOP Matrix Table (hidden on mobile) */}
        <div className="hidden md:block" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#BD1931', color: '#ffffff' }}>
                <th
                  style={{
                    padding: '12px 20px',
                    width: '28%',
                    minWidth: 160,
                    fontSize: 12.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    borderRight: '1px solid rgba(255,255,255,0.2)',
                  }}
                >
                  Operations
                </th>
                <th
                  style={{
                    padding: '12px 20px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Assigned Members
                </th>
              </tr>
            </thead>
            <tbody>
              {allOperations.map((op, idx) => {
                const isEven = idx % 2 === 0;
                const rowBg = isEven ? 'var(--surface-subtle)' : 'var(--surface)';

                // Members for this operation
                let assignedChips: { id: string; name: string; isCoord?: boolean; isSpoc?: boolean; userId: string }[] = [];
                if (op.code === 'SPOC') {
                  const spocChips = spocs.map((s) => ({
                    id: s.id,
                    name: s.full_name,
                    isCoord: true,
                    isSpoc: true,
                    userId: s.user_id,
                  }));
                  // Also include coordinators from other teams if any
                  const coordChips = members
                    .filter((m) => m.is_coordinator && !spocs.some((s) => s.user_id === m.user_id))
                    .map((m) => ({
                      id: m.id,
                      name: m.full_name,
                      isCoord: true,
                      isSpoc: false,
                      userId: m.user_id,
                    }));
                  assignedChips = [...spocChips, ...coordChips];
                } else {
                  assignedChips = members
                    .filter((m) => m.team_code === op.code)
                    .map((m) => ({
                      id: m.id,
                      name: m.full_name,
                      isCoord: m.is_coordinator,
                      isSpoc: false,
                      userId: m.user_id,
                    }));
                }

                const isAddingHere = inlineOpCode === op.code;

                return (
                  <tr
                    key={op.code}
                    style={{
                      background: rowBg,
                      borderBottom: '1px solid var(--border-hairline)',
                      transition: 'background 0.15s',
                    }}
                  >
                    {/* Col A: Operations */}
                    <td
                      style={{
                        padding: '14px 20px',
                        verticalAlign: 'top',
                        borderRight: '1px solid var(--border-hairline)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                          {op.label}
                        </span>
                        <span
                          style={{
                            fontSize: 10,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: op.code === 'SPOC' ? 'rgba(192,30,48,0.1)' : 'var(--surface)',
                            border: '1px solid var(--border-hairline)',
                            color: op.code === 'SPOC' ? 'var(--color-3-accent-personality)' : 'var(--text-muted)',
                            fontWeight: 600,
                          }}
                        >
                          {op.code}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {op.desc}
                      </div>
                    </td>

                    {/* Col B: Assigned Members */}
                    <td style={{ padding: '12px 20px', verticalAlign: 'middle' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                        {assignedChips.length === 0 ? (
                          <span style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            No members assigned yet
                          </span>
                        ) : (
                          assignedChips.map((chip) => (
                            <span
                              key={chip.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '4px 10px',
                                borderRadius: 'var(--radius-control)',
                                background: chip.isCoord ? 'rgba(192,30,48,0.08)' : 'var(--surface)',
                                border: chip.isCoord ? '1px solid rgba(192,30,48,0.25)' : '1px solid var(--border-hairline)',
                                color: chip.isCoord ? 'var(--color-3-accent-personality)' : 'var(--text-primary)',
                                fontSize: 12.5,
                                fontWeight: 500,
                                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                              }}
                            >
                              <span>{chip.name}</span>
                              {chip.isCoord && (
                                <span
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    color: 'var(--color-3-accent-personality)',
                                    background: 'rgba(192,30,48,0.12)',
                                    padding: '1px 4px',
                                    borderRadius: 3,
                                  }}
                                >
                                  {chip.isSpoc ? 'SPOC' : 'Lead'}
                                </span>
                              )}
                              {canManage && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    if (chip.isSpoc) {
                                      void removeSpoc(chip.userId);
                                    } else {
                                      void removeMember(chip.id);
                                    }
                                  }}
                                  title="Unassign member"
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '0 2px',
                                    color: 'var(--text-muted)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    fontSize: 14,
                                    lineHeight: 1,
                                    marginLeft: 2,
                                  }}
                                  onMouseEnter={(e) => (e.currentTarget.style.color = '#BD1931')}
                                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))
                        )}

                        {/* Inline Add Button */}
                        {canManage && !isAddingHere && (
                          <button
                            type="button"
                            onClick={() => {
                              setInlineOpCode(op.code);
                              setInlineUserId('');
                              setInlineIsCoord(false);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 9px',
                              borderRadius: 'var(--radius-control)',
                              background: 'transparent',
                              border: '1px dashed var(--border-hairline)',
                              color: 'var(--text-secondary)',
                              fontSize: 12,
                              fontWeight: 500,
                              cursor: 'pointer',
                            }}
                          >
                            <span>+</span>
                            <span>Add</span>
                          </button>
                        )}
                      </div>

                      {/* Inline Quick-Add Form for this Operation */}
                      {canManage && isAddingHere && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: '10px 14px',
                            background: 'var(--surface)',
                            border: '1px solid rgba(189,25,49,0.3)',
                            borderRadius: 'var(--radius-control)',
                            display: 'flex',
                            gap: 10,
                            flexWrap: 'wrap',
                            alignItems: 'center',
                          }}
                        >
                          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                            Assign to {op.label}:
                          </span>
                          <select
                            value={inlineUserId}
                            onChange={(e) => setInlineUserId(e.target.value)}
                            style={{
                              padding: '5px 10px',
                              fontSize: 12.5,
                              borderRadius: 4,
                              border: '1px solid var(--border-hairline)',
                              background: 'var(--surface-subtle)',
                              minWidth: 200,
                            }}
                          >
                            <option value="">Select core member...</option>
                            {filteredCandidates.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.full_name} ({c.designation || c.role.replace('_', ' ')})
                              </option>
                            ))}
                          </select>

                          {op.code !== 'SPOC' && (
                            <label
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                fontSize: 12,
                                color: 'var(--text-secondary)',
                                margin: 0,
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={inlineIsCoord}
                                onChange={(e) => setInlineIsCoord(e.target.checked)}
                                style={{ margin: 0 }}
                              />
                              Team Coordinator
                            </label>
                          )}

                          <button
                            type="button"
                            disabled={busy || !inlineUserId}
                            onClick={() => void quickAssignToOp(op.code, inlineUserId, inlineIsCoord)}
                            style={{
                              padding: '5px 12px',
                              fontSize: 12,
                              fontWeight: 600,
                              borderRadius: 4,
                              background: '#BD1931',
                              color: '#fff',
                              border: 'none',
                              cursor: 'pointer',
                            }}
                          >
                            {busy ? 'Saving…' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInlineOpCode(null);
                              setInlineUserId('');
                            }}
                            style={{
                              padding: '5px 10px',
                              fontSize: 12,
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Detailed Squad Assignment Form */}
      {canManage && (
        <section className="card" style={{ maxWidth: 560 }}>
          <h2 style={{ fontSize: '1.15rem', margin: '0 0 12px' }}>Quick Squad Assignment</h2>
          <form onSubmit={assignMember} style={{ maxWidth: '100%' }}>
            <label>
              Operational Team / Squad
              <select value={selectedTeam} onChange={(e) => setSelectedTeam(e.target.value)}>
                {teams.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Search Approved Core Team / Operators
              <input
                type="search"
                placeholder="Filter by name or designation"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label>
              Select Member *
              <select required value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
                <option value="">Choose a member</option>
                {filteredCandidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name || 'Unnamed'} ({c.role.replace('_', ' ')}
                    {c.designation ? ` · ${c.designation}` : ''})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={isCoordinator}
                onChange={(e) => setIsCoordinator(e.target.checked)}
                style={{ width: 'auto' }}
              />
              Assign as team coordinator
            </label>
            <button type="submit" disabled={busy || !selectedUserId}>
              {busy ? 'Assigning…' : 'Assign to Team'}
            </button>
          </form>
        </section>
      )}

      {/* 3. Detailed Squad Cards Grid */}
      <div>
        <h3 style={{ fontSize: '1.1rem', margin: '0 0 16px', color: 'var(--text-primary)' }}>
          Operational Squads ({teams.length})
        </h3>
        <section className="grid">
          {teams.map((team) => {
            const teamMembers = members.filter((m) => m.team_code === team.code);
            return (
              <article key={team.code} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <h3 style={{ margin: 0 }}>{team.name}</h3>
                  <span className="mono-meta">{teamMembers.length}</span>
                </div>
                <p className="card-meta" style={{ margin: 0, fontSize: '0.85rem' }}>
                  {team.description}
                </p>
                {teamMembers.length === 0 ? (
                  <p className="mono-meta" style={{ margin: 0 }}>
                    No members assigned
                  </p>
                ) : (
                  <ul style={{ paddingLeft: 18, margin: '8px 0 0' }}>
                    {teamMembers.map((m) => (
                      <li key={m.id} style={{ marginBottom: 6 }}>
                        <strong>{m.full_name}</strong>
                        {m.is_coordinator && (
                          <span className="badge badge-accent" style={{ marginLeft: 6 }}>
                            Coordinator
                          </span>
                        )}
                        {canManage && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void removeMember(m.id)}
                            style={{ padding: '2px 8px', fontSize: '0.78rem', marginLeft: 8 }}
                          >
                            Remove
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
}
