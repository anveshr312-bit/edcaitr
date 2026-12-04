export default function WorkspaceCalendarLoading() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 sm:py-10 space-y-6 animate-pulse">
      <div className="h-5 w-48 rounded bg-[var(--surface-subtle)]" />
      <div className="h-28 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]" />
      <div className="h-96 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]" />
    </div>
  );
}
