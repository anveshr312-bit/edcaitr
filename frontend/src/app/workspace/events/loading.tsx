import { SkeletonBox, TopRouteProgress } from '../../../components/ui/Skeleton';

export default function WorkspaceEventsLoading() {
  return (
    <div className="min-h-screen bg-[#F4F3EF] dark:bg-[#161514]">
      <TopRouteProgress />
      <div className="mx-auto w-full max-w-[1380px] px-3.5 py-4 sm:px-6 sm:py-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <SkeletonBox width={150} height={36} borderRadius={999} />
          <SkeletonBox width={140} height={36} borderRadius={999} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBox key={i} height={152} borderRadius={20} />
          ))}
        </div>
      </div>
    </div>
  );
}
