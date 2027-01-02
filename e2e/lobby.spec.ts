import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  blockThreeChunks,
  initialScriptUrls,
  lowPreloadUrls,
  THREE_MARKER,
} from "./helpers/chunks";
import { enterHall, openHall } from "./helpers/hall";
import { chooseCurrency, chooseLanguage } from "./helpers/settings";
import { adminClient, GUEST_A, signIn } from "./helpers/supabase";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Names of the published cars that have a slot: what the lobby should list.
 * Read from the database rather than hard-coded, because a local database may
 * carry renamed demo cars instead of the seed (Solvane Aria GT…).
 */
async function hallCarNames(): Promise<string[]> {
  const { data, error } = await adminClient()
    .from("cars")
    .select("car_models(name, brands(name)), showroom_slots!inner(car_id)")
    .eq("is_published", true);
  if (error) throw error;
  // adminClient is untyped; this is the shape the select above returns.
  const rows = (data ?? []) as unknown as {
    car_models: { name: string; brands: { name: string } | null } | null;
  }[];
  const names = rows.map(
    (row) => `${row.car_models?.brands?.name} ${row.car_models?.name}`,
  );
  expect(names.length).toBeGreaterThan(0);
  return names;
}

const grid = (page: Page) =>
  page.getByRole("region", { name: "Xe trong sảnh" }).getByRole("article");

/** Makes the page believe the device has no WebGL 2 (the 2D fallback path). */
async function disableWebgl2(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error -- narrowing the overloads is not worth it in a test stub.
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (type === "webgl2") return null;
      return original.call(this, type, ...rest);
    };
  });
}

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test("trang chủ render HTML trước", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toMatch(/<h1[^>]*>[^<]*Nghệ thuật cầm lái/);
  for (const name of await hallCarNames()) expect(html).toContain(name);
  // Nothing of three / R3F in the initial HTML: the 3D bundle loads later.
  expect(html).not.toContain("@react-three");

  // A production build minifies module names, so the check above alone would
  // pass even if three.js leaked into the initial JS. Look inside the scripts
  // the page loads up front for the renderer's name, which survives
  // minification (it is a runtime-visible identifier in three.js).
  // The 3D bundle may only be hinted at, as low-priority preloads.
  const hints = lowPreloadUrls(html);
  const scriptUrls = initialScriptUrls(html).filter((u) => !hints.includes(u));
  expect(scriptUrls.length).toBeGreaterThan(0);
  for (const src of scriptUrls) {
    const script = await request.get(src);
    expect(script.status(), src).toBe(200);
    expect(await script.text(), src).not.toContain("WebGLRenderer");
  }
});

test("gói 3D được tải sẵn, trừ khi khách bật tiết kiệm dữ liệu", async ({
  request,
}) => {
  const hintsThree = async (headers: Record<string, string>) => {
    const html = await (await request.get("/", { headers })).text();
    const scripts = await Promise.all(
      lowPreloadUrls(html).map(async (u) => (await request.get(u)).text()),
    );
    return scripts.some((s) => s.includes(THREE_MARKER));
  };
  expect(await hintsThree({})).toBe(true);
  expect(await hintsThree({ "save-data": "on" })).toBe(false);
});

test("trang tiếng Việt chỉ tải phông tiếng Việt, không quá 60 KB", async ({
  page,
}) => {
  const fonts = new Map<string, number>();
  page.on("requestfinished", async (r) => {
    if (r.resourceType() !== "font") return;
    fonts.set(r.url(), (await (await r.response())!.body()).length);
  });
  await page.goto("/cars");
  await expect(page.getByRole("article").first()).toContainText("₫");
  await page.evaluate(() => document.fonts.ready);
  // Text and headings, each with a Latin and a Vietnamese file.
  await expect.poll(() => fonts.size).toBe(4);
  expect([...fonts.keys()].filter((u) => /latin-ext|geist/i.test(u))).toEqual(
    [],
  );
  const total = [...fonts.values()].reduce((sum, bytes) => sum + bytes, 0);
  expect(total).toBeLessThanOrEqual(60 * 1024);
});

test("WebGL tắt → lưới 2D", async ({ page }) => {
  const names = await hallCarNames();
  await disableWebgl2(page);
  await page.goto("/");
  await expect(
    page.getByText("Thiết bị của bạn không hỗ trợ 3D."),
  ).toBeVisible();
  await expect(grid(page)).toHaveCount(names.length);
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  await expectNoViolations(page);
  // There is no 3D showroom to walk into.
  await expect(page.getByRole("button", { name: "Vào showroom" })).toBeHidden();
});

test("chuyển 3D/2D", async ({ page }) => {
  const names = await hallCarNames();
  await page.goto("/");
  // Headless Chromium must expose WebGL 2 (SwiftShader), or this test is moot.
  expect(
    await page.evaluate(
      () => document.createElement("canvas").getContext("webgl2") !== null,
    ),
  ).toBe(true);

  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  // Screen readers use the DOM grid; the canvas is hidden from them.
  await expect(page.getByTestId("lobby-canvas")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  await expectNoViolations(page);

  await enterHall(page);
  await page.getByRole("button", { name: "Chế độ 2D" }).click();
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Chế độ 3D" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "Chế độ 3D" })).toBeVisible();
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  await expect(grid(page)).toHaveCount(names.length);
  await expectNoViolations(page);

  await page.getByRole("button", { name: "Chế độ 3D" }).click();
  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: "Chế độ 2D" })).toBeVisible();
});

test("sảnh sẵn sàng", async ({ page }) => {
  const names = await hallCarNames();
  await openHall(page);
  // One hidden marker per car; the local seed has no GLB, so none loads.
  const cars = page.locator('[data-testid^="lobby-car-"]');
  await expect(cars).toHaveCount(names.length);
  for (const car of await cars.all())
    await expect(car).toHaveAttribute("data-load", "idle");
  await expect(page.getByText("Đang chuẩn bị sảnh…")).toBeHidden();
});

const hall = (page: Page) =>
  page.getByRole("group", { name: "Sảnh trưng bày 3D" });

/** Slugs of the hall's cars, ordered as ← → walk them: floor by floor, left to right. */
async function walkSlugs(page: Page): Promise<string[]> {
  const markers = page.locator('[data-testid^="lobby-car-"]');
  await expect(markers.first()).toBeAttached();
  const rows = await markers.evaluateAll((els) =>
    els.map((el) => ({
      slug: (el.getAttribute("data-testid") ?? "").replace("lobby-car-", ""),
      floor: el.getAttribute("data-floor") ?? "",
      x: Number(el.getAttribute("data-slot-x")),
    })),
  );
  return rows
    .sort((a, b) => a.floor.localeCompare(b.floor) || a.x - b.x)
    .map((r) => r.slug);
}

async function focusedSlug(page: Page): Promise<string> {
  const slug = await hall(page).getAttribute("data-focused-slug");
  if (!slug) throw new Error("hall has no data-focused-slug");
  return slug;
}

/** Records every value data-camera-moving takes on the hall from now on. */
async function watchCameraMoving(page: Page) {
  await page.evaluate(() => {
    const el = document.querySelector('[role="group"][data-camera-moving]');
    if (!el) throw new Error("hall wrapper not found");
    const seen: string[] = [el.getAttribute("data-camera-moving") ?? ""];
    (window as unknown as { __moving: string[] }).__moving = seen;
    new MutationObserver(() =>
      seen.push(el.getAttribute("data-camera-moving") ?? ""),
    ).observe(el, {
      attributes: true,
      attributeFilter: ["data-camera-moving"],
    });
  });
}

const cameraMovingSeen = (page: Page) =>
  page.evaluate(() => (window as unknown as { __moving: string[] }).__moving);

test("điều hướng xe bằng phím và nút", async ({ page }) => {
  await openHall(page);
  const order = await walkSlugs(page);
  expect(order.length).toBeGreaterThan(1);
  const first = order[0]!;
  const last = order[order.length - 1]!;
  const next = (slug: string) =>
    order[(order.indexOf(slug) + 1) % order.length]!;

  await hall(page).focus();
  await expect(hall(page)).toBeFocused();
  await expect(hall(page)).toHaveAttribute("aria-describedby", /.+/);

  // → moves to the next car, and the camera flies there.
  await watchCameraMoving(page);
  const start = await focusedSlug(page);
  await page.keyboard.press("ArrowRight");
  await expect(hall(page)).toHaveAttribute("data-focused-slug", next(start));
  await expect(hall(page)).toHaveAttribute("data-camera-moving", "false");
  expect(await cameraMovingSeen(page)).toContain("true");

  // ← walks back to the first car, then wraps round to the last.
  for (let i = 0; i < order.length; i++) {
    if ((await focusedSlug(page)) === first) break;
    await page.keyboard.press("ArrowLeft");
  }
  await expect(hall(page)).toHaveAttribute("data-focused-slug", first);
  await page.keyboard.press("ArrowLeft");
  await expect(hall(page)).toHaveAttribute("data-focused-slug", last);
  // → from the last wraps to the first.
  await page.keyboard.press("ArrowRight");
  await expect(hall(page)).toHaveAttribute("data-focused-slug", first);

  // The on-screen button does the same as →.
  await page.getByRole("button", { name: "Xe sau" }).click();
  await expect(hall(page)).toHaveAttribute("data-focused-slug", next(first));
  await page.getByRole("button", { name: "Xe trước" }).click();
  await expect(hall(page)).toHaveAttribute("data-focused-slug", first);

  await expect(page.getByRole("link", { name: "Tìm xe" })).toHaveAttribute(
    "href",
    "/cars",
  );
  await expectNoViolations(page);
});

test("giảm chuyển động: camera nhảy thẳng", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHall(page);
  const order = await walkSlugs(page);
  const start = await focusedSlug(page);
  const next = order[(order.indexOf(start) + 1) % order.length];

  await hall(page).focus();
  await watchCameraMoving(page);
  await page.keyboard.press("ArrowRight");
  await expect(hall(page)).toHaveAttribute("data-focused-slug", next!);
  // Give a would-be flight (~1 s) time to show up.
  await page.waitForTimeout(1_500);
  expect(await cameraMovingSeen(page)).not.toContain("true");
  await expect(hall(page)).toHaveAttribute("data-camera-moving", "false");
});

/** The car on a place of the hall, such as T1, the turntable. */
async function slugAt(page: Page, spot: string): Promise<string> {
  const id = await page
    .locator(`[data-spot="${spot}"]`)
    .getAttribute("data-testid");
  return id!.replace("lobby-car-", "");
}

const HOME_VIEW = "Về góc ban đầu";
const floorButton = (page: Page, floor: 1 | 2) =>
  page.getByRole("button", { name: `Tầng ${floor}` });

test("chuyển tầng, xoay góc nhìn và về góc ban đầu", async ({ page }) => {
  // Without the flights: how the floors connect is a unit test.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHall(page);
  const canvas = page.getByTestId("lobby-canvas");
  const canvasId = await canvas.getAttribute("data-canvas-id");
  const floors = async (one: boolean, two: boolean) => {
    await expect(floorButton(page, 1)).toHaveAttribute(
      "aria-pressed",
      `${one}`,
    );
    await expect(floorButton(page, 2)).toHaveAttribute(
      "aria-pressed",
      `${two}`,
    );
  };
  await floors(true, false);
  for (const button of [floorButton(page, 1), floorButton(page, 2)])
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await floorButton(page, 2).click();
  await floors(false, true);
  await page.getByRole("button", { name: HOME_VIEW }).click();
  await floors(true, false);

  // The floor follows the car: L4 is upstairs. Esc goes back down.
  await listButton(page, await slugAt(page, "L4")).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await floors(false, true);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await hall(page).focus();
  await page.keyboard.press("Escape");
  await floors(true, false);

  // Dragging turns the view: the turntable's car leaves the centre, and a
  // drag that ends on a car does not open it.
  const box = (await canvas.boundingBox())!;
  const centre = [box.x + box.width / 2, box.y + box.height / 2] as const;
  const label = page.getByTestId("lobby-label");
  await page.mouse.move(...centre, { steps: 4 });
  await expect(label).toBeVisible();
  await page.mouse.down();
  await page.mouse.move(centre[0] - 500, centre[1], { steps: 6 });
  await page.mouse.up();
  await expect(panel(page)).toHaveCount(0);
  await page.mouse.move(...centre, { steps: 4 });
  await expect(label).toHaveCount(0);
  await page.getByRole("button", { name: HOME_VIEW }).click();
  await page.mouse.move(centre[0] + 2, centre[1], { steps: 4 });
  await expect(label).toBeVisible();
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);
});

/** The list button of a car, by slug. */
const listButton = (page: Page, slug: string) =>
  page.getByRole("button").and(page.getByTestId(`lobby-car-${slug}`));

/** Splits a list button's name "Brand Model Year, price[, status]". */
function parseCarName(name: string) {
  const [title = "", price = ""] = name.split(", ");
  const match = /^(.*) (\d{4})$/.exec(title);
  if (!match) throw new Error(`unexpected car name: ${name}`);
  return { brandModel: match[1]!, year: match[2]!, price };
}

// The hall on a slow machine is hard to see from outside: say how it was.
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  const state = await page
    .evaluate(() => ({
      root: {
        ...document.querySelector<HTMLElement>("[data-quality]")?.dataset,
      },
      hall: {
        ...document.querySelector<HTMLElement>("[data-camera-moving]")?.dataset,
      },
      cursor: document.body.style.cursor,
      label: document.querySelector<HTMLElement>("[data-label]")?.outerHTML,
    }))
    .catch(String);
  console.log("hall state:", JSON.stringify(state));
});

test("nhãn xe khi focus, đổi tiền tệ và rê chuột", async ({ page }) => {
  await openHall(page);
  const order = await walkSlugs(page);
  const first = order[0]!;
  const canvas = page.getByTestId("lobby-canvas");
  const canvasId = await canvas.getAttribute("data-canvas-id");
  expect(canvasId).toBeTruthy();

  // From the hall, Tab passes the bar's buttons and then enters the list.
  await tabToCar(page, first);
  const button = listButton(page, first);
  await expect(button).toBeFocused();
  // The keyboard list shows itself while it holds focus (skip-link style).
  await expect(button).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Danh sách xe trong sảnh" }),
  ).toBeVisible();

  const name = await button.evaluate((el) => el.textContent ?? "");
  const { brandModel, year, price } = parseCarName(name);
  // formatMoney puts a no-break space before the symbol.
  expect(price).toMatch(/^[\d.]+\s₫$/);
  const label = page.getByTestId("lobby-label");
  await expect(label).toBeVisible();
  await expect(label).toContainText(brandModel);
  await expect(label).toContainText(year);
  await expect(label).toContainText(price);
  await expect(label).not.toContainText("tham khảo");
  // Focusing a car from the list must not fly the camera.
  await expect(hall(page)).toHaveAttribute("data-camera-moving", "false");
  // The open list and the label keep the page accessible.
  await expectNoViolations(page);

  // Switch the display currency; the hall keeps its canvas.
  await chooseCurrency(page, "USD");
  await button.focus();
  await expect(label).toContainText(/≈ .*US\$.*\(tham khảo\)/);
  await expect(label).toContainText(price);
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);

  // Blur hides the label again.
  await hall(page).focus();
  await expect(label).toHaveCount(0);

  // Back to where everyone comes in, then point at the canvas centre: the car
  // on the turntable stands right there.
  await page.keyboard.press("Escape");
  await expect(hall(page)).toHaveAttribute("data-camera-moving", "false");
  const middle = await slugAt(page, "T1");
  const middleName = parseCarName(
    await listButton(page, middle).evaluate((el) => el.textContent ?? ""),
  );

  const box = await canvas.boundingBox();
  if (!box) throw new Error("canvas has no box");
  const centre = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.move(...centre, { steps: 4 });
  await expect(label).toBeVisible();
  await expect(label).toContainText(middleName.brandModel);
  // The hand, over the car itself as over its dot.
  const cursor = () =>
    page.evaluate(
      ([x, y]) => getComputedStyle(document.elementFromPoint(x, y)!).cursor,
      centre,
    );
  await expect.poll(cursor).toBe("pointer");

  // From the car up to its dot: the label stays (it lingers 350 ms when the
  // mouse leaves a car, so look after that).
  const dot = await page.locator(`[data-car="${middle}"]`).boundingBox();
  if (!dot) throw new Error("the car has no dot");
  await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2, {
    steps: 4,
  });
  await page.waitForTimeout(600);
  await expect(label).toContainText(middleName.brandModel);

  // Leaving the cars clears the hover.
  await page.mouse.move(box.x + 4, box.y + box.height - 4);
  await expect(label).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.body.style.cursor))
    .not.toBe("pointer");
});

test("nhãn xe vẫn hiện khi sảnh đang dựng lại bản nhẹ hơn", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __decline?: () => void; __busy?: boolean };
    // The flag's steps (see CanvasGuard), taken by hand.
    const every = window.setInterval.bind(window);
    window.setInterval = ((run: () => void, ms?: number) => {
      if (ms !== 800) return every(run, ms);
      w.__decline = run;
      return 0;
    }) as typeof window.setInterval;
    // A graphics card that does not get to the end of its work.
    const ask = WebGL2RenderingContext.prototype.getSyncParameter;
    WebGL2RenderingContext.prototype.getSyncParameter = function (sync, name) {
      return w.__busy ? this.UNSIGNALED : ask.call(this, sync, name);
    };
  });
  await openHall(page, "/?adapt=force-decline");
  await expect(hall(page)).toHaveAttribute("data-camera-moving", "false");
  await page.evaluate(() => {
    const w = window as unknown as { __decline: () => void; __busy: boolean };
    w.__busy = true;
    w.__decline();
  });
  await expect(page.locator('[data-quality="low"]')).toHaveCount(1);
  const box = (await page.getByTestId("lobby-canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 4,
  });
  await expect(page.getByTestId("lobby-label")).toBeVisible();
});

// Kịch bản 1: picking a car opens its panel and moves the URL to its page.
const SOLVANE = "solvane-aria-gt-2025";
const SOLVANE_NAME = "Solvane Aria GT 2025";

const panel = (page: Page, name?: string) =>
  name ? page.getByRole("dialog", { name }) : page.getByRole("dialog");

/** Tabs from the hall until the list button of `slug` has focus. */
async function tabToCar(page: Page, slug: string, hallName?: string) {
  const target = listButton(page, slug);
  await (
    hallName ? page.getByRole("group", { name: hallName }) : hall(page)
  ).focus();
  for (let i = 0; i < 50; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error(`Tab never reached the list button of ${slug}`);
}

/** "Brand Model Year" of a car, read from its list button. */
async function carHeading(page: Page, slug: string): Promise<string> {
  const name = await listButton(page, slug).evaluate(
    (el) => el.textContent ?? "",
  );
  const { brandModel, year } = parseCarName(name);
  return `${brandModel} ${year}`;
}

test("chọn xe: bảng thông tin, URL và lịch sử", async ({ page }) => {
  await openHall(page);
  const order = await walkSlugs(page);
  const next = order[(order.indexOf(SOLVANE) + 1) % order.length]!;
  const nextName = await carHeading(page, next);
  const canvas = page.getByTestId("lobby-canvas");
  const canvasId = await canvas.getAttribute("data-canvas-id");

  await tabToCar(page, SOLVANE);
  const before = await page.evaluate(() => history.length);
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);
  const open = panel(page, SOLVANE_NAME);
  await expect(open).toBeVisible();
  await expect(open).toContainText(/16\.500\.000\.000\s₫/);
  await expect(open).toContainText("680 hp");
  await expect(open).toContainText("2,9 giây");
  await expect(open).toContainText("325 km/h");
  await expect(
    open.getByRole("link", { name: "Xem chi tiết" }),
  ).toHaveAttribute("href", `/cars/${SOLVANE}`);
  await expect(open.getByRole("heading", { name: SOLVANE_NAME })).toBeFocused();
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  await expectNoViolations(page);

  // → moves the open panel to the next car and replaces the history entry.
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(new RegExp(`/cars/${next}$`));
  await expect(panel(page, nextName)).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(before + 1);

  // Back closes the panel and gives focus to the car that was open.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(panel(page)).toHaveCount(0);
  await expect(listButton(page, next)).toBeFocused();

  // Forward opens it again.
  await page.goForward();
  await expect(page).toHaveURL(new RegExp(`/cars/${next}$`));
  await expect(panel(page, nextName)).toBeVisible();

  // "‹ Về sảnh" goes back to the hall the same way.
  await panel(page, nextName).getByRole("button", { name: "Về sảnh" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(panel(page)).toHaveCount(0);
  await expect(listButton(page, next)).toBeFocused();

  // The header's logo links to the hall: it closes the panel as well.
  const logo = page
    .getByRole("banner")
    .getByRole("link", { name: "Hiếu Phan" });
  await tabToCar(page, SOLVANE);
  await page.keyboard.press("Enter");
  await expect(panel(page, SOLVANE_NAME)).toBeVisible();
  // A Ctrl/Cmd click opens a new tab and leaves this one as it is.
  const newTab = page.context().waitForEvent("page");
  await logo.click({ modifiers: ["ControlOrMeta"] });
  await (await newTab).close();
  await expect(panel(page, SOLVANE_NAME)).toBeVisible();
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);
  await logo.click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page).toHaveURL(/:\d+\/$/);

  // The hall never remounted its canvas.
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);

  // A reload on the car's URL is its real detail page.
  await tabToCar(page, SOLVANE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 2, name: "Thông số" }),
  ).toBeVisible();
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
});

test("Esc đóng bảng, đổi ngôn ngữ khi bảng đóng và khi bảng mở", async ({
  page,
}) => {
  await openHall(page);
  await tabToCar(page, SOLVANE);
  await page.keyboard.press("Enter");
  await expect(panel(page, SOLVANE_NAME)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/$/);
  await expect(panel(page)).toHaveCount(0);
  await expect(listButton(page, SOLVANE)).toBeFocused();

  // Panel closed: the hall itself in English.
  await chooseLanguage(page, "English");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator('[data-lobby-ready="true"]')).toHaveCount(1, {
    timeout: 15_000,
  });
  // The old hall answers "ready" until the English one replaces it, which on a
  // busy CI machine takes longer than the usual wait.
  await expect(page.getByRole("button", { name: "Previous car" })).toBeVisible({
    timeout: 30_000,
  });
  await tabToCar(page, SOLVANE, "3D showroom hall");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/cars\/solvane-aria-gt-2025$/);
  const open = panel(page, SOLVANE_NAME);
  await expect(
    open.getByRole("link", { name: "View details" }),
  ).toHaveAttribute("href", `/en/cars/${SOLVANE}`);
  await expect(
    open.getByRole("button", { name: "Back to the hall" }),
  ).toBeVisible();

  // The logo closes the panel under /en too.
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Hiếu Phan" })
    .click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page).toHaveURL(/:\d+\/en$/);
  await tabToCar(page, SOLVANE, "3D showroom hall");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/cars\/solvane-aria-gt-2025$/);

  // Panel open: the URL is the car's page, so the switch lands on its detail page.
  await chooseLanguage(page, "Tiếng Việt");
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);
  await expect(page).not.toHaveURL(/\/en\//);
  await expect(
    page.getByRole("heading", { level: 2, name: "Thông số" }),
  ).toBeVisible();
});

test("đổi tiền tệ khi bảng đang mở giữ nguyên sảnh", async ({ page }) => {
  await openHall(page);
  const canvas = page.getByTestId("lobby-canvas");
  const canvasId = await canvas.getAttribute("data-canvas-id");
  await tabToCar(page, SOLVANE);
  await page.keyboard.press("Enter");
  const open = panel(page, SOLVANE_NAME);
  await expect(open).toBeVisible();
  await expect(open).not.toContainText("tham khảo");

  await chooseCurrency(page, "USD");
  await expect(open).toContainText(/≈ .*US\$.*\(tham khảo\)/);
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);
  await expect(open).toBeVisible();
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);
  // The grid under the hero follows too.
  await expect(
    page
      .getByRole("region", { name: "Xe trong sảnh" })
      .getByText(/≈ .*US\$/)
      .first(),
  ).toBeVisible();

  // Back still closes the panel on the hall.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(panel(page)).toHaveCount(0);
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);
});

test("khách bấm Yêu thích trong bảng → đăng nhập", async ({ page }) => {
  await openHall(page);
  await tabToCar(page, SOLVANE);
  await page.keyboard.press("Enter");
  const open = panel(page, SOLVANE_NAME);
  await expect(open).toBeVisible();
  await open
    .getByRole("button", { name: `Thêm ${SOLVANE_NAME} vào yêu thích` })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/login\\?next=%2Fcars%2F${SOLVANE}$`),
  );
});

/** Removes every favourite of GUEST_A (a failed run may leave one behind). */
async function clearGuestFavourites() {
  const admin = adminClient();
  const { data: user, error: userError } = await admin
    .from("profiles")
    .select("id")
    .eq("email", GUEST_A)
    .single();
  expect(userError).toBeNull();
  const { error } = await admin
    .from("favorites")
    .delete()
    .eq("user_id", user!.id);
  expect(error).toBeNull();
}

test("đã đăng nhập: Yêu thích trong bảng giữ nguyên canvas", async ({
  page,
}) => {
  await clearGuestFavourites();
  await signIn(page, GUEST_A);
  await openHall(page);
  const canvas = page.getByTestId("lobby-canvas");
  const canvasId = await canvas.getAttribute("data-canvas-id");
  await tabToCar(page, SOLVANE);
  await page.keyboard.press("Enter");
  const open = panel(page, SOLVANE_NAME);
  await expect(open).toBeVisible();

  const add = open.getByRole("button", {
    name: `Thêm ${SOLVANE_NAME} vào yêu thích`,
  });
  await expect(add).toHaveAttribute("aria-pressed", "false");
  await add.click();
  const remove = open.getByRole("button", {
    name: `Bỏ ${SOLVANE_NAME} khỏi yêu thích`,
  });
  await expect(remove).toHaveAttribute("aria-pressed", "true");
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);

  // Clean up: take the favourite off again.
  await remove.click();
  await expect(add).toHaveAttribute("aria-pressed", "false");
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);

  // A heart in the 2D grid under the hero, with the panel still open, keeps
  // the hall too, and the panel's heart follows it.
  await page
    .getByRole("region", { name: "Xe trong sảnh" })
    .getByRole("button", { name: "Thêm Solvane Aria GT vào yêu thích" })
    .click();
  await expect(remove).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);
  await expect(open).toBeVisible();
  expect(await canvas.getAttribute("data-canvas-id")).toBe(canvasId);
  await clearGuestFavourites();
});

// Kịch bản 2: the hall falls back to 2D at runtime and can try 3D again.

/** Loses the WebGL context of the hall's canvas, as a GPU reset would. */
async function loseContext(page: Page) {
  await page.evaluate(() => {
    // data-testid sits on the Canvas's wrapper; the WebGL canvas is inside it.
    const canvas = document.querySelector<HTMLCanvasElement>(
      '[data-testid="lobby-canvas"] canvas',
    );
    const ext = canvas
      ?.getContext("webgl2")
      ?.getExtension("WEBGL_lose_context");
    if (!ext) throw new Error("no WEBGL_lose_context on the hall's canvas");
    ext.loseContext();
  });
}

test("mất ngữ cảnh WebGL → 2D có thông báo, thử lại 3D", async ({ page }) => {
  const names = await hallCarNames();
  await openHall(page);
  const canvas = page.getByTestId("lobby-canvas");
  const canvasId = await canvas.getAttribute("data-canvas-id");

  await loseContext(page);
  const notice = page.getByRole("status").filter({
    hasText: "Sảnh 3D gặp sự cố nên đã chuyển sang 2D.",
  });
  await expect(notice).toBeVisible();
  await expect(canvas).toHaveCount(0);
  await expect(grid(page)).toHaveCount(names.length);
  await expectNoViolations(page);

  await notice.getByRole("button", { name: "Thử lại 3D" }).click();
  await expect(canvas).toBeVisible();
  expect(await canvas.getAttribute("data-canvas-id")).not.toBe(canvasId);
  await expect(notice).toHaveCount(0);
  await expect(page.locator('[data-lobby-ready="true"]')).toHaveCount(1, {
    timeout: 15_000,
  });

  // The new Canvas has created its renderer (a second first-frame mark) and
  // React has had a couple of frames to attach its listeners.
  await page.waitForFunction(
    () => performance.getEntriesByName("lobby-first-frame").length >= 2,
  );
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  // A fallback is not the visitor's choice: a reload starts in 3D again.
  await loseContext(page);
  await expect(notice).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
});

test("gói 3D không tải được → 2D có thông báo, thử lại 3D", async ({
  page,
}) => {
  const names = await hallCarNames();
  const chunks = await blockThreeChunks(page);
  await page.goto("/");

  const notice = page.getByRole("status").filter({
    hasText: "Sảnh 3D gặp sự cố nên đã chuyển sang 2D.",
  });
  await expect(notice).toBeVisible({ timeout: 15_000 });
  expect(chunks.blocked.length).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(grid(page)).toHaveCount(names.length);
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);

  // Still unreachable: a retry asks the network again and comes back to 2D.
  const refused = chunks.blocked.length;
  await notice.getByRole("button", { name: "Thử lại 3D" }).click();
  await expect
    .poll(() => chunks.blocked.length, { timeout: 15_000 })
    .toBeGreaterThan(refused);
  await expect(notice).toBeVisible({ timeout: 15_000 });

  // Reachable again: the next retry gets the hall.
  await chunks.unblock();
  await notice.getByRole("button", { name: "Thử lại 3D" }).click();
  await expect(page.locator('[data-lobby-ready="true"]')).toHaveCount(1, {
    timeout: 15_000,
  });
  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test("mất ngữ cảnh khi bảng xe đang mở: URL và bảng vẫn khớp", async ({
  page,
}) => {
  await openHall(page);
  await tabToCar(page, SOLVANE);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);
  await expect(panel(page, SOLVANE_NAME)).toBeVisible();

  await loseContext(page);
  await expect(
    page.getByText("Sảnh 3D gặp sự cố nên đã chuyển sang 2D."),
  ).toBeVisible();
  // The panel is not tied to the canvas: it stays with its URL.
  await expect(panel(page, SOLVANE_NAME)).toBeVisible();
  await expect(page).toHaveURL(/\/cars\/solvane-aria-gt-2025$/);

  // "Về sảnh" closes it the usual way and the URL goes back to the hall.
  await panel(page, SOLVANE_NAME)
    .getByRole("button", { name: "Về sảnh" })
    .click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test("đóng sảnh 3D chủ động không bị coi là mất ngữ cảnh", async ({ page }) => {
  await openHall(page);
  await page.getByRole("button", { name: "Chế độ 2D" }).click();
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  // The renderer gives its context back about half a second later (see
  // release-later.ts).
  await page.waitForTimeout(1_500);
  await expect(page.getByText("Sảnh 3D gặp sự cố")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Chế độ 3D" })).toBeVisible();
});

test("?debug=fps hiện bộ đếm FPS và sảnh vẫn ở 3D", async ({ page }) => {
  await page.goto("/?debug=fps");
  await expect(page.getByTestId("fps-meter")).toHaveText(/^\d+ FPS$/, {
    timeout: 15_000,
  });
  // The meter is a measuring tool: even a slow machine (software WebGL here
  // runs well under 30 FPS) never loses quality or falls back to 2D.
  await page.waitForTimeout(9_000);
  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  await expect(page.locator('[data-quality="high"]')).toHaveCount(1);
  await expect(page.getByTestId("fps-meter")).toHaveText(/^\d+ FPS$/);
  await expect(page.getByText("Máy chạy sảnh 3D chưa mượt")).toHaveCount(0);
});

const FPS_NOTICE = "Máy chạy sảnh 3D chưa mượt nên đã chuyển sang 2D.";

/**
 * Records, from the page's first moment, each data-quality the hall takes and
 * "notice" when the 2D notice appears, in order. Low quality lasts a second or
 * two, and software WebGL blocks the page for most of it, so polling from the
 * test can miss it; a MutationObserver runs with the change itself.
 */
async function recordQualitySteps(page: Page) {
  await page.addInitScript((notice) => {
    const steps: string[] = [];
    (window as unknown as { __quality: string[] }).__quality = steps;
    const add = (step: string | null | undefined) => {
      if (step && steps.at(-1) !== step) steps.push(step);
    };
    new MutationObserver(() => {
      add(
        document.querySelector("[data-quality]")?.getAttribute("data-quality"),
      );
      const shown = [...document.querySelectorAll('[role="status"]')].some(
        (el) => el.textContent?.includes(notice),
      );
      if (shown) add("notice");
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-quality"],
    });
  }, FPS_NOTICE);
}

const qualitySteps = (page: Page) =>
  page.evaluate(() => (window as unknown as { __quality: string[] }).__quality);

test("FPS thấp kéo dài → 2D có thông báo, thử lại 3D ở chất lượng thấp", async ({
  page,
}) => {
  const names = await hallCarNames();
  await recordQualitySteps(page);
  // ?adapt=force-decline plays a steady decline instead of measuring one.
  await page.goto("/?adapt=force-decline");
  const notice = page.getByRole("status").filter({ hasText: FPS_NOTICE });
  await expect(notice).toBeVisible({ timeout: 15_000 });
  // The first step dropped the quality, the second left 3D.
  expect(await qualitySteps(page)).toEqual(["high", "low", "notice"]);
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  await expect(grid(page)).toHaveCount(names.length);
  await expectNoViolations(page);

  // The retry's new Canvas reads the flag again: drop it, or it would decline
  // straight back to 2D.
  await page.evaluate(() => history.replaceState(history.state, "", "/"));
  await notice.getByRole("button", { name: "Thử lại 3D" }).click();
  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  await expect(hall(page)).toBeFocused();
  await expect(notice).toHaveCount(0);

  // Not remembered: the next visit starts in 3D at its own quality.
  await page.goto("/");
  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  await expect(page.locator('[data-quality="high"]')).toHaveCount(1);
});
