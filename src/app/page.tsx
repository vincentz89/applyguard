// File: src/app/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { auth, signIn } from "@/auth";
import { db } from "@/lib/db";
import ApplyGuardDashboard, { AppRecord } from "@/components/ApplyGuardDashboard";

// Dynamically resolves owner session and private Neon DB records inside Suspense boundary
async function PrivateDashboardLoader() {
  const session = await auth();
  const allowed = process.env.ALLOWED_GITHUB_LOGIN?.trim().toLowerCase();
  const login = (session?.user as { githubLogin?: string } | undefined)?.githubLogin?.toLowerCase();

  if (!session || !allowed || login !== allowed) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-100">
        <div className="max-w-md space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-8">
          <h1 className="text-2xl font-bold">ApplyGuard</h1>
          <p className="text-sm text-slate-400">
            Personal job scraping, status tracking, and anti-hallucination resume/cover letter studio.
          </p>
          <div className="flex flex-col gap-3">
            <form
              action={async () => {
                "use server";
                await signIn("github");
              }}
            >
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Owner Sign In with GitHub
              </button>
            </form>
            <Link
              href="/demo"
              className="w-full rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-sm font-semibold text-sky-300 hover:bg-sky-500/20"
            >
              Open Public Portfolio /demo
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Load owner's private job applications from Neon PostgreSQL
  const records = await db.jobApplication.findMany({
    where: { isDemoSample: false },
    include: {
      statusHistory: { orderBy: { createdAt: "desc" } },
      documents: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { updatedAt: "desc" },
  });

  // Serialize Date fields cleanly for Client Component hydration
  const serialized = JSON.parse(JSON.stringify(records)) as AppRecord[];

  return (
    <ApplyGuardDashboard
      initialApplications={serialized}
      mode="private"
      ownerLabel={login}
    />
  );
}

// Static shell required by Next.js 16 Cache Components while runtime auth/DB streams in
export default function PrivateHomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading ApplyGuard workspace...
        </main>
      }
    >
      <PrivateDashboardLoader />
    </Suspense>
  );
}