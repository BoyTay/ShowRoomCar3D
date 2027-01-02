import "server-only";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import {
  DAYS_AHEAD,
  FIRST_HOUR,
  LAST_HOUR,
  NOTICE_HOURS,
} from "@/lib/bookings/slots";
import { formatMoney } from "@/lib/money";
import { getDepositSettings } from "@/lib/orders/queries";
import { depositOf } from "@/lib/orders/state";
import { SHOWROOM } from "@/lib/showroom";
import { createPublicSupabase } from "@/lib/supabase/public";
import { carsIn, ceilingOf, names, topicOf } from "./match";
import { carsMeant, rankings } from "./rank";

/** More would not fit in what the free model reads at once. */
const MAX_CARS = 50;
/** As many as a small window shows well. */
const LISTED = 12;

/**
 * Published cars as any guest may see them. Read anew for each question: an
 * answer must not call a car available that was reserved a minute ago.
 */
async function readCars() {
  const { data, error } = await createPublicSupabase()
    .from("cars")
    .select(
      "year, price, status, condition, fuel_type, mileage_km, car_models!inner(name, body_type, brands!inner(name)), car_specs(horsepower, torque_nm, top_speed_kmh, accel_0_100, transmission)",
    )
    .eq("is_published", true)
    // The enum's order: available first, sold last.
    .order("status")
    .order("price")
    .limit(MAX_CARS);
  if (error) throw new Error("chatbot cars read failed", { cause: error });
  return data;
}

/** What the assistant knows, and its answers without a language model. */
export async function readKnowledge(locale: Locale) {
  const [t, terms, footer, cars, rows, deposit] = await Promise.all([
    getTranslations({ locale, namespace: "BotAnswers" }),
    getTranslations({ locale, namespace: "DepositTerms" }),
    getTranslations({ locale, namespace: "Footer" }),
    getTranslations({ locale, namespace: "Cars" }),
    readCars(),
    getDepositSettings(),
  ]);
  const money = (vnd: number) => formatMoney(vnd, "VND", locale);

  const known = rows.map((row) => {
    const specs = row.car_specs;
    const name = `${row.car_models.brands.name} ${row.car_models.name} ${row.year}`;
    const status =
      row.status === "available"
        ? t("available")
        : cars(`status.${row.status}`);
    const short = [
      t("price", { price: money(row.price) }),
      status,
      specs?.horsepower != null &&
        cars("facts.horsepower", { value: specs.horsepower }),
      specs?.accel_0_100 != null &&
        cars("facts.accel", { value: specs.accel_0_100 }),
    ];
    const basic = [
      cars(`filters.bodyTypes.${row.car_models.body_type}`),
      cars(`filters.fuels.${row.fuel_type}`),
      row.condition === "new"
        ? cars("facts.new")
        : cars("facts.mileage", { value: row.mileage_km }),
      specs?.top_speed_kmh != null &&
        t("topSpeed", { value: specs.top_speed_kmh }),
    ];
    const more = [
      // Said of a reserved car too: left out, the model fills it in itself.
      row.status === "available"
        ? t("depositOf", {
            amount: money(
              depositOf(row.price, deposit.rate, deposit.max).amount,
            ),
          })
        : t("noDeposit"),
      specs?.torque_nm != null && t("torque", { value: specs.torque_nm }),
      specs?.transmission,
    ];
    const line = (parts: unknown[]) =>
      `${name}: ${parts.filter(Boolean).join(", ")}.`;
    return {
      name,
      model: row.car_models.name,
      price: row.price,
      priceText: money(row.price),
      topSpeed: specs?.top_speed_kmh ?? null,
      accel: specs?.accel_0_100 ?? null,
      power: specs?.horsepower ?? null,
      /** Null while the car can be bought. */
      taken: row.status === "available" ? null : status,
      short: line(short),
      basic: line([...short, ...basic]),
      full: line([...short, ...basic, ...more]),
    };
  });

  const values = {
    percent: new Intl.NumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: 2,
    }).format(deposit.rate),
    max: money(deposit.max),
    minutes: deposit.holdMinutes,
  };
  const text = {
    deposit: [
      t("deposit"),
      terms("amount.body", values),
      terms("hold.body", values),
    ].join("\n"),
    cancel: [terms("cancel.body"), terms("showroom.body")].join("\n"),
    testDrive: t("testDrive", {
      from: `${FIRST_HOUR}:00`,
      to: `${LAST_HOUR + 1}:00`,
      days: DAYS_AHEAD,
      notice: NOTICE_HOURS,
    }),
    contact: [
      `${footer("address")}: ${footer("addressText")}.`,
      `${footer("phone")}: ${SHOWROOM.phoneShown}.`,
      `${footer("hours")}: ${footer("hoursText")}`,
    ].join("\n"),
  };

  const named = (talk: string) => [
    ...new Set([
      ...carsIn(talk, known),
      ...known.filter((car) => names(talk, car.model)),
    ]),
  ];

  return {
    /**
     * For the language model. All there is to say about the cars being talked
     * about, less about the others: a free quota is counted in words.
     */
    facts(question: string, answers: string[], talk: string): string {
      const meant = carsMeant(answers, known);
      // Cars asked about by name are compared as they are.
      const those = meant.length > 1 && named(question).length === 0;
      const line = (car: (typeof known)[number]) =>
        `- ${named(talk).includes(car) ? car.full : car.basic}`;
      return [
        `${t("cars")}\n${known.map(line).join("\n")}`,
        rows.length === MAX_CARS && t("moreCars"),
        rankings("RANKING OF ALL CARS", known),
        those &&
          rankings(
            'RANKING OF THE CARS LISTED EARLIER IN THIS CONVERSATION ("those", "trong số đó", "mấy xe đó")',
            meant,
          ),
        text.deposit,
        text.cancel,
        terms("refund.body"),
        terms("sandbox"),
        text.testDrive,
        text.contact,
      ]
        .filter(Boolean)
        .join("\n\n");
    },

    /** Adds what an answer leaves out: that a car it names is taken. */
    withStatus(answer: string): string {
      const lines = answer.split("\n");
      const missing = known.filter(
        (car) =>
          car.taken &&
          lines.some(
            (line) =>
              names(line, car.model) &&
              !line.toLowerCase().includes(car.taken!.toLowerCase()),
          ),
      );
      return [
        answer,
        ...missing.map((car) =>
          t("taken", { name: car.name, status: car.taken! }),
        ),
      ].join("\n");
    },

    /** A prepared answer to a common question; anything else goes to the staff. */
    prepared(question: string): { text: string; handoff: boolean } {
      const topic = topicOf(question);
      if (topic === "staff") return { text: t("staff"), handoff: true };
      const about = named(question)
        .slice(0, LISTED)
        .map((car) => car.full)
        .join("\n");
      if (topic === "deposit" || topic === "cancel" || topic === "testDrive")
        return {
          text: [about, text[topic]].filter(Boolean).join("\n\n"),
          handoff: false,
        };
      if (about) return { text: about, handoff: false };
      if (topic === "contact") return { text: text.contact, handoff: false };
      const ceiling = ceilingOf(question);
      const fitting = known.filter((car) => car.price <= (ceiling ?? Infinity));
      if ((topic === "cars" || ceiling) && fitting.length > 0)
        return {
          text: [
            t("cars"),
            ...fitting.slice(0, LISTED).map((car) => car.short),
            fitting.length > LISTED && t("moreCars"),
          ]
            .filter(Boolean)
            .join("\n"),
          handoff: false,
        };
      return { text: t("unknown"), handoff: true };
    },
  };
}
