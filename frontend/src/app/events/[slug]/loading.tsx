import { SkeletonBox } from '../../../components/ui/Skeleton';

export default function EventDetailLoading() {
  return (
    <div className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 grid gap-5">
        <SkeletonBox width="70%" height={38} />
        <SkeletonBox width="100%" height={300} borderRadius={12} />
        <SkeletonBox width="100%" height={16} />
        <SkeletonBox width="92%" height={16} />
        <SkeletonBox width="64%" height={16} />
      </div>
      <div className="card lg:col-span-5" style={{ gap: 16 }}>
        <SkeletonBox width={140} height={24} />
        <SkeletonBox width="100%" height={18} />
        <SkeletonBox width="80%" height={18} />
        <SkeletonBox width="100%" height={44} borderRadius={999} />
      </div>
    </div>
  );
}
