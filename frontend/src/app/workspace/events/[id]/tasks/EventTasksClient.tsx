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
  const [openSubmitLink, setOpenSubmitLink] = useState<Record<string, boolean>>({});
  const [openBlockerForm, setOpenBlockerForm] = useState<Record<string, boolean>>({});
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

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="m-0 font-display text-lg font-medium text-[#202020] dark:text-[#F4F3EF]">
            Tasks ({visibleTasks.length})
          </h2>
          <select
            value={filterTeam}
            onChange={(e) => setFilterTeam(e.target.value)}
            className="w-full sm:w-auto sm:max-w-[260px] rounded-[14px] border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#1E1D1B] px-3.5 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none min-h-[40px]"
          >
            <option value="ALL">All operational teams</option>
            {teams.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {message && (
          <p role="status" aria-live="polite" className="m-0 rounded-[14px] bg-[#C51E2E]/10 px-3.5 py-2 text-xs font-medium text-[#C51E2E]">
            {message}
          </p>
        )}

        {visibleTasks.length === 0 ? (
          <div className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] border border-black/[0.05] dark:border-white/[0.08] p-5 text-xs text-[#777570]">
            No tasks match this filter.
          </div>
        ) : (
          <div className="grid gap-3.5">
            {visibleTasks.map((task) => {
              const owner = assignees.find((a) => a.id === task.assignee_id);
              const showLinkInput = Boolean(openSubmitLink[task.id]);
              const showBlockerInput = Boolean(openBlockerForm[task.id]);
              return (
                <article
                  key={task.id}
                  id={`task-${task.id}`}
                  className="rounded-[20px] bg-[#FCFBF8] dark:bg-[#1E1D1B] border border-black/[0.05] dark:border-white/[0.08] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        task.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : task.status === 'submitted'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : task.status === 'changes_requested'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-[#C51E2E]/10 text-[#C51E2E]'
                      }`}
                    >
                      {STATUS_LABELS[task.status] ?? task.status.replace('_', ' ')}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#777570] dark:text-[#A39E96]">
                      <span className="rounded-md bg-[#F4F3EF] dark:bg-[#171614] px-2 py-0.5 font-medium text-[#202020] dark:text-[#F4F3EF]">
                        {task.team_code}
                      </span>
                      {owner && <span>· {owner.full_name}</span>}
                      {task.due_at && <span>· Due {new Date(task.due_at).toLocaleDateString('en-IN')}</span>}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="m-0 font-display text-base font-medium text-[#202020] dark:text-[#F4F3EF]">
                      {task.title}
                    </h3>
                    {task.brief && (
                      <p className="m-0 text-xs text-[#777570] dark:text-[#A39E96] leading-relaxed">
                        {task.brief}
                      </p>
                    )}
                    {task.deliverable_spec && (
                      <p className="m-0 text-[11px] text-[#777570] dark:text-[#A39E96]">
                        Deliverable: {task.deliverable_spec}
                      </p>
                    )}
                    {task.submission_url && (
                      <a
                        href={task.submission_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-xs font-medium text-[#C51E2E] hover:underline"
                      >
                        Submitted asset link →
                      </a>
                    )}
                    {task.blocker_note && (
                      <p className="m-0 rounded-xl bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                        Blocker: {task.blocker_note}
                      </p>
                    )}
                  </div>

                  {/* Primary Action + Compact Secondary Toggles */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {task.status === 'todo' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateTask(task.id, { status: 'in_progress' })}
                        className="w-full sm:w-auto min-h-[40px] rounded-full border-0 bg-[#C51E2E] px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                      >
                        Start
                      </button>
                    )}

                    {(task.status === 'in_progress' || task.status === 'changes_requested') && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void updateTask(task.id, {
                              status: 'submitted',
                              submission_url: submissionDrafts[task.id] ?? task.submission_url ?? undefined,
                            })
                          }
                          className="w-full sm:w-auto min-h-[40px] rounded-full border-0 bg-[#C51E2E] px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                        >
                          Mark Done
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenSubmitLink((p) => ({ ...p, [task.id]: !p[task.id] }))}
                          className="min-h-[38px] rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-1.5 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer"
                        >
                          {showLinkInput ? 'Hide link' : 'Submit link'}
                        </button>
                      </>
                    )}

                    {canManage && task.status === 'submitted' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void updateTask(task.id, { status: 'approved' })}
                          className="w-full sm:w-auto min-h-[40px] rounded-full border-0 bg-emerald-600 px-4 py-2 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void updateTask(task.id, { status: 'changes_requested' })}
                          className="w-full sm:w-auto min-h-[40px] rounded-full border border-black/[0.12] dark:border-white/[0.15] bg-transparent px-4 py-2 text-xs font-medium text-[#202020] dark:text-[#F4F3EF] cursor-pointer disabled:opacity-50"
                        >
                          Needs Changes
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setOpenBlockerForm((p) => ({ ...p, [task.id]: !p[task.id] }))}
                      className="min-h-[38px] rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-transparent px-3 py-1.5 text-xs font-medium text-[#777570] dark:text-[#A39E96] hover:text-[#202020] dark:hover:text-[#F4F3EF] cursor-pointer"
                    >
                      {showBlockerInput ? 'Cancel blocker' : 'Report blocker'}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleComments(task.id)}
                      className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        openComments[task.id]
                          ? 'bg-[#242424] text-[#FCFBF8] dark:bg-[#F4F3EF] dark:text-[#202020]'
                          : 'bg-transparent text-[#777570] dark:text-[#A39E96] hover:text-[#202020] dark:hover:text-[#F4F3EF]'
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Comments {commentsByTask[task.id]?.length ? `(${commentsByTask[task.id].length})` : ''}</span>
                    </button>
                  </div>

                  {/* Expandable Submit Link Input */}
                  {showLinkInput && (task.status === 'in_progress' || task.status === 'changes_requested') && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="url"
                        placeholder="Paste Drive / asset URL..."
                        value={submissionDrafts[task.id] ?? task.submission_url ?? ''}
                        onChange={(e) => setSubmissionDrafts((d) => ({ ...d, [task.id]: e.target.value }))}
                        className="flex-1 rounded-[12px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void updateTask(task.id, {
                            status: 'submitted',
                            submission_url: submissionDrafts[task.id] ?? task.submission_url ?? undefined,
                          })
                        }
                        className="min-h-[38px] rounded-full border-0 bg-[#C51E2E] px-4 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                      >
                        Save &amp; Mark Done
                      </button>
                    </div>
                  )}

                  {/* Expandable Report Blocker Input */}
                  {showBlockerInput && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Describe what's blocking this task..."
                        value={blockerDrafts[task.id] ?? ''}
                        onChange={(e) => setBlockerDrafts((d) => ({ ...d, [task.id]: e.target.value }))}
                        className="flex-1 rounded-[12px] border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F3EF] dark:bg-[#171614] px-3 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busy || !(blockerDrafts[task.id]?.trim())}
                        onClick={() => {
                          void updateTask(task.id, { blocker_note: blockerDrafts[task.id]?.trim() ?? '' });
                          setBlockerDrafts((d) => ({ ...d, [task.id]: '' }));
                          setOpenBlockerForm((p) => ({ ...p, [task.id]: false }));
                        }}
                        className="min-h-[38px] rounded-full border-0 bg-[#242424] dark:bg-[#F4F3EF] px-4 py-1.5 text-xs font-medium text-[#FCFBF8] dark:text-[#202020] cursor-pointer disabled:opacity-50"
                      >
                        Submit Blocker
                      </button>
                    </div>
                  )}

                  {/* Task Discussion & @Mentions Section */}
                  {openComments[task.id] && (
                    <div className="mt-2 rounded-[16px] border border-black/[0.06] dark:border-white/[0.08] bg-[#F4F3EF] dark:bg-[#171614] p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#202020] dark:text-[#F4F3EF]">
                          Task Discussion &amp; @Mentions
                        </span>
                        <span className="text-[11px] text-[#777570]">Tag teammates with @name</span>
                      </div>

                      {assignees.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-[#777570]">Mention:</span>
                          {assignees.slice(0, 12).map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => insertMention(task.id, a.full_name)}
                              className="rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-transparent px-2 py-0.5 text-[11px] text-[#202020] dark:text-[#F4F3EF] cursor-pointer hover:border-[#C51E2E]"
                            >
                              @{a.full_name.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      )}

                      {loadingComments[task.id] ? (
                        <p className="m-0 text-xs text-[#777570]">Loading thread...</p>
                      ) : commentsByTask[task.id]?.length ? (
                        <div className="grid gap-2 max-h-[220px] overflow-y-auto">
                          {commentsByTask[task.id].map((c) => (
                            <div
                              key={c.id}
                              className="rounded-xl border border-black/[0.05] dark:border-white/[0.06] bg-[#FCFBF8] dark:bg-[#1E1D1B] px-3 py-2 text-xs"
                            >
                              <div className="flex justify-between mb-1 text-[11px] text-[#777570]">
                                <strong className="text-[#202020] dark:text-[#F4F3EF]">{c.author_name}</strong>
                                <span>{new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                              <div className="m-0 whitespace-pre-wrap leading-relaxed text-[#202020] dark:text-[#F4F3EF]">
                                {renderFormattedComment(c.body)}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="m-0 text-xs text-[#777570]">
                          No comments yet. Mention a teammate to send them a task notification.
                        </p>
                      )}

                      <div className="flex gap-2">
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
                          className="flex-1 rounded-[12px] border border-black/[0.08] dark:border-white/[0.1] bg-[#FCFBF8] dark:bg-[#1E1D1B] px-3 py-2 text-xs text-[#202020] dark:text-[#F4F3EF] focus:border-[#C51E2E] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={postingComment[task.id] || !(newCommentDrafts[task.id]?.trim())}
                          onClick={() => void handleAddComment(task.id)}
                          className="rounded-full border-0 bg-[#C51E2E] px-4 py-1.5 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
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
