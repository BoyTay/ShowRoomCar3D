import { IconCube, IconTrash } from "@tabler/icons-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/catalog/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminComponents");
  return { title: t("title"), robots: { index: false } };
}

const LEVELS = ["default", "outline", "ghost", "destructive", "scene"] as const;
const TONES = ["success", "warning", "error", "info"] as const;

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-base">{title}</h3>
      {children}
    </div>
  );
}

/** Every component once, on the ground it is put on (`id` keeps labels apart). */
function Samples({ id }: { id: string }) {
  const t = useTranslations("AdminComponents");
  const levelName = (level: (typeof LEVELS)[number]) =>
    t(level === "default" ? "primary" : level);
  return (
    <div className="flex flex-col gap-10">
      <Group title={t("type")}>
        <p className="font-heading text-3xl font-semibold">{t("heading")}</p>
        <p>{t("body")}</p>
      </Group>
      <Group title={t("buttons")}>
        <div className="flex flex-wrap gap-3">
          {LEVELS.map((level) => (
            <Button key={level} type="button" variant={level}>
              {levelName(level)}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" disabled>
            {t("disabled")}
          </Button>
          <Button type="button" loading>
            {t("loading")}
          </Button>
          <Button type="button" variant="outline" aria-pressed="true">
            {t("pressed")}
          </Button>
          <Button type="button" variant="outline" size="sm">
            <IconCube aria-hidden="true" />
            {t("small")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("icon")}
          >
            <IconTrash aria-hidden="true" />
          </Button>
        </div>
      </Group>
      <Group title={t("fields")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-input`}>{t("input")}</Label>
            <Input id={`${id}-input`} placeholder={t("placeholder")} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-invalid`}>{t("invalid")}</Label>
            <Input
              id={`${id}-invalid`}
              aria-invalid
              aria-describedby={`${id}-invalid-error`}
            />
            <p id={`${id}-invalid-error`} className="text-destructive text-sm">
              {t("invalidHint")}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-locked`}>{t("locked")}</Label>
            <Input id={`${id}-locked`} disabled />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-select`}>{t("select")}</Label>
            <Select id={`${id}-select`}>
              <option>{t("primary")}</option>
              <option>{t("outline")}</option>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-textarea`}>{t("textarea")}</Label>
            <Textarea id={`${id}-textarea`} />
          </div>
          <label className="flex min-h-11 items-center gap-2.5 self-start text-sm">
            <Checkbox defaultChecked />
            {t("checkbox")}
          </label>
        </div>
      </Group>
      <Group title={t("status")}>
        <div className="flex flex-wrap gap-3">
          <StatusBadge status="holding" />
          <StatusBadge status="reserved" />
          <StatusBadge status="sold" />
        </div>
      </Group>
      <Group title={t("notices")}>
        <div className="grid gap-3 sm:grid-cols-2">
          {TONES.map((tone) => (
            <Notice key={tone} tone={tone}>
              {t(tone)}
            </Notice>
          ))}
        </div>
      </Group>
      <Group title={t("skeleton")}>
        <div className="flex max-w-xs flex-col gap-3">
          <Skeleton className="aspect-video w-full" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      </Group>
    </div>
  );
}

/** For whoever changes the interface: nothing here reads or saves data. */
export default function ComponentsPage() {
  const t = useTranslations("AdminComponents");
  return (
    <main className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl">{t("title")}</h1>
        <p className="text-muted-foreground max-w-prose">{t("intro")}</p>
      </div>
      <section className="flex flex-col gap-6">
        <h2 className="text-xl">{t("light")}</h2>
        <Samples id="light" />
      </section>
      <section className="dark bg-background text-foreground flex flex-col gap-6 rounded-lg p-4 sm:p-6">
        <h2 className="text-xl">{t("dark")}</h2>
        <Samples id="dark" />
      </section>
    </main>
  );
}
