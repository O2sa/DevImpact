import { NextResponse } from "next/server";
import { getHomeObservatoryData } from "@/features/home/services";
import { createRequestId } from "@/lib/observability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request?: Request) {
  const requestId = createRequestId(request);
  const data = await getHomeObservatoryData({ requestId });

  return NextResponse.json(data, {
    status: 200,
    headers: {
      "Cache-Control": data.isFallback
        ? "no-store"
        : "public, s-maxage=300, stale-while-revalidate=60",
    },
  });
}
