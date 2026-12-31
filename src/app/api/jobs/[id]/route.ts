// File: src/app/api/jobs/[id]/route.ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth-guard";

// Deletes an application along with its cascaded status history and generated documents
export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await requireOwner();
  if (denied) return denied;

  const { id } = await context.params;
  await db.jobApplication.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}