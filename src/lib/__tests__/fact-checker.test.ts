import { describe, it, expect } from "vitest";
import { auditGroundedOutput } from "@/lib/fact-checker";

// Unit tests verifying anti-hallucination sourceId checks, boundary rules, and metric guards
describe("auditGroundedOutput", () => {
  it("passes when all claims cite valid sourceIds and respect boundaries", () => {
    const report = auditGroundedOutput({
      contentMarkdown: "Architected multi-tenant integrations at Four13 using Node.js and TypeScript.",
      claims: [{ claim: "Multi-tenant integrations at Four13", sourceId: "exp_four13" }],
      honestGapsNoted: ["Kubernetes"],
    });
    expect(report.passed).toBe(true);
    expect(report.verifiedClaimCount).toBe(1);
  });

  it("flags fabricated percentages and invalid sourceIds", () => {
    const report = auditGroundedOutput({
      contentMarkdown: "Improved latency by 45% on my MOOE AI automation platform.",
      claims: [{ claim: "Fake claim", sourceId: "exp_fake_company" }],
      honestGapsNoted: [],
    });
    expect(report.passed).toBe(false);
    expect(report.invalidSourceIds).toContain("exp_fake_company");
    expect(report.suspiciousFabricatedMetrics).toContain("45%");
    expect(report.boundaryViolations.length).toBeGreaterThan(0);
  });
});
