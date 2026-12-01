import { NextResponse } from "next/server";
import { getLeaderboardResult } from "@/features/leaderboard/services";
import { createRequestId, reportServerError } from "@/lib/observability";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId(request);
  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country")?.trim();

  if (!country) {
    return NextResponse.json(
      { success: false, error: "Provide a country parameter" },
      { status: 400, headers: { "X-Request-Id": requestId } },
    );
  }

  try {
    const result = await getLeaderboardResult(country, { requestId });
    return NextResponse.json(
      { success: true, ...result },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      },
    );
  } catch (err) {
    reportServerError(err, {
      source: "api",
      stage: "db_query",
      routeOrJob: "/api/leaderboard",
      requestId,
      target: { country },
    });

    return NextResponse.json(
      {
        success: true,
        title: country,
        totalFromSource: 0,
        scored: [],
        errors: [],
      },
      { headers: { "X-Request-Id": requestId } },
    );
  }
}
