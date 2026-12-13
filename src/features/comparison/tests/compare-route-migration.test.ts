// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useComparisonController } from "../hooks/use-comparison-controller";

const pushMock = vi.fn();
const stableSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
  useSearchParams: () => stableSearchParams,
}));

vi.mock("@/components/providers/language-provider", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

describe("useComparisonController /compare route migration", () => {
  beforeEach(() => {
    pushMock.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          users: [
            { username: "torvalds", finalScore: 95 },
            { username: "gaearon", finalScore: 90 },
          ],
        }),
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("handleCompare pushes /compare?username=torvalds&username=gaearon", async () => {
    const { result } = renderHook(() => useComparisonController());

    await act(async () => {
      await result.current.handleCompare("torvalds", "gaearon", {
        selectedLanguages: [],
      });
    });

    expect(pushMock).toHaveBeenCalledWith("/compare?username=torvalds&username=gaearon", {
      scroll: false,
    });
  });

  test("swapUsers pushes /compare with swapped username query params", () => {
    const { result } = renderHook(() => useComparisonController());

    act(() => {
      result.current.handleUsername1Change("torvalds");
      result.current.handleUsername2Change("gaearon");
    });

    act(() => {
      result.current.swapUsers();
    });

    expect(pushMock).toHaveBeenCalledWith("/compare?username=gaearon&username=torvalds", {
      scroll: false,
    });
  });

  test("reset pushes /compare", () => {
    const { result } = renderHook(() => useComparisonController());

    act(() => {
      result.current.reset();
    });

    expect(pushMock).toHaveBeenCalledWith("/compare", { scroll: false });
  });
});
