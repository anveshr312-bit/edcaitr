import { SkeletonBox, TopRouteProgress } from '../../../../components/ui/Skeleton';

export default function WorkspaceEventIdLoading() {
  return (
    <div className="min-h-screen bg-[#F4F3EF] dark:bg-[#161514]">
      <TopRouteProgress />
      <div className="mx-auto w-full max-w-[1380px] px-3.5 py-4 sm:px-6 sm:py-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <SkeletonBox width={150} height={36} borderRadius={999} />
          <SkeletonBox width={120} height={36} borderRadius={999} />
        </div>
        <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-5 sm:p-6 border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <SkeletonBox width={140} height={14} borderRadius={6} />
          <SkeletonBox width={240} height={34} borderRadius={10} />
          <div className="flex gap-2 pt-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBox key={i} width={96} height={34} borderRadius={999} />
            ))}
          </div>
        </div>
        <SkeletonBox height={280} borderRadius={22} />
      </div>
    </div>
  );
}
