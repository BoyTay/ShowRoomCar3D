import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** The shape of car cards while they load; `label` is for screen readers. */
export function CarGridSkeleton({
  label,
  count = 4,
  className,
}: {
  label: string;
  count?: number;
  className?: string;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={cn(i > 1 && "max-sm:hidden")}>
            <Skeleton className="aspect-video w-full rounded-sm" />
            <div className="flex flex-col gap-3 pt-3.5">
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-5 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
