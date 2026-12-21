import { describe, expect, test, vi } from "vitest";
import { FallbackBoundary } from "@/components/lobby/fallback-boundary";

const FALLBACK = <span data-testid="grey-plate" />;
const CHILD = <span data-testid="photo" />;

function make(onError?: () => void) {
  return new FallbackBoundary({
    fallback: FALLBACK,
    children: CHILD,
    onError,
  });
}

describe("FallbackBoundary", () => {
  test("renders its children while nothing has thrown", () => {
    expect(make().render()).toBe(CHILD);
  });

  test("switches to the fallback once a child throws", () => {
    const boundary = make();
    boundary.state = {
      ...boundary.state,
      ...FallbackBoundary.getDerivedStateFromError(),
    };
    expect(boundary.render()).toBe(FALLBACK);
  });

  test("reports the caught error", () => {
    const onError = vi.fn();
    const error = new Error("Could not load /thumb.webp");
    make(onError).componentDidCatch(error, { componentStack: "" });
    expect(onError).toHaveBeenCalledWith(error, { componentStack: "" });
  });
});
