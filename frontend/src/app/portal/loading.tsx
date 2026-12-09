import { SkeletonBox, TopRouteProgress } from '../../components/ui/Skeleton';

export default function PortalLoading() {
  return (
    <div className="mx-auto w-full max-w-[1040px] px-3.5 py-4 sm:px-6 sm:py-10 space-y-5">
      <TopRouteProgress />
      <SkeletonBox width={180} height={18} borderRadius={8} />
      <SkeletonBox height={164} borderRadius={18} />
      <div className="grid grid-cols-3 gap-3">
        <SkeletonBox height={88} borderRadius={16} />
        <SkeletonBox height={88} borderRadius={16} />
        <SkeletonBox height={88} borderRadius={16} />
      </div>
      <SkeletonBox height={240} borderRadius={18} />
    </div>
  );
}
