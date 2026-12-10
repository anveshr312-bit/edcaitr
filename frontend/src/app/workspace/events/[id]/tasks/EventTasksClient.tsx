'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { MessageSquare } from 'lucide-react';

interface TeamDef {
  code: string;
  name: string;
}

interface Task {
  id: string;
  team_code: string;
  title: string;
  brief: string;
  deliverable_spec: string | null;
  assignee_id: string | null;
  status: string;
  blocker_note: string | null;
  submission_url: string | null;
  due_at: string | null;
}

interface Assignee {
  id: string;
  full_name: string;
  designation?: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  submitted: 'Done · Pending Review',
  approved: 'Verified',
  changes_requested: 'Needs Changes',
};

interface CommentItem {
  id: string;
  task_id: string;
  author_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export default function EventTasksClient({
  eventId,
  teams,
  initialTasks,
  assignees,
  canManage,
}: {
  eventId: string;
  teams: TeamDef[];
  initialTasks: Task[];
  assignees: Assignee[];
  canManage: boolean;
}) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [filterTeam, setFilterTeam] = useState('ALL');
  const [title, setTitle] = useState('');
  const [teamCode, setTeamCode] = useState(teams[0]?.code ?? 'RD');
  const [brief, setBrief] = useState('');
  const [deliverableSpec, setDeliverableSpec] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [showOptionalSpecs, setShowOptionalSpecs] = useState(false);
  const [dueAt, setDueAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<string, string>>({});
  const [blockerDrafts, setBlockerDrafts] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentsByTask, setCommentsByTask] = useState<Record<string, CommentItem[]>>({});
  const [loadingComments, setLoadingComments] = useState<Record<string, boolean>>({});
  const [newCommentDrafts, setNewCommentDrafts] = useState<Record<string, string>>({});
  const [postingComment, setPostingComment] = useState<Record<string, boolean>>({});

  async function toggleComments(taskId: string) {
    const nextState = !openComments[taskId];
    setOpenComments((prev) => ({ ...prev, [taskId]: nextState }));

    if (nextState && !commentsByTask[taskId]) {
      setLoadingComments((prev) => ({ ...prev, [taskId]: true }));
      try {
        const res = await fetch(`/api/tasks/${taskId}/comments`);
        const data = await res.json();
        if (res.ok && data.comments) {
          setCommentsByTask((prev) => ({ ...prev, [taskId]: data.comments }));
        }
      } catch {
        // Fallback
      } finally {
        setLoadingComments((prev) => ({ ...prev, [taskId]: false }));
      }
    }
  }

  async function handleAddComment(taskId: string, e?: FormEvent) {
    if (e) e.preventDefault();
    const text = (newCommentDrafts[taskId] ?? '').trim();
    if (!text) return;

    setPostingComment((prev) => ({ ...prev, [taskId]: true }));
    try {
      const res = await fetch(`/api/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to post comment');

      const newComment: CommentItem = {
        id: data.comment.id,
        task_id: taskId,
        author_id: data.comment.author_id,
        author_name: 'You',
        body: text,
        created_at: new Date().toISOString(),
      };

      setCommentsByTask((prev) => ({
        ...prev,
        [taskId]: [...(prev[taskId] ?? []), newComment],
      }));
      setNewCommentDrafts((prev) => ({ ...prev, [taskId]: '' }));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Comment failed.');
    } finally {
      setPostingComment((prev) => ({ ...prev, [taskId]: false }));
    }
  }

  function insertMention(taskId: string, name: string) {
    const first = name.split(' ')[0];
    const current = newCommentDrafts[taskId] ?? '';
    const updated = current ? `${current} @${first} ` : `@${first} `;
    setNewCommentDrafts((prev) => ({ ...prev, [taskId]: updated }));
  }

  function renderFormattedComment(text: string) {
    const parts = text.split(/(@\w+)/g);
    return parts.map((part, i) => {
      if (part.startsWith('@')) {
        return (
          <span
            key={i}
            style={{
              fontWeight: 700,
              color: 'var(--color-3-accent-personality)',
              background: 'rgba(192, 30, 48, 0.12)',
              padding: '1px 5px',
              borderRadius: 4,
            }}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  }

  async function createTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/events/${eventId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          team_code: teamCode,
          brief,
          deliverable_spec: deliverableSpec,
          assignee_id: assigneeId || null,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to create task.');
      setTasks((prev) => [data.task, ...prev]);
      setTitle('');
      setBrief('');
      setDeliverableSpec('');
      setAssigneeId('');
      setDueAt('');
      setMessage('Task created.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to create task.');
    } finally {
      setBusy(false);
    }
  }

  async function updateTask(
    taskId: string,
    payload: { status?: string; submission_url?: string; blocker_note?: string | null }
  ) {
    setMessage('');
    const previousTasks = tasks;
    // Optimistic update: reflect status/submission/blocker immediately
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              ...(payload.status !== undefined ? { status: payload.status } : {}),
              ...(payload.submission_url !== undefined ? { submission_url: payload.submission_url } : {}),
              ...(payload.blocker_note !== undefined ? { blocker_note: payload.blocker_note } : {}),
            }
          : t
      )
    );
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to update task.');
      setTasks((prev) => prev.map((t) => (t.id === taskId ? data.task : t)));
    } catch (err) {
      setTasks(previousTasks);
      setMessage(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  const visibleTasks = useMemo(
    () => tasks.filter((t) => filterTeam === 'ALL' || t.team_code === filterTeam),
    [tasks, filterTeam]
  );

  return (
    <div style={{ display: 'grid', gap: 28 }}>
      {canManage && (
        <section className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 shadow-[0_14px_34px_-18px_rgba(32,32,32,0.12)] border border-black/[0.04] dark:border-white/[0.06] max-w-2xl w-full">
          <h2 className="m-0 mb-4 font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF]">
            Assign New Task
          </h2>
          <form onSubmit={createTask} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                What needs to be done? <span className="text-[#C51E2E]">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Design stage backdrop & standees"
                className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2.5 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                Who is doing it?
              </label>
              <input
                type="search"
                value={assigneeSearch}
                onChange={(e) => setAssigneeSearch(e.target.value)}
                placeholder="Search Core Team member..."
                className="w-full rounded-t-[14px] border border-b-0 border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
              />
              <div className="max-h-44 overflow-y-auto rounded-b-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#161514] divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                <button
                  type="button"
                  onClick={() => setAssigneeId('')}
                  className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between cursor-pointer border-0 ${
                    assigneeId === ''
                      ? 'bg-[#C51E2E]/10 text-[#C51E2E] font-semibold'
                      : 'bg-transparent text-[#202020] dark:text-[#F4F3EF] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span>Entire team (unassigned)</span>
                  {assigneeId === '' && <span>Selected</span>}
                </button>
                {assignees
                  .filter((a) => {
                    const q = assigneeSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      a.full_name.toLowerCase().includes(q) ||
                      (a.designation ?? '').toLowerCase().includes(q)
                    );
                  })
                  .map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAssigneeId(a.id)}
                      className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 cursor-pointer border-0 ${
                        assigneeId === a.id
                          ? 'bg-[#C51E2E]/10 text-[#C51E2E] font-semibold'
                          : 'bg-transparent text-[#202020] dark:text-[#F4F3EF] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="truncate">{a.full_name}</span>
                      {a.designation && (
                        <span className="shrink-0 text-[11px] text-[#777570] dark:text-[#A39E96] truncate max-w-[140px]">
                          {a.designation}
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                  Team
                </label>
                <select
                  value={teamCode}
                  onChange={(e) => setTeamCode(e.target.value)}
                  className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2.5 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1.5">
                  Due Date (optional)
                </label>
                <input
                  type="date"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2.5 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowOptionalSpecs((prev) => !prev)}
                className="m-0 border-0 bg-transparent p-0 text-xs font-medium text-[#C51E2E] cursor-pointer"
              >
                {showOptionalSpecs ? '− Hide brief & specs' : '+ Add brief or specs (optional)'}
              </button>
              {showOptionalSpecs && (
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                      Brief
                    </label>
                    <textarea
                      rows={2}
                      value={brief}
                      onChange={(e) => setBrief(e.target.value)}
                      className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#202020] dark:text-[#F4F3EF] mb-1">
                      Deliverable Spec (dimensions, copy, quantities)
                    </label>
                    <input
                      type="text"
                      value={deliverableSpec}
                      onChange={(e) => setDeliverableSpec(e.target.value)}
                      placeholder="e.g. 16:9 podium graphic + 3 backdrops"
                      className="w-full rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#161514] px-3.5 py-2 text-sm text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full sm:w-auto min-h-[44px] rounded-full border-0 bg-[#C51E2E] px-6 py-2.5 text-sm font-medium text-white cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Assigning…' : 'Assign Task'}
            </button>
          </form>
        </section>
      )}

      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>Tasks ({visibleTasks.length})</h2>
          <select value={filterTeam} onChange={(e) => setFilterTeam(e.target.value)} style={{ maxWidth: 260 }}>
            <option value="ALL">All operational teams</option>
            {teams.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {message && (
          <p role="status" aria-live="polite" style={{ color: 'var(--accent-ink)' }}>
            {message}
          </p>
        )}

        {visibleTasks.length === 0 ? (
          <div className="card">
            <p className="card-meta" style={{ margin: 0 }}>
              No tasks match this filter.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {visibleTasks.map((task) => {
              const owner = assignees.find((a) => a.id === task.assignee_id);
              return (
                <article key={task.id} id={`task-${task.id}`} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="badge badge-accent">
                      {STATUS_LABELS[task.status] ?? task.status.replace('_', ' ')}
                    </span>
                    <span className="mono-meta">
                      {task.team_code}
                      {owner ? ` · ${owner.full_name}` : ''}
                      {task.due_at ? ` · Due ${new Date(task.due_at).toLocaleDateString('en-IN')}` : ''}
                    </span>
                  </div>
                  <h3 style={{ margin: 0 }}>{task.title}</h3>
                  {task.brief && <p className="card-meta" style={{ margin: 0 }}>{task.brief}</p>}
                  {task.deliverable_spec && (
                    <p className="mono-meta" style={{ margin: 0 }}>
                      Deliverable: {task.deliverable_spec}
                    </p>
                  )}
                  {task.submission_url && (
                    <a href={task.submission_url} target="_blank" rel="noopener noreferrer">
                      Submitted asset link
                    </a>
                  )}
                  {task.blocker_note && (
                    <p style={{ margin: 0, color: 'var(--danger)', fontSize: '0.9rem' }}>
                      Blocker: {task.blocker_note}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 mt-3">
                    {task.status === 'todo' && (
                      <button type="button" className="btn btn-primary w-full sm:w-auto min-h-[44px]" style={{ padding: '8px 16px' }} disabled={busy} onClick={() => void updateTask(task.id, { status: 'in_progress' })}>
                        Start
                      </button>
                    )}
                    {(task.status === 'in_progress' || task.status === 'changes_requested') && (
                      <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                        <input
                          type="url"
                          placeholder="Drive / asset URL (optional)"
                          value={submissionDrafts[task.id] ?? task.submission_url ?? ''}
                          onChange={(e) => setSubmissionDrafts((d) => ({ ...d, [task.id]: e.target.value }))}
                          style={{ flex: 1, minWidth: 200 }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary w-full sm:w-auto min-h-[44px]"
                          style={{ padding: '8px 16px', whiteSpace: 'nowrap' }}
                          disabled={busy}
                          onClick={() =>
                            void updateTask(task.id, {
                              status: 'submitted',
                              submission_url: submissionDrafts[task.id] ?? task.submission_url ?? undefined,
                            })
                          }
                        >
                          Mark Done
                        </button>
                      </div>
                    )}
                    {canManage && task.status === 'submitted' && (
                      <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          className="btn btn-primary w-full sm:w-auto min-h-[44px]"
                          style={{ padding: '8px 16px' }}
                          disabled={busy}
                          onClick={() => void updateTask(task.id, { status: 'approved' })}
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline w-full sm:w-auto min-h-[44px]"
                          style={{ padding: '8px 16px' }}
                          disabled={busy}
                          onClick={() => void updateTask(task.id, { status: 'changes_requested' })}
                        >
                          Needs Changes
                        </button>
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        placeholder="Report a blocker..."
                        value={blockerDrafts[task.id] ?? ''}
                        onChange={(e) => setBlockerDrafts((d) => ({ ...d, [task.id]: e.target.value }))}
                        style={{ flex: 1, minWidth: 180 }}
                      />
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '8px 14px', minHeight: 40, whiteSpace: 'nowrap' }}
                        disabled={busy || !(blockerDrafts[task.id]?.trim())}
                        onClick={() => {
                          void updateTask(task.id, { blocker_note: blockerDrafts[task.id]?.trim() ?? '' });
                          setBlockerDrafts((d) => ({ ...d, [task.id]: '' }));
                        }}
                      >
                        Report blocker
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{
                        fontSize: '0.82rem',
                        padding: '8px 14px',
                        minHeight: 40,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        border: '1px solid var(--border)',
                        background: openComments[task.id] ? 'var(--surface)' : 'transparent',
                      }}
                      onClick={() => toggleComments(task.id)}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Comments {commentsByTask[task.id]?.length ? `(${commentsByTask[task.id].length})` : ''}</span>
                    </button>
                  </div>

                  {/* Task Discussion & @Mentions Section */}
                  {openComments[task.id] && (
                    <div
                      style={{
                        marginTop: 14,
                        padding: '14px 16px',
                        background: 'var(--surface)',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        display: 'grid',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          Task Discussion &amp; @Mentions
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Tip: Tag teammates with @name
                        </span>
                      </div>

                      {/* Mentions quick picker */}
                      {assignees.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Mention:</span>
                          {assignees.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              style={{
                                fontSize: '0.72rem',
                                padding: '2px 8px',
                                borderRadius: 12,
                                border: '1px solid var(--border)',
                                background: 'transparent',
                                cursor: 'pointer',
                                color: 'var(--text-primary)',
                              }}
                              onClick={() => insertMention(task.id, a.full_name)}
                            >
                              @{a.full_name.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Existing comments */}
                      {loadingComments[task.id] ? (
                        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          Loading thread...
                        </p>
                      ) : commentsByTask[task.id]?.length ? (
                        <div style={{ display: 'grid', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                          {commentsByTask[task.id].map((c) => (
                            <div
                              key={c.id}
                              style={{
                                padding: '8px 12px',
                                background: 'rgba(255, 255, 255, 0.03)',
                                borderRadius: 6,
                                border: '1px solid var(--border-hairline)',
                                fontSize: '0.85rem',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  marginBottom: 4,
                                  fontSize: '0.75rem',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <strong style={{ color: 'var(--text-primary)' }}>{c.author_name}</strong>
                                <span>{new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                              <div style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>
                                {renderFormattedComment(c.body)}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          No comments yet. Mention a teammate to send them a task notification.
                        </p>
                      )}

                      {/* Post comment input */}
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          type="text"
                          placeholder="Write a comment or feedback... (@name)"
                          value={newCommentDrafts[task.id] ?? ''}
                          onChange={(e) =>
                            setNewCommentDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleAddComment(task.id);
                            }
                          }}
                          style={{ flex: 1, fontSize: '0.85rem' }}
                        />
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={postingComment[task.id] || !(newCommentDrafts[task.id]?.trim())}
                          onClick={() => void handleAddComment(task.id)}
                          style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                        >
                          {postingComment[task.id] ? 'Posting...' : 'Post'}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
