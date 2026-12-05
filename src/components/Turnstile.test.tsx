/**
 * Turnstile widget sizing (issue #93): the widget is "flexible" (min 300px)
 * when the container is wide enough and "compact" otherwise, and it is
 * re-rendered when a resize (e.g. a phone rotation) crosses that threshold.
 */
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { Turnstile } from "./Turnstile";

let width = 400;
let resize: (() => void) | null = null;

const turnstile = {
  render: vi.fn((_el: HTMLElement, _opts: { sitekey: string; size?: string }) => `w${turnstile.render.mock.calls.length}`),
  reset: vi.fn(),
  remove: vi.fn(),
};

beforeEach(() => {
  width = 400;
  resize = null;
  turnstile.render.mockClear();
  turnstile.remove.mockClear();
  window.turnstile = turnstile;
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: () => void) {
        resize = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  delete window.turnstile;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("<Turnstile /> sizing", () => {
  it("uses the flexible widget when there is room and compact when there isn't", async () => {
    render(<Turnstile siteKey="k" />);
    await waitFor(() => expect(turnstile.render).toHaveBeenCalledTimes(1));
    expect(turnstile.render.mock.calls[0][1]).toMatchObject({ size: "flexible" });

    width = 220;
    resize?.();
    expect(turnstile.remove).toHaveBeenCalledWith("w1");
    expect(turnstile.render).toHaveBeenCalledTimes(2);
    expect(turnstile.render.mock.calls[1][1]).toMatchObject({ size: "compact" });
  });

  it("does not re-render on a resize that stays on the same side of the threshold", async () => {
    width = 200;
    render(<Turnstile siteKey="k" />);
    await waitFor(() => expect(turnstile.render).toHaveBeenCalledTimes(1));
    expect(turnstile.render.mock.calls[0][1]).toMatchObject({ size: "compact" });

    width = 250;
    resize?.();
    expect(turnstile.remove).not.toHaveBeenCalled();
    expect(turnstile.render).toHaveBeenCalledTimes(1);
  });
});
