import { NextResponse } from "next/server";
import { getUserProfile } from "@/features/developer/services";
import { formatApiErrorResponse, parseSelectedLanguagesFromSearchParams } from "@/lib/api";
import { createRequestId, reportServerError } from "@/lib/observability";
import { cleanGitHubUsername } from "@/utils";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const requestId = createRequestId(request);
  const { username } = await params;
  const trimmed = cleanGitHubUsername(username ?? "");

  if (!trimmed) {
    return NextResponse.json(
      { success: false, error: "Username parameter is required" },
      { status: 400, headers: { "X-Request-Id": requestId } },
    );
  }

  const { searchParams } = new URL(request.url);
  const selectedLanguages = parseSelectedLanguagesFromSearchParams(searchParams);

  try {
    const { user, location } = await getUserProfile(trimmed, selectedLanguages);
    return NextResponse.json(
      { success: true, user, location },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400",
        },
      },
    );
  } catch (error: unknown) {
    reportServerError(error, {
      source: "api",
      routeOrJob: "/api/user/[username]",
      requestId,
      target: { username: trimmed },
      context: {
        ...(selectedLanguages.length > 0 ? { selectedLanguages } : {}),
      },
    });
    return formatApiErrorResponse(error, { requestId });
  }
}
