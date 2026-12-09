import { cn } from "@/lib/utils";

/** Inline message under a form; `role="alert"` so screen readers announce it. */
export function FormAlert({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-3 py-2 text-sm",
        tone === "error"
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-emerald-600/30 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300",
      )}
    >
      {children}
    </p>
  );
}
