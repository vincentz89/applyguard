import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth-guard";
import { scrapeJobUrl } from "@/lib/scraper";
import { generateJsonWithFallback } from "@/lib/ai";
import { JobSummarySchema } from "@/lib/fact-checker";
import { VERIFIED_PROFILE } from "@/data/verified-profile";

const ScrapeRequestSchema = z
  .object({
    url: z.string().url().optional(),
    rawText: z.string().min(80).max(20_000).optional(),
    sourcePlatform: z.string().max(60).optional(),
  })
  .refine((data) => Boolean(data.url || data.rawText), {
    message: "Provide either a job URL or pasted job description text.",
  });

// Scrapes or accepts raw JD, analyzes honest skill fit against VERIFIED_PROFILE, and saves record
export async function POST(req: Request) {
  const denied = await requireOwner(req);
  if (denied) return denied;

  try {
    const body = ScrapeRequestSchema.safeParse(await req.json());
    if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });

    let rawDescription = body.data.rawText ?? "";
    let platform = body.data.sourcePlatform ?? "Manual Paste";

    if (body.data.url && !rawDescription) {
      const scraped = await scrapeJobUrl(body.data.url);
      if (!scraped.ok) {
        return NextResponse.json(
          { error: scraped.message, code: scraped.code },
          { status: scraped.code === "BOT_BLOCKED" ? 422 : 400 }
        );
      }
      rawDescription = scraped.cleanedText;
      platform = scraped.platform;
    }

    const systemPrompt = `You are a strict technical recruiting analyst.
Compare the job posting ONLY against the candidate's verified profile.
Never assume or invent skills the candidate does not explicitly list.
Return valid JSON matching:
{
  "company": string,
  "roleTitle": string,
  "locationType": "Remote" | "Hybrid" | "Onsite" | "Unspecified",
  "salaryRange": string | null,
  "oneLineSummary": string,
  "keyResponsibilities": string[],
  "mustHaveSkills": string[],
  "matchedVerifiedSkills": string[],
  "honestGaps": string[],
  "matchScore": integer 0-100,
  "redFlags": string[]
}`;

    const userPrompt = `VERIFIED_PROFILE:\n${JSON.stringify(VERIFIED_PROFILE)}\n\nJOB_POSTING:\n${rawDescription}`;
    const llm = await generateJsonWithFallback(systemPrompt, userPrompt);
    const parsedSummary = JobSummarySchema.parse(JSON.parse(llm.text));

    const application = await db.jobApplication.create({
      data: {
        sourceUrl: body.data.url ?? null,
        sourcePlatform: platform,
        company: parsedSummary.company,
        roleTitle: parsedSummary.roleTitle,
        locationType: parsedSummary.locationType,
        salaryRange: parsedSummary.salaryRange,
        rawDescription,
        summaryJson: parsedSummary as unknown as Prisma.InputJsonValue,
        status: "SAVED",
        statusHistory: {
          create: { toStatus: "SAVED", note: `Ingested via ${platform} (${llm.provider})` },
        },
      },
      include: { statusHistory: true },
    });

    return NextResponse.json({ application, provider: llm.provider }, { status: 201 });
  } catch (err) {
    console.error("Job scrape/summarize error:", err);
    return NextResponse.json({ error: "Failed to analyze job posting." }, { status: 500 });
  }
}
