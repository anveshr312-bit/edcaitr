import { CardGridSkeleton, PageHeaderSkeleton } from '../../../../components/ui/Skeleton';

export default function EventDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-3 py-4 sm:px-6 sm:py-6 space-y-4 animate-pulse">
      <PageHeaderSkeleton titleWidth={240} />
      <CardGridSkeleton count={3} />
    </div>
  );
}
