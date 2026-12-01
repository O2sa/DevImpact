import { NextResponse } from "next/server";
import {
  calculateWinner,
  compareUsers,
  createComparisonInsights,
  resolveLocale,
} from "@/features/comparison/services";
import { formatApiErrorResponse, parseSelectedLanguagesFromSearchParams } from "@/lib/api";
import { createRequestId, reportServerError } from "@/lib/observability";
import { cleanGitHubUsername } from "@/utils";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId(request);
  const { searchParams } = new URL(request.url);
  const usernames = searchParams.getAll("username").map(cleanGitHubUsername).filter(Boolean);

  if (usernames.length !== 2) {
    return NextResponse.json(
      { success: false, error: "provide exactly two username params" },
      { status: 400, headers: { "X-Request-Id": requestId } },
    );
  }

  const selectedLanguages = parseSelectedLanguagesFromSearchParams(searchParams);

  try {
    const locale = resolveLocale(request);
    const users = await compareUsers(usernames, selectedLanguages);
    const winnerData = calculateWinner(users);
    const insights = createComparisonInsights(users, locale);
    return NextResponse.json(
      { success: true, users, ...winnerData, insights },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400",
        },
      },
    );
  } catch (error: unknown) {
    reportServerError(error, {
      source: "api",
      stage: "compare",
      routeOrJob: "/api/compare",
      requestId,
      target: { usernames },
      context: {
        ...(selectedLanguages.length > 0 ? { selectedLanguages } : {}),
      },
    });
    return formatApiErrorResponse(error, { requestId });
  }
}
