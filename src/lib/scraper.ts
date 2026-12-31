import * as cheerio from "cheerio";

export interface ScrapeResult {
  ok: true;
  url: string;
  platform: string;
  pageTitle: string;
  cleanedText: string;
}

export interface ScrapeError {
  ok: false;
  code: "INVALID_URL" | "SSRF_BLOCKED" | "BOT_BLOCKED" | "FETCH_FAILED";
  message: string;
}

// Blocks localhost, cloud metadata IPs, and private LAN ranges to prevent SSRF
function isSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    const blocked = [
      /^localhost$/, /^127\./, /^10\./, /^192\.168\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[0-1])\./, /^::1$/,
      /\.local$/,
    ];
    return blocked.some((re) => re.test(host)) ? null : parsed;
  } catch {
    return null;
  }
}

// Detects common job board hostnames for dashboard filtering
function detectPlatform(hostname: string): string {
  const host = hostname.toLowerCase();
  if (host.includes("linkedin")) return "LinkedIn";
  if (host.includes("onlinejobs.ph")) return "OnlineJobs.ph";
  if (host.includes("jobstreet")) return "JobStreet";
  if (host.includes("kalibrr")) return "Kalibrr";
  if (host.includes("indeed")) return "Indeed";
  if (host.includes("greenhouse") || host.includes("lever") || host.includes("ashby")) return "ATS Direct";
  return hostname.replace(/^www\./, "");
}

// Fetches public job URL, strips scripts/boilerplate, and caps text length for free-tier LLMs
export async function scrapeJobUrl(rawUrl: string): Promise<ScrapeResult | ScrapeError> {
  const safeUrl = isSafeExternalUrl(rawUrl);
  if (!safeUrl) {
    return { ok: false, code: "SSRF_BLOCKED", message: "URL must be a valid public HTTP/HTTPS address." };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
    clearTimeout(timeout);

    if (res.status === 401 || res.status === 403 || res.status === 429) {
      return {
        ok: false,
        code: "BOT_BLOCKED",
        message: `Target site blocked automated scraping (HTTP ${res.status}). Paste the job description manually.`,
      };
    }
    if (!res.ok) {
      return { ok: false, code: "FETCH_FAILED", message: `Failed to fetch URL (HTTP ${res.status}).` };
    }

    const $= cheerio.load(await res.text());$("script, style, noscript, svg, nav, footer, header, iframe, form").remove();

    const pageTitle = $("title").text().trim() || "Untitled Job Posting";
    const mainText = ($("main").text() || $("article").text() || $("body").text()).replace(/\s+/g, " ").trim();

    if (mainText.length < 150) {
      return { ok: false, code: "BOT_BLOCKED", message: "Page is JS-rendered or behind a login wall. Paste the text directly." };
    }

    return {
      ok: true,
      url: safeUrl.toString(),
      platform: detectPlatform(safeUrl.hostname),
      pageTitle,
      cleanedText: mainText.slice(0, 14_000),
    };
  } catch {
    return { ok: false, code: "FETCH_FAILED", message: "Request timed out or failed. Paste the job description manually." };
  }
}
