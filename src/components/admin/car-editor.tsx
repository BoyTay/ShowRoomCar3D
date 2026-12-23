"use client";

import { Tabs } from "@base-ui/react/tabs";
import {
  IconAlertTriangle,
  IconBadge3d,
  IconCheck,
  IconGauge,
  IconInfoCircle,
  IconLayoutGrid,
  IconPhoto,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { flushSync } from "react-dom";
import {
  type CarFormState,
  saveModelLicense,
  saveSpecs,
  saveSpot,
  updateCar,
} from "@/app/[locale]/admin/cars/actions";
import { Button } from "@/components/ui/button";
import { formText } from "@/lib/admin/form-diff";
import type { SpotId } from "@/lib/lobby/spots";
import { cn } from "@/lib/utils";
import {
  type CarValues,
  DescriptionFields,
  GeneralFields,
  LicenseFields,
  type LicenseValues,
  SpecsFields,
  type SpecsValues,
} from "./car-forms";
import { CardPreview, type PreviewCar } from "./card-preview";
import { FORM_GRID, SaveStatus } from "./catalog-fields";
import { SpotFields } from "./spot-fields";
import { useToast } from "./toaster";

const TABS = [
  { id: "info", icon: <IconInfoCircle /> },
  { id: "specs", icon: <IconGauge /> },
  { id: "photos", icon: <IconPhoto /> },
  { id: "model", icon: <IconBadge3d /> },
  { id: "hall", icon: <IconLayoutGrid /> },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** The forms the one Save button sends, in this order, and where each one is. */
const PARTS = {
  general: { tab: "info", send: updateCar },
  description: { tab: "info", send: updateCar },
  specs: { tab: "specs", send: saveSpecs },
  license: { tab: "model", send: saveModelLicense },
  slot: { tab: "hall", send: saveSpot },
} as const satisfies Record<
  string,
  {
    tab: TabId;
    send: (prev: CarFormState, data: FormData) => Promise<CarFormState>;
  }
>;
type Part = keyof typeof PARTS;
const PART_IDS = Object.keys(PARTS) as Part[];

/** A number typed so far, or null while it is not one. */
function typedNumber(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "")
    .trim()
    .replace(",", ".");
  return text !== "" && Number.isFinite(Number(text)) ? Number(text) : null;
}

/**
 * One car, in five tabs. All tabs stay in the page, so nothing typed is lost
 * between them, and one bar saves every form that changed. Photos, videos and
 * the model file are sent as they are picked, on their own.
 */
export function CarEditor({
  car,
  models,
  specs,
  license,
  places,
  cover,
  ready,
  photos,
  modelFile,
}: {
  car: CarValues;
  models: { id: string; label: string }[];
  specs: SpecsValues | null;
  license: LicenseValues;
  places: { spot: SpotId; carId: string; name: string }[];
  /** The photo on the customer's card. */
  cover: string | null;
  ready: { cover: boolean; description: boolean; model: boolean };
  photos: ReactNode;
  modelFile: ReactNode;
}) {
  const t = useTranslations("AdminCars");
  const tc = useTranslations("AdminCatalog.common");
  const say = useToast();
  const root = useRef<HTMLDivElement>(null);
  /** Each form as last saved. */
  const saved = useRef<Partial<Record<Part, string>>>({});
  const [tab, setTab] = useState<TabId>("info");
  const [dirty, setDirty] = useState<readonly Part[]>([]);
  const [states, setStates] = useState<Partial<Record<Part, CarFormState>>>({});
  const [saving, startSaving] = useTransition();
  const [preview, setPreview] = useState<PreviewCar>({
    name: models.find((m) => m.id === car.modelId)?.label ?? car.slug,
    year: String(car.year),
    price: car.price,
    condition: car.condition,
    mileageKm: car.mileageKm,
    horsepower: specs?.horsepower ?? null,
    accel: specs?.accel0100 ?? null,
  });

  const formOf = (part: Part) =>
    root.current?.querySelector<HTMLFormElement>(`form[data-part="${part}"]`);

  const check = useCallback(() => {
    setDirty(
      PART_IDS.filter((part) => {
        const form = formOf(part);
        if (!form) return false;
        saved.current[part] ??= formText(form, true);
        return formText(form) !== saved.current[part];
      }),
    );
    const general = formOf("general");
    const figures = formOf("specs");
    if (!general || !figures) return;
    const g = new FormData(general);
    const s = new FormData(figures);
    setPreview({
      name:
        models.find((m) => m.id === g.get("modelId"))?.label ??
        String(g.get("slug")),
      year: String(g.get("year")),
      price: typedNumber(g.get("price")),
      condition: String(g.get("condition")),
      mileageKm: typedNumber(g.get("mileageKm")),
      horsepower: typedNumber(s.get("horsepower")),
      accel: typedNumber(s.get("accel0100")),
    });
  }, [models]);

  // Typed before the page woke up: those changes count too.
  useEffect(() => {
    const id = requestAnimationFrame(check);
    return () => cancelAnimationFrame(id);
  }, [check]);

  const unsaved = dirty.length > 0;
  const question = t("bar.leave");
  useEffect(() => {
    if (!unsaved) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    // Links inside the site change the page without unloading it.
    const ask = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (e.ctrlKey || e.metaKey || e.shiftKey || window.confirm(question))
        return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("beforeunload", stay);
    document.addEventListener("click", ask, true);
    return () => {
      window.removeEventListener("beforeunload", stay);
      document.removeEventListener("click", ask, true);
    };
  }, [unsaved, question]);

  function save() {
    const forms = dirty.flatMap((part) => {
      const form = formOf(part);
      return form ? [{ part, form }] : [];
    });
    const wrong = forms.find(({ form }) => !form.checkValidity());
    if (wrong) {
      // The browser points at a field only once its tab is shown.
      flushSync(() => setTab(PARTS[wrong.part].tab));
      wrong.form.reportValidity();
      return;
    }
    const sent = forms.map(({ part, form }) => ({
      part,
      data: new FormData(form),
      text: formText(form),
    }));
    startSaving(async () => {
      const results: Partial<Record<Part, CarFormState>> = {};
      for (const { part, data, text } of sent) {
        const state = await PARTS[part].send(null, data);
        results[part] = state;
        if (state?.ok) saved.current[part] = text;
      }
      const failed = sent.find(({ part }) => !results[part]?.ok);
      startSaving(() => {
        setStates(results);
        check();
        if (failed) setTab(PARTS[failed.part].tab);
      });
      say(
        failed ? { error: true, text: t("bar.failed") } : { text: tc("saved") },
      );
    });
  }

  const form = (part: Part, title: string, fields: ReactNode, wide = false) => (
    <form
      data-part={part}
      aria-labelledby={`part-${part}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (unsaved && !saving) save();
      }}
      className={wide ? "flex max-w-4xl flex-col gap-4" : FORM_GRID}
    >
      <h2
        id={`part-${part}`}
        className="col-span-full text-lg leading-snug font-semibold"
      >
        {title}
      </h2>
      <input
        type="hidden"
        name={part === "general" || part === "description" ? "id" : "carId"}
        value={car.id}
      />
      <input type="hidden" name="part" value={part} />
      {fields}
      {states[part]?.ok === false ? (
        <SaveStatus state={states[part]} success="" />
      ) : null}
    </form>
  );

  const forms: Record<Part, ReactNode> = {
    general: form(
      "general",
      t("edit.general"),
      <GeneralFields
        p="car-general"
        state={states.general ?? null}
        models={models}
        car={car}
      />,
    ),
    description: form(
      "description",
      t("edit.description"),
      <DescriptionFields
        p="car-description"
        state={states.description ?? null}
        description={car.description}
      />,
    ),
    specs: form(
      "specs",
      t("edit.specs"),
      <SpecsFields p="car-specs" state={states.specs ?? null} specs={specs} />,
    ),
    license: form(
      "license",
      t("edit.license"),
      <LicenseFields
        p="car-license"
        state={states.license ?? null}
        license={license}
      />,
    ),
    slot: form(
      "slot",
      t("edit.slot"),
      <SpotFields carId={car.id} places={places} />,
      true,
    ),
  };
  const panels: Record<TabId, ReactNode> = {
    info: (
      <>
        {forms.general}
        {forms.description}
      </>
    ),
    specs: forms.specs,
    photos,
    model: (
      <>
        {forms.license}
        {modelFile}
      </>
    ),
    hall: forms.slot,
  };

  const needs = [
    { key: "cover", tab: "photos", done: ready.cover },
    { key: "description", tab: "info", done: ready.description },
    { key: "model", tab: "model", done: ready.model },
  ] as const;

  return (
    <div
      ref={root}
      onInput={check}
      onChange={check}
      className="flex flex-1 flex-col justify-between"
    >
      <Tabs.Root
        value={tab}
        onValueChange={(to: TabId) => setTab(to)}
        className="grid items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_19rem]"
      >
        <div className="min-w-0">
          <Tabs.List
            aria-label={t("edit.tabs")}
            className="flex [scrollbar-width:none] gap-1 overflow-x-auto border-b"
          >
            {TABS.map(({ id, icon }) => {
              const changed = dirty.some((part) => PARTS[part].tab === id);
              return (
                <Tabs.Tab
                  key={id}
                  value={id}
                  className="text-muted-foreground hover:text-foreground data-active:border-foreground data-active:text-foreground -mb-px flex min-h-12 shrink-0 cursor-pointer items-center gap-2 border-b-2 border-transparent px-3 text-[0.9375rem] font-medium whitespace-nowrap outline-offset-[-2px] transition-colors [&_svg]:size-5"
                >
                  <span aria-hidden="true">{icon}</span>
                  {t(`edit.tab.${id}`)}
                  {changed ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="bg-warning size-2 rounded-full"
                      />
                      <span className="sr-only">{t("bar.unsaved")}</span>
                    </>
                  ) : null}
                </Tabs.Tab>
              );
            })}
          </Tabs.List>
          {TABS.map(({ id }) => (
            <Tabs.Panel
              key={id}
              value={id}
              keepMounted
              className="flex flex-col gap-10 pt-6 outline-offset-4 [&[hidden]]:hidden"
            >
              {panels[id]}
            </Tabs.Panel>
          ))}
        </div>

        <aside
          aria-label={t("preview.title")}
          className="flex max-w-sm flex-col gap-5 xl:sticky xl:top-[calc(var(--header-height)+1.5rem)] xl:max-w-none"
        >
          <div>
            <h2 className="mb-2.5 text-[0.9375rem] font-semibold">
              {t("preview.title")}
            </h2>
            <CardPreview car={preview} cover={cover} />
          </div>
          <ul className="flex flex-col">
            {needs.map(({ key, tab: to, done }) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => setTab(to)}
                  className="hover:bg-muted -mx-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer items-center gap-2.5 rounded-md px-2 text-left text-[0.9375rem] transition-colors [&_svg]:size-5 [&_svg]:shrink-0"
                >
                  {done ? (
                    <IconCheck aria-hidden="true" className="text-success" />
                  ) : (
                    <IconAlertTriangle
                      aria-hidden="true"
                      className="text-warning"
                    />
                  )}
                  {t(`preview.${key}.${done ? "has" : "lacks"}`)}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </Tabs.Root>

      {/* Its line runs on to the edge of a screen wider than the content. */}
      <div
        data-savebar=""
        className="after:bg-background bg-background after:border-border sticky bottom-0 z-20 -mx-4 mt-8 flex min-h-17 items-center justify-between gap-4 border-t px-4 after:absolute after:-inset-y-px after:left-full after:w-screen after:border-t lg:-mx-9 lg:px-9"
      >
        <p
          role="status"
          className={cn(
            "text-[0.9375rem]",
            unsaved ? "font-medium" : "text-muted-foreground",
          )}
        >
          {t(unsaved ? "bar.unsaved" : "bar.clean")}
        </p>
        <Button
          type="button"
          onClick={save}
          loading={saving}
          disabled={!unsaved}
          className="min-w-24"
        >
          {t("save")}
        </Button>
      </div>
    </div>
  );
}
