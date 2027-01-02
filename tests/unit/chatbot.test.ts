import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { onlyKnownAmounts } from "@/lib/chatbot/guard";
import { carsIn, ceilingOf, names, topicOf } from "@/lib/chatbot/match";
import { askModel, modelProvider } from "@/lib/chatbot/model";
import { carsMeant, rankings } from "@/lib/chatbot/rank";

describe("topicOf", () => {
  it.each([
    ["Đặt cọc thế nào?", "deposit"],
    ["dat coc the nao", "deposit"],
    ["Hủy cọc có được hoàn tiền không?", "cancel"],
    ["How do I book a test drive?", "testDrive"],
    ["Showroom mở cửa mấy giờ?", "contact"],
    ["Cho mình gặp nhân viên", "staff"],
    ["Có những xe nào dưới 20 tỷ?", "cars"],
    ["Hôm nay trời đẹp", null],
    // Not "hoàn lại", "cọc": only whole words count.
    ["Xe này hoàn toàn mới à", null],
  ])("%s", (question, topic) => {
    expect(topicOf(question)).toBe(topic);
  });
});

describe("carsIn", () => {
  const cars = [
    { name: "Porsche 911 GT3 2023" },
    { name: "Porsche 911 Turbo S 2024" },
    { name: "Lamborghini Huracán EVO 2022" },
  ];
  const names = (question: string) =>
    carsIn(question, cars).map((car) => car.name);
  it("finds a car without its accents", () => {
    expect(names("huracan gia bao nhieu")).toEqual([
      "Lamborghini Huracán EVO 2022",
    ]);
  });
  it("prefers the closest name, and takes all of a brand", () => {
    expect(names("911 GT3 còn không?")).toEqual(["Porsche 911 GT3 2023"]);
    expect(names("Có Porsche không?")).toHaveLength(2);
  });
  it("finds none when none is named", () => {
    expect(names("Có xe GT nào không?")).toEqual([]);
  });
});

describe("ceilingOf", () => {
  it.each([
    ["Có xe nào dưới 20 tỷ?", 20e9],
    ["xe duoi 1,5 ty", 1.5e9],
    ["Anything under 900 million?", 900e6],
    ["Xe 20 tỷ có không?", null],
  ])("%s", (question, ceiling) => {
    expect(ceilingOf(question)).toBe(ceiling);
  });
});

describe("names", () => {
  it("sees through other hyphens and never takes part of a word", () => {
    expect(names("Nissan GT\u2011R 2008", "GT-R")).toBe(true);
    expect(names("Audi R80", "R8")).toBe(false);
  });
});

describe("rankings", () => {
  const car = (model: string, price: number, topSpeed: number | null) => ({
    name: `Brand ${model}`,
    model,
    price,
    priceText: `${price} ₫`,
    taken: model === "Nox" ? "Đã đặt cọc" : null,
    topSpeed,
    accel: null,
    power: null,
  });
  const cars = [car("Vesper", 22, 341), car("Urus", 13, 305), car("Nox", 9, 0)];
  it("means the last answer that listed several cars", () => {
    const answers = ["Brand Vesper, Brand Nox", "Urus: 13 ₫\nNox: 9 ₫", "Urus"];
    expect(carsMeant(answers, cars).map(({ model }) => model)).toEqual([
      "Urus",
      "Nox",
    ]);
    expect(carsMeant(["Urus"], cars)).toEqual([]);
  });
  it("puts the cars in order, leaves out what is not known, says who is taken", () => {
    const text = rankings("THOSE", [...cars, car("Lumen", 7, null)]);
    expect(text).toContain(
      "Fastest (top speed): Brand Vesper (341 km/h); Brand Urus (305 km/h); Brand Nox (0 km/h, Đã đặt cọc)\n",
    );
    expect(text).toContain("Cheapest: Brand Lumen (7 ₫); Brand Nox (9 ₫, Đã");
    expect(text).not.toContain("Most powerful");
  });
});

describe("onlyKnownAmounts", () => {
  const facts =
    "- Porsche 911: giá 18.500.000.000 ₫, 12.000 km. Cọc 5%, hoàn 100%. 0947 636 963";
  it.each([
    "Giá 18.500.000.000 ₫, cọc 5%.",
    "Giá 18,500,000,000 VND.",
    "Xe có 720 hp, đời 2023, đã đi 12.000 km.",
    "Gọi 0947 636 963.",
    "Tỷ lệ cọc là 5%.",
  ])("lets %s through", (answer) => {
    expect(onlyKnownAmounts(answer, facts)).toBe(true);
  });
  it.each([
    "Giá 17.000.000.000 ₫.",
    "Giá 18500000001.",
    "Khoảng 18,5 tỷ.",
    "About 18.5 billion.",
    "Chỉ 2 triệu thôi",
    "That is $700.",
    "Giảm 10% cho bạn.",
  ])("stops %s", (answer) => {
    expect(onlyKnownAmounts(answer, facts)).toBe(false);
  });
});

describe("askModel", () => {
  const fetched = vi.fn();
  const answers = (content: string, finish_reason = "stop") =>
    fetched.mockResolvedValue(
      Response.json({ choices: [{ finish_reason, message: { content } }] }),
    );
  const ask = () =>
    askModel("Còn xe không?", [{ from: "bot", text: "Chào" }], "giá 5 ₫", "vi");
  beforeEach(() => {
    vi.stubEnv("CHATBOT_API_KEY", "key");
    vi.stubGlobal("fetch", fetched.mockReset());
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends the data as rules and the customer's words apart from them", async () => {
    answers("**Dạ** còn.");
    expect(await ask()).toEqual({ text: "Dạ còn.", handoff: false });
    const { messages } = JSON.parse(fetched.mock.calls[0]![1].body);
    expect(messages.map((m: { role: string }) => m.role)).toEqual([
      "system",
      "assistant",
      "user",
    ]);
    expect(messages[0].content).toContain("giá 5 ₫");
    expect(messages[0].content).not.toContain("Còn xe không?");
  });
  it("hands over when the model says so", async () => {
    answers("Nhân viên sẽ giúp bạn. [STAFF]");
    expect(await ask()).toEqual({
      text: "Nhân viên sẽ giúp bạn.",
      handoff: true,
    });
  });
  it("gives nothing when the answer is cut short, made up, or does not come", async () => {
    answers("Dạ còn", "length");
    expect(await ask()).toBeNull();
    answers("Giá 9.000.000 ₫");
    expect(await ask()).toBeNull();
    fetched.mockResolvedValue(new Response("", { status: 429 }));
    expect(await ask()).toBeNull();
    // One try for each model.
    expect(fetched).toHaveBeenCalledTimes(4);
    fetched.mockRejectedValue(new Error("timeout"));
    expect(await ask()).toBeNull();
  });
  it("asks the next model when a quota is used up", async () => {
    answers("Dạ còn.");
    fetched.mockResolvedValueOnce(new Response("", { status: 429 }));
    expect(await ask()).toEqual({ text: "Dạ còn.", handoff: false });
    const models = fetched.mock.calls.map(
      ([, init]) => JSON.parse(init.body).model,
    );
    expect(new Set(models).size).toBe(2);
  });
  it("is off without a key", async () => {
    vi.stubEnv("CHATBOT_API_KEY", "");
    expect(modelProvider()).toBeNull();
    expect(await ask()).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
  });
});
