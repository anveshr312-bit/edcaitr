export default function ContactLoading() {
  return (
    <div className="mx-auto w-full max-w-[1160px] px-4 py-6 sm:px-6 sm:py-10 space-y-8 animate-pulse">
      <div className="h-40 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)]" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 h-80 rounded-xl bg-[var(--surface)] border border-[var(--border-hairline)]" />
        <div className="lg:col-span-5 h-80 rounded-xl bg-[var(--surface)] border border-[var(--border-hairline)]" />
      </div>
    </div>
  );
}
