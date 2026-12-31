import { NextResponse } from "next/server";
import { z } from "zod";
import { ApplicationStatus } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth-guard";

const UpdateStatusSchema = z.object({
  status: z.enum(["SAVED", "APPLIED", "SCREENING", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED", "GHOSTED"]),
  note: z.string().max(500).optional(),
  followUpAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date format")
    .nullable()
    .optional(),
});

// Updates application status and appends an immutable StatusEvent timeline entry
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireOwner(req);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const body = UpdateStatusSchema.safeParse(await req.json());
    if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });

    const existing = await db.jobApplication.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });

    const nextStatus = body.data.status as ApplicationStatus;
    const updated = await db.jobApplication.update({
      where: { id },
      data: {
        status: nextStatus,
        appliedAt: nextStatus === "APPLIED" && !existing.appliedAt ? new Date() : existing.appliedAt,
        followUpAt:
          body.data.followUpAt !== undefined
            ? body.data.followUpAt
              ? new Date(body.data.followUpAt)
              : null
            : existing.followUpAt,
        statusHistory: {
          create: { fromStatus: existing.status, toStatus: nextStatus, note: body.data.note },
        },
      },
      include: { statusHistory: { orderBy: { createdAt: "desc" } } },
    });

    return NextResponse.json({ application: updated });
  } catch (err) {
    console.error("Status update error:", err);
    return NextResponse.json({ error: "Failed to update application status." }, { status: 500 });
  }
}
