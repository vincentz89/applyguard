// File: src/app/api/jobs/route.ts
import { NextResponse } from "next/server";
import { ApplicationStatus } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth-guard";

// Lists private job applications with status history and latest grounded documents
export async function GET(req: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status");
  const validStatus =
    statusParam && Object.values(ApplicationStatus).includes(statusParam as ApplicationStatus)
      ? (statusParam as ApplicationStatus)
      : undefined;

  const applications = await db.jobApplication.findMany({
    where: {
      isDemoSample: false,
      ...(validStatus ? { status: validStatus } : {}),
    },
    include: {
      statusHistory: { orderBy: { createdAt: "desc" } },
      documents: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ applications });
}