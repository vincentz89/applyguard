import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { auth } from "@/auth";

// Initializes Upstash Redis sliding-window limiter only when configured
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const limiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(15, "60 s"),
      prefix: "applyguard:rl",
    })
  : null;

// Verifies that the caller is the allowlisted owner before allowing private DB or LLM actions
export async function requireOwner(req?: Request): Promise<NextResponse | null> {
  const session = await auth();
  const allowed = process.env.ALLOWED_GITHUB_LOGIN?.trim().toLowerCase();
  const current = (session?.user as { githubLogin?: string } | undefined)?.githubLogin?.toLowerCase();

  if (!session || !allowed || current !== allowed) {
    return NextResponse.json({ error: "Unauthorized. Owner access required." }, { status: 401 });
  }

  // Enforces rate limit to protect free-tier LLM quotas from accidental loops
  if (limiter && req) {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "owner";
    const { success } = await limiter.limit(ip);
    if (!success) {
      return NextResponse.json({ error: "Rate limit exceeded. Try again shortly." }, { status: 429 });
    }
  }

  return null;
}