import { z } from "zod";
import { VALID_SOURCE_IDS } from "@/data/verified-profile";

// Validates structured job posting summary and honest skill gap output
export const JobSummarySchema = z.object({
  company: z.string().min(1),
  roleTitle: z.string().min(1),
  locationType: z.enum(["Remote", "Hybrid", "Onsite", "Unspecified"]),
  salaryRange: z.string().nullable(),
  oneLineSummary: z.string(),
  keyResponsibilities: z.array(z.string()).max(8),
  mustHaveSkills: z.array(z.string()),
  matchedVerifiedSkills: z.array(z.string()),
  honestGaps: z.array(z.string()),
  matchScore: z.number().int().min(0).max(100),
  redFlags: z.array(z.string()),
});

export type JobSummary = z.infer<typeof JobSummarySchema>;

// Validates generated resume/cover letter Markdown and cited sourceIds
export const GroundedDocSchema = z.object({
  contentMarkdown: z.string().min(100),
  claims: z.array(
    z.object({
      claim: z.string(),
      sourceId: z.string(),
    })
  ),
  honestGapsNoted: z.array(z.string()),
});

export type GroundedDoc = z.infer<typeof GroundedDocSchema>;

export interface FactAuditReport {
  passed: boolean;
  verifiedClaimCount: number;
  invalidSourceIds: string[];
  boundaryViolations: string[];
  suspiciousFabricatedMetrics: string[];
}

// Deterministic anti-hallucination audit catching invalid sourceIds, boundary violations, and fabricated percentages
export function auditGroundedOutput(doc: GroundedDoc): FactAuditReport {
  const invalidSourceIds = doc.claims
    .map((c) => c.sourceId)
    .filter((id) => !VALID_SOURCE_IDS.has(id));

  const lower = doc.contentMarkdown.toLowerCase();
  const boundaryViolations: string[] = [];

  if (lower.includes("mooe") && (lower.includes("my mooe") || lower.includes("ai automation"))) {
    boundaryViolations.push("MOOE Disclosure System cannot be claimed as personally owned or AI automation.");
  }
  if (lower.includes("invoice pipeline") && lower.includes("production") && !lower.includes("non-production")) {
    boundaryViolations.push("Serverless AI Invoice Pipeline must be described as a proof-of-concept, not production.");
  }

  // Flag invented percentage claims not present in verifiedFacts
  const percentMatches = doc.contentMarkdown.match(/\b\d{1,3}(?:\.\d+)?%/g) ?? [];

  return {
    passed: invalidSourceIds.length === 0 && boundaryViolations.length === 0 && percentMatches.length === 0,
    verifiedClaimCount: doc.claims.length - invalidSourceIds.length,
    invalidSourceIds: [...new Set(invalidSourceIds)],
    boundaryViolations,
    suspiciousFabricatedMetrics: [...new Set(percentMatches)],
  };
}
