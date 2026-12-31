import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Verifies runtime database connectivity and latency for uptime monitors
export async function GET() {
  const startedAt = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "up",
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: "degraded", database: "down", latencyMs: Date.now() - startedAt },
      { status: 503 }
    );
  }
}
