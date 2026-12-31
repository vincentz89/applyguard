"use client";

import { useState, useMemo } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Globe,
  FileText,
  Sparkles,
  Copy,
  Check,
  Printer,
  Trash2,
  ExternalLink,
  Plus,
  Loader2,
  Lock,
} from "lucide-react";

const STATUSES = [
  "SAVED",
  "APPLIED",
  "SCREENING",
  "ASSESSMENT",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "GHOSTED",
] as const;

type StatusType = (typeof STATUSES)[number];

export interface AppRecord {
  id: string;
  sourceUrl: string | null;
  sourcePlatform: string | null;
  company: string;
  roleTitle: string;
  locationType: string;
  salaryRange: string | null;
  status: string;
  updatedAt: string;
  summaryJson: {
    oneLineSummary?: string;
    keyResponsibilities?: string[];
    matchedVerifiedSkills?: string[];
    honestGaps?: string[];
    matchScore?: number;
    redFlags?: string[];
  };
  statusHistory: {
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }[];
  documents: {
    id: string;
    type: "RESUME" | "COVER_LETTER" | string;
    contentMarkdown: string;
    providerUsed: string;
    createdAt: string;
    citationsJson: { claim: string; sourceId: string }[];
    auditReportJson: {
      passed: boolean;
      verifiedClaimCount: number;
      invalidSourceIds: string[];
      boundaryViolations: string[];
      suspiciousFabricatedMetrics: string[];
    };
  }[];
}

interface Props {
  initialApplications: AppRecord[];
  mode: "private" | "demo";
  ownerLabel?: string;
}

export default function ApplyGuardDashboard({ initialApplications, mode, ownerLabel }: Props) {
  const [apps, setApps] = useState<AppRecord[]>(initialApplications);
  const [selectedId, setSelectedId] = useState<string>(initialApplications[0]?.id ?? "");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Scrape & Paste form state
  const [showIngest, setShowIngest] = useState(false);
  const [jobUrl, setJobUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [platform, setPlatform] = useState("LinkedIn");
  const [ingesting, setIngesting] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);

  // Status update & document generation state
  const [statusNote, setStatusNote] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [generatingType, setGeneratingType] = useState<"RESUME" | "COVER_LETTER" | null>(null);
  const [maxChars, setMaxChars] = useState<string>("4000");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isDemo = mode === "demo";

  const filteredApps = useMemo(
    () => (statusFilter === "ALL" ? apps : apps.filter((a) => a.status === statusFilter)),
    [apps, statusFilter]
  );

  const selectedApp = useMemo(
    () => apps.find((a) => a.id === selectedId) ?? filteredApps[0] ?? null,
    [apps, filteredApps, selectedId]
  );

  // KPI metrics for top summary strip
  const stats = useMemo(() => {
    const activeInterviews = apps.filter((a) =>
      ["SCREENING", "ASSESSMENT", "INTERVIEW", "OFFER"].includes(a.status)
    ).length;
    const avgScore = apps.length
      ? Math.round(apps.reduce((sum, a) => sum + (a.summaryJson?.matchScore ?? 0), 0) / apps.length)
      : 0;
    const groundedDocs = apps.reduce((sum, a) => sum + a.documents.length, 0);
    return { total: apps.length, activeInterviews, avgScore, groundedDocs };
  }, [apps]);

  // Step 1: Scrape URL (or fallback pasted JD) -> AI Summary -> Save to DB
  async function handleIngest(e: React.FormEvent) {
    e.preventDefault();
    if (isDemo) {
      setIngestError("Demo mode is read-only to protect free-tier API quotas. Sign in as owner to scrape live URLs.");
      return;
    }

    setIngesting(true);
    setIngestError(null);

    try {
      const res = await fetch("/api/jobs/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: jobUrl.trim() || undefined,
          rawText: rawText.trim() || undefined,
          sourcePlatform: platform,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setIngestError(data.error || "Failed to scrape posting. Paste the job description below.");
        return;
      }

      const created: AppRecord = { ...data.application, documents: [] };
      setApps((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setJobUrl("");
      setRawText("");
      setShowIngest(false);
    } catch {
      setIngestError("Network error while analyzing posting.");
    } finally {
      setIngesting(false);
    }
  }

  // Step 2: Transition application status and append timeline event
  async function handleStatusChange(newStatus: StatusType) {
    if (!selectedApp) return;

    if (isDemo) {
      // Allow interactive client-side preview in /demo without writing to Neon DB
      setApps((prev) =>
        prev.map((a) =>
          a.id === selectedApp.id
            ? {
                ...a,
                status: newStatus,
                statusHistory: [
                  {
                    id: `demo-ev-${Date.now()}`,
                    fromStatus: a.status,
                    toStatus: newStatus,
                    note: statusNote || "Simulated transition (Demo Mode)",
                    createdAt: new Date().toISOString(),
                  },
                  ...a.statusHistory,
                ],
              }
            : a
        )
      );
      setStatusNote("");
      return;
    }

    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/jobs/${selectedApp.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, note: statusNote.trim() || undefined }),
      });

      if (res.ok) {
        const { application } = await res.json();
        setApps((prev) =>
          prev.map((a) => (a.id === selectedApp.id ? { ...a, ...application } : a))
        );
        setStatusNote("");
      }
    } finally {
      setUpdatingStatus(false);
    }
  }

  // Step 3: Generate strictly fact-grounded Resume or Cover Letter
  async function handleGenerate(type: "RESUME" | "COVER_LETTER") {
    if (!selectedApp || isDemo) return;
    setGeneratingType(type);

    try {
      const parsedCap = Number(maxChars);
      const res = await fetch(`/api/jobs/${selectedApp.id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          maxChars: Number.isFinite(parsedCap) && parsedCap >= 500 ? parsedCap : undefined,
        }),
      });

      if (res.ok) {
        const { document } = await res.json();
        setApps((prev) =>
          prev.map((a) =>
            a.id === selectedApp.id ? { ...a, documents: [document, ...a.documents] } : a
          )
        );
      }
    } finally {
      setGeneratingType(null);
    }
  }

  // Delete an application record in private mode
  async function handleDelete(id: string) {
    if (isDemo || !confirm("Delete this application and all its drafts?")) return;
    const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (res.ok) {
      setApps((prev) => prev.filter((a) => a.id !== id));
    }
  }

  // Copy Markdown content to clipboard
  function copyMarkdown(docId: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(docId);
    setTimeout(() => setCopiedId(null), 1500);
  }

  // Opens clean print dialog so user can save Resume/Cover Letter as PDF
  function printDocument(title: string, content: string) {
    const win = window.open("", "_blank", "width=850,height=950");
    if (!win) return;
    const escaped = content.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    win.document.write(`
      <html><head><title>${title}</title>
      <style>body{font-family:system-ui,sans-serif;max-width:740px;margin:40px auto;line-height:1.55;white-space:pre-wrap;color:#111;font-size:13px;}</style>
      </head><body>${escaped}</body></html>
    `);
    win.document.close();
    win.print();
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Command Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
            <div>
              <h1 className="text-base font-bold tracking-tight">ApplyGuard</h1>
              <p className="text-xs text-slate-400">
                Scrape → Summary → Status → Fact-Grounded Resume & Cover Letter
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                isDemo
                  ? "border border-sky-500/40 bg-sky-500/10 text-sky-300"
                  : "border border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              {isDemo ? "Portfolio /demo Mode (Read-Only)" : `Owner: ${ownerLabel ?? "Verified"}`}
            </span>

            <button
              onClick={() => setShowIngest((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Add Posting
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-4">
        {/* Executive KPI Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400">Tracked Postings</p>
            <p className="mt-1 text-2xl font-bold">{stats.total}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400">Active Pipeline</p>
            <p className="mt-1 text-2xl font-bold text-sky-400">{stats.activeInterviews}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400">Avg Verified Fit</p>
            <p className="mt-1 text-2xl font-bold text-emerald-400">{stats.avgScore}%</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <p className="text-xs text-slate-400">Fact-Checked Drafts</p>
            <p className="mt-1 text-2xl font-bold text-amber-400">{stats.groundedDocs}</p>
          </div>
        </section>

        {/* Step 1: Scrape URL / Paste Fallback Drawer */}
        {showIngest && (
          <form
            onSubmit={handleIngest}
            className="space-y-3 rounded-xl border border-emerald-500/30 bg-slate-900 p-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <Globe className="h-4 w-4" />
                Ingest Job Posting (SSRF-Safe URL Scraper + Paste Fallback)
              </h2>
              <button
                type="button"
                onClick={() => setShowIngest(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Close
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://company.com/careers/backend-engineer"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm md:col-span-2"
              />
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              >
                <option>LinkedIn</option>
                <option>OnlineJobs.ph</option>
                <option>JobStreet</option>
                <option>Kalibrr</option>
                <option>ATS Direct</option>
                <option>Manual Paste</option>
              </select>
            </div>

            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Optional fallback: paste full job description here if the site uses Cloudflare or a login wall..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm"
            />

            {ingestError && (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                {ingestError}
              </p>
            )}

            <button
              type="submit"
              disabled={ingesting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {ingesting && <Loader2 className="h-4 w-4 animate-spin" />}
              {ingesting ? "Scraping & Summarizing..." : "Scrape & Analyze Fit"}
            </button>
          </form>
        )}

        {/* Status Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {["ALL", ...STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                statusFilter === st
                  ? "bg-emerald-500 text-slate-950"
                  : "border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Split Master-Detail Workspace */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Column: Applications List */}
          <aside className="space-y-2 lg:col-span-4">
            {filteredApps.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
                No job postings in this status yet.
              </div>
            ) : (
              filteredApps.map((app) => (
                <button
                  key={app.id}
                  onClick={() => setSelectedId(app.id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    selectedApp?.id === app.id
                      ? "border-emerald-500 bg-slate-900"
                      : "border-slate-800 bg-slate-900/50 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-100">{app.roleTitle}</p>
                      <p className="text-xs text-slate-400">
                        {app.company} • {app.locationType}
                      </p>
                    </div>
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300">
                      {app.summaryJson?.matchScore ?? 0}%
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-medium text-sky-300">
                      {app.status}
                    </span>
                    <span className="text-slate-500">{app.sourcePlatform ?? "Direct"}</span>
                  </div>
                </button>
              ))
            )}
          </aside>

          {/* Right Column: Summary, Status Pipeline & Fact-Grounded Documents */}
          <section className="space-y-4 lg:col-span-8">
            {!selectedApp ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
                Select or scrape a job posting to inspect summary, status, and grounded drafts.
              </div>
            ) : (
              <>
                {/* Summary & Honest Gap Card */}
                <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">{selectedApp.roleTitle}</h2>
                      <p className="text-sm text-slate-400">
                        {selectedApp.company} • {selectedApp.locationType}
                        {selectedApp.salaryRange ? ` • ${selectedApp.salaryRange}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedApp.sourceUrl && (
                        <a
                          href={selectedApp.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs hover:bg-slate-800"
                        >
                          Posting <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {!isDemo && (
                        <button
                          onClick={() => handleDelete(selectedApp.id)}
                          className="rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                          title="Delete application"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-200">{selectedApp.summaryJson?.oneLineSummary}</p>

                  {/* Matched Skills vs Honest Gaps */}
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                      <p className="mb-2 text-xs font-semibold text-emerald-300">
                        Verified Matching Skills
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(selectedApp.summaryJson?.matchedVerifiedSkills ?? []).map((skill) => (
                          <span
                            key={skill}
                            className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-200"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                      <p className="mb-2 text-xs font-semibold text-amber-300">
                        Honest Gaps (Never Fabricated)
                      </p>
                      {(selectedApp.summaryJson?.honestGaps ?? []).length === 0 ? (
                        <p className="text-xs text-slate-400">No major gaps detected.</p>
                      ) : (
                        <ul className="list-disc space-y-1 pl-4 text-xs text-amber-200">
                          {(selectedApp.summaryJson?.honestGaps ?? []).map((gap) => (
                            <li key={gap}>{gap}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>

                {/* Status Transition Pipeline */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
                  <h3 className="text-sm font-semibold text-sky-300">Application Status Pipeline</h3>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Optional transition note (e.g. Technical interview scheduled Friday)..."
                      className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs"
                    />
                    <select
                      value={selectedApp.status}
                      disabled={updatingStatus}
                      onChange={(e) => handleStatusChange(e.target.value as StatusType)}
                      className="rounded-lg border border-sky-500/50 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-sky-300"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Audit Timeline */}
                  <div className="space-y-1.5 border-t border-slate-800 pt-3">
                    {selectedApp.statusHistory.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between text-xs text-slate-400">
                        <span>
                          <strong className="text-slate-200">{ev.toStatus}</strong>
                          {ev.note ? ` — ${ev.note}` : ""}
                        </span>
                        <span>{new Date(ev.createdAt).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Fact-Grounded Resume & Cover Letter Studio */}
                <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                      <FileText className="h-4 w-4" />
                      Zero-Hallucination Resume & Cover Letter
                    </h3>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        value={maxChars}
                        onChange={(e) => setMaxChars(e.target.value)}
                        title="Optional max character limit"
                        className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
                        placeholder="Max chars"
                      />
                      <button
                        disabled={isDemo || generatingType !== null}
                        onClick={() => handleGenerate("RESUME")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold hover:bg-slate-700 disabled:opacity-40"
                      >
                        {generatingType === "RESUME" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        Generate Resume
                      </button>
                      <button
                        disabled={isDemo || generatingType !== null}
                        onClick={() => handleGenerate("COVER_LETTER")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                      >
                        {generatingType === "COVER_LETTER" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        Generate Cover Letter
                      </button>
                    </div>
                  </div>

                  {selectedApp.documents.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No grounded drafts generated for this posting yet.
                    </p>
                  ) : (
                    selectedApp.documents.map((doc) => {
                      const audit = doc.auditReportJson;
                      return (
                        <div
                          key={doc.id}
                          className="space-y-3 rounded-lg border border-slate-800 bg-slate-950 p-4"
                        >
                          {/* Anti-Hallucination Audit Header */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-semibold">
                                {doc.type}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${
                                  audit?.passed
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : "bg-rose-500/15 text-rose-300"
                                }`}
                              >
                                {audit?.passed ? (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                ) : (
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                )}
                                {audit?.passed
                                  ? `Fact Audit Passed (${audit.verifiedClaimCount} cited claims)`
                                  : "Review Flagged Claims"}
                              </span>
                              <span className="text-[11px] text-slate-500">via {doc.providerUsed}</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => copyMarkdown(doc.id, doc.contentMarkdown)}
                                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-xs hover:bg-slate-800"
                              >
                                {copiedId === doc.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                {copiedId === doc.id ? "Copied" : "Copy"}
                              </button>
                              <button
                                onClick={() =>
                                  printDocument(`${selectedApp.company}-${doc.type}`, doc.contentMarkdown)
                                }
                                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-xs hover:bg-slate-800"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                Print / PDF
                              </button>
                            </div>
                          </div>

                          {/* Generated Markdown Output */}
                          <pre className="max-h-80 overflow-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-200">
                            {doc.contentMarkdown}
                          </pre>

                          {/* Verified Source Citations */}
                          <div className="border-t border-slate-800 pt-2">
                            <p className="mb-1 text-[11px] font-semibold text-slate-400">
                              Grounded Profile Citations
                            </p>
                            <ul className="space-y-1 text-[11px] text-slate-400">
                              {(doc.citationsJson ?? []).map((c, idx) => (
                                <li key={idx}>
                                  <code className="rounded bg-slate-900 px-1.5 py-0.5 text-emerald-300">
                                    {c.sourceId}
                                  </code>{" "}
                                  {c.claim}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}