// File: src/app/demo/page.tsx
import ApplyGuardDashboard, { AppRecord } from "@/components/ApplyGuardDashboard";
import { DEMO_APPLICATIONS } from "@/data/demo-samples";

// Public portfolio showcase route for recruiters (zero login required, zero private data exposed)
export default function PublicDemoPage() {
  return (
    <ApplyGuardDashboard
      initialApplications={DEMO_APPLICATIONS as unknown as AppRecord[]}
      mode="demo"
    />
  );
}