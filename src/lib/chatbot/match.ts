/** "Đặt cọc Huracán?" becomes "dat coc huracan": many write without accents. */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** The first one that fits is taken: cancelling a deposit is not about paying one. */
const TOPICS = [
  ["staff", /\b(nhan vien|tu van vien|nguoi that|staff|human|real person)\b/],
  [
    "cancel",
    /\b(hoan (tien|coc|lai)|huy|doi y|mat coc|refund(s|ed|able)?|cancel(s|led|ling)?|change my mind)\b/,
  ],
  ["deposit", /\b(coc|deposits?|reserve|giu xe)\b/],
  ["testDrive", /\b(lai thu|chay thu|test drives?|try the car)\b/],
  [
    "contact",
    /\b(dia chi|o dau|duong nao|mo cua|dong cua|may gio|dien thoai|hotline|address|where|opening|hours|phone)\b/,
  ],
  [
    "cars",
    /\b(xe nao|nhung xe|cac xe|xe gi|danh sach|con xe|bao nhieu|gia|re nhat|dat nhat|cars?|prices?|cheapest|available|in stock)\b/,
  ],
] as const;

export type Topic = (typeof TOPICS)[number][0];

export function topicOf(question: string): Topic | null {
  const text = plain(question);
  return TOPICS.find(([, words]) => words.test(text))?.[0] ?? null;
}

/** The cars a question names best: "911 GT3" before every other 911. */
export function carsIn<T extends { name: string }>(
  question: string,
  cars: readonly T[],
): T[] {
  const asked = new Set(plain(question).split(" "));
  const scored = cars.map((car) => ({
    car,
    // Two letters ("GT", "RS") say too little on their own.
    score: new Set(
      plain(car.name)
        .split(" ")
        .filter((word) => word.length > 2 && asked.has(word)),
    ).size,
  }));
  const best = Math.max(0, ...scored.map(({ score }) => score));
  return best === 0
    ? []
    : scored.filter(({ score }) => score === best).map(({ car }) => car);
}

/** Whether a text names this model, however its hyphens are written. */
export const names = (text: string, model: string) =>
  ` ${plain(text)} `.includes(` ${plain(model)} `);

const AT_MOST =
  /(?:duoi|toi da|khong qua|under|below|less than|up to)\s+(\d+(?:[.,]\d+)?)\s*(ty|ti|trieu|billion|million)\b/;

/** "dưới 1,5 tỷ" is 1500000000; null when a question sets no ceiling. */
export function ceilingOf(question: string): number | null {
  const text = question
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d");
  const [, amount, unit] = AT_MOST.exec(text) ?? [];
  if (!amount || !unit) return null;
  const size = unit === "trieu" || unit === "million" ? 1e6 : 1e9;
  return Number(amount.replace(",", ".")) * size;
}
