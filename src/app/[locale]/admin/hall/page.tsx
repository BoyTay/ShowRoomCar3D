import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HallPlan } from "@/components/admin/hall-plan";
import { Skeleton } from "@/components/ui/skeleton";
import { readStock } from "@/lib/admin/read-stock";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";

async function Hall() {
  const user = await getCurrentUser();
  if (!user || !hasRole(user.role, "staff")) notFound();
  const cars = await readStock();
  return (
    <HallPlan
      cars={cars.map(({ id, name, year, cover, published, spot }) => ({
        id,
        name,
        year,
        cover,
        published,
        spot,
      }))}
    />
  );
}

export default function AdminHallPage() {
  return (
    <main className="flex flex-col gap-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-14 w-72" />
            <Skeleton className="aspect-3/2 max-w-3xl rounded-lg" />
          </>
        }
      >
        <Hall />
      </Suspense>
    </main>
  );
}
