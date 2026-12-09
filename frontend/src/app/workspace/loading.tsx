import { SkeletonBox, TopRouteProgress } from '../../components/ui/Skeleton';

export default function WorkspaceLoading() {
  return (
    <div className="min-h-screen bg-[#F4F3EF] dark:bg-[#161514]">
      <TopRouteProgress />
      <div className="mx-auto w-full max-w-[1380px] px-3.5 py-4 sm:px-6 sm:py-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <SkeletonBox width={150} height={36} borderRadius={999} />
          <SkeletonBox width={360} height={38} borderRadius={999} className="hidden lg:block" />
          <div className="flex items-center gap-2">
            <SkeletonBox width={110} height={36} borderRadius={999} />
            <SkeletonBox width={36} height={36} borderRadius={999} />
          </div>
        </div>
        <div className="rounded-[22px] bg-[#FCFBF8] dark:bg-[#1E1D1B] p-6 border border-black/[0.04] dark:border-white/[0.06] space-y-4">
          <SkeletonBox width={220} height={32} borderRadius={10} />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SkeletonBox height={88} borderRadius={16} />
            <SkeletonBox height={88} borderRadius={16} />
            <SkeletonBox height={88} borderRadius={16} />
            <SkeletonBox height={88} borderRadius={16} />
          </div>
        </div>
      </div>
    </div>
  );
}
