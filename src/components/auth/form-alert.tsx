import { Notice } from "@/components/ui/notice";

/** Inline message under a form; `role="alert"` so screen readers announce it. */
export function FormAlert({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  return (
    <Notice tone={tone} role={tone === "error" ? "alert" : "status"}>
      {children}
    </Notice>
  );
}
