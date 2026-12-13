import { beforeEach, describe, expect, test, vi } from "vitest";
import type { HomeObservatoryData } from "../types";

const mockGetHomeObservatoryData = vi.hoisted(() => vi.fn());

vi.mock("@/features/home/services", () => ({
  getHomeObservatoryData: mockGetHomeObservatoryData,
}));

import { GET } from "@/app/api/home-stats/route";

function makePayload(isFallback: boolean): HomeObservatoryData {
  return {
    pulse: {
      totalDevelopers: isFallback ? 0 : 12_500,
      activeCountries: isFallback ? 0 : 84,
      trackedCountries: 149,
      avgFinalScore: isFallback ? 0 : 50,
      peakFinalScore: isFallback ? 0 : 88,
      rawAvgFinalScore: isFallback ? 0 : 190,
      rawMaxFinalScore: isFallback ? 0 : 1_240,
    },
    topDevelopers: [],
    topCountries: [],
    generatedAt: "2026-12-10T00:00:00.000Z",
    isFallback,
  };
}

describe("GET /api/home-stats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 200 JSON with public s-maxage=300 cache headers when isFallback is false", async () => {
    const liveData = makePayload(false);
    mockGetHomeObservatoryData.mockResolvedValueOnce(liveData);

    const response = await GET(new Request("http://localhost:3000/api/home-stats"));
    const body = (await response.json()) as HomeObservatoryData;

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, s-maxage=300, stale-while-revalidate=60",
    );
    expect(body).toEqual(liveData);
  });

  test("returns 200 JSON with Cache-Control: no-store when isFallback is true", async () => {
    const fallbackData = makePayload(true);
    mockGetHomeObservatoryData.mockResolvedValueOnce(fallbackData);

    const response = await GET(new Request("http://localhost:3000/api/home-stats"));
    const body = (await response.json()) as HomeObservatoryData;

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual(fallbackData);
  });
});
