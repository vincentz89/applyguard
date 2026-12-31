import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth-guard";
import { generateJsonWithFallback } from "@/lib/ai";
import { GroundedDocSchema, auditGroundedOutput } from "@/lib/fact-checker";
import { VERIFIED_PROFILE } from "@/data/verified-profile";

const GenerateSchema = z.object({
  type: z.enum(["RESUME", "COVER_LETTER"]),
  maxChars: z.number().int().min(500).max(6000).optional(),
});

// Generates strictly fact-checked Resume or Cover Letter anchored to VERIFIED_PROFILE sourceIds
const RESUME_FORMATTING_RULES = [
  "STRICT FORMATTING & CATEGORIZATION RULES:",
  "1. Header contact line: Format GitHub strictly as a clickable URL (https://github.com/vincentz89), never as username@github.",
  "2. Skill grouping: Always place GraphQL Yoga under Backend / APIs (with Node.js, NestJS, Express.js, FastAPI, REST APIs) and never under Frontend.",
  "3. Project links: Whenever a project in VERIFIED_PROFILE includes a url, render its title as a clickable Markdown link, e.g. [ApplyGuard](https://applyguard-nu.vercel.app/demo).",
  "4. Role relevance: Omit legacy frontend tools (Bootstrap, jQuery, AJAX) unless the target job description explicitly asks for them.",
].join("\n");

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireOwner(req);
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const parsedReq = GenerateSchema.safeParse(await req.json());
    if (!parsedReq.success) return NextResponse.json({ error: parsedReq.error.flatten() }, { status: 400 });

    const job = await db.jobApplication.findUnique({ where: { id } });
    if (!job) return NextResponse.json({ error: "Application not found." }, { status: 404 });

    const isCoverLetter = parsedReq.data.type === "COVER_LETTER";
    const charLimitNote = parsedReq.data.maxChars
      ? `Keep contentMarkdown strictly under ${parsedReq.data.maxChars} characters.`
      : "";

    const systemPrompt = `You are a strictly truthful career writer.
Write a tailored ${isCoverLetter ? "Cover Letter" : "ATS-Friendly Resume (Markdown)"} using ONLY facts from VERIFIED_PROFILE.
RULES:
1. Every experience, project, date, and technology mentioned MUST map to an exact sourceId from VERIFIED_PROFILE.
2. Follow ALL strictBoundaries without exception.
3. NEVER invent metrics, percentages, years of experience, or unverified tools.
4. ${charLimitNote}
Return valid JSON:
{
  "contentMarkdown": string,
  "claims": [{ "claim": string, "sourceId": string }],
  "honestGapsNoted": string[]
}`;

    const userPrompt = `VERIFIED_PROFILE:\n${JSON.stringify(VERIFIED_PROFILE)}\n\nTARGET_JOB:\nCompany: ${job.company}\nRole: ${job.roleTitle}\nSummary: ${JSON.stringify(job.summaryJson)}\n\nRAW_JD:\n${job.rawDescription.slice(0, 6000)}`;

    const llm = await generateJsonWithFallback(`${systemPrompt}\n\n${RESUME_FORMATTING_RULES}`, userPrompt);
    const docData = GroundedDocSchema.parse(JSON.parse(llm.text));

    // Deterministic anti-hallucination audit before saving to PostgreSQL
    const auditReport = auditGroundedOutput(docData);

    const savedDoc = await db.generatedDoc.create({
      data: {
        applicationId: job.id,
        type: parsedReq.data.type,
        contentMarkdown: docData.contentMarkdown,
        citationsJson: docData.claims as unknown as Prisma.InputJsonValue,
        auditReportJson: auditReport as unknown as Prisma.InputJsonValue,
        providerUsed: llm.provider,
      },
    });

    return NextResponse.json({ document: savedDoc, auditReport }, { status: 201 });
  } catch (err) {
    console.error("Grounded document generation error:", err);
    return NextResponse.json({ error: "Failed to generate grounded document." }, { status: 500 });
  }
}
