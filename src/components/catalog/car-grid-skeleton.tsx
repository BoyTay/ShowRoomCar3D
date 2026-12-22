import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** The shape of car cards while they load; `label` is for screen readers. */
export function CarGridSkeleton({
  label,
  count = 6,
  className,
}: {
  label: string;
  count?: number;
  className?: string;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }, (_, i) => (
          <div
            key={i}
            className={cn(
              "bg-card overflow-hidden rounded-xl",
              i > 2 && "max-sm:hidden",
            )}
          >
            <Skeleton className="aspect-[8/5] w-full rounded-none" />
            <div className="flex flex-col gap-3 p-4">
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-5 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
