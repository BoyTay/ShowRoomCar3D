import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { LobbyShell } from "@/components/lobby/lobby-shell";
import { LobbyIsland } from "@/components/lobby/lobby-island";
import vi from "../../messages/vi.json";

function render(node: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="UTC">
      {node}
    </NextIntlClientProvider>,
  );
}

const ISLAND = <div data-testid="island-marker" />;
const GRID = <div data-testid="grid-marker" />;

describe("LobbyShell", () => {
  test("empty lobby: message and a link to /cars, no island, no grid", () => {
    const html = render(<LobbyShell empty island={ISLAND} grid={GRID} />);
    expect(html).toContain("Showroom siêu xe 3D");
    expect(html).toContain("Sảnh chưa có xe.");
    expect(html).toMatch(/<a[^>]*href="\/cars"/);
    expect(html).not.toContain("island-marker");
    expect(html).not.toContain("grid-marker");
  });

  test("lobby with cars: island in the hero, grid below, no empty message", () => {
    const html = render(
      <LobbyShell empty={false} island={ISLAND} grid={GRID} />,
    );
    expect(html).toContain("island-marker");
    expect(html).toContain("grid-marker");
    expect(html).not.toContain("Sảnh chưa có xe.");
    expect(html).toContain("Xe trong sảnh");
    expect(html).toMatch(/<a[^>]*href="\/cars"[^>]*>Xem tất cả xe</);
  });
});

describe("LobbyIsland", () => {
  test("no cars: renders nothing", () => {
    const html = render(
      <LobbyIsland cars={[]} currency="VND" rates={{}} favoriteIds={[]} />,
    );
    expect(html).toBe("");
  });
});
