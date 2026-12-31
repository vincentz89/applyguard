// File: src/data/verified-profile.ts
// Single source of truth for strictly truthful resume and cover letter generation

export interface VerifiedExperience {
  sourceId: string;
  role: string;
  organization: string;
  employmentType: string;
  period: string;
  verifiedFacts: string[];
  stack: string[];
}

export interface VerifiedProject {
  sourceId: string;
  name: string;
  ownershipAndStage: string;
  url?: string;
  verifiedFacts: string[];
  stack: string[];
}

export const VERIFIED_PROFILE = {
  candidate: {
    name: "Cris Vincent R. Castro",
    location: "Biñan City, Laguna, Philippines",
    github: "https://github.com/vincentz89",
    workPreference:
      "Remote roles in Software Engineering, Backend/Integration, Full-Stack, AI Automation, QA Automation, or IT Support",
  },
  education: [
    {
      sourceId: "edu_bscs",
      credential: "Bachelor of Science in Computer Science",
      institution: "STI College Sta. Cruz, Laguna",
      period: "Graduated April 2012",
      notes:
        "Completed college thesis on an inventory management system; previously completed 2 years of Accounting coursework before shifting to Computer Science.",
    },
    {
      sourceId: "edu_village88",
      credential: "Full Stack Web Development Training",
      institution: "Village88",
      period: "July 2022 – October 2022",
      notes: "Intensive full-stack web engineering training.",
    },
  ],
  experience: [
    {
      sourceId: "exp_four13",
      role: "Backend Software Engineer & Integration Engineer",
      organization: "Four13",
      employmentType: "Individual Contractor",
      period: "March 2024 – September 2026",
      verifiedFacts: [
        "Architected and maintained multi-tenant enterprise integration workflows.",
        "Integrated systems across Microsoft Dynamics 365 Finance & Operations, BigCommerce, Akeneo PIM, Typesense, and Amazon SP-API.",
        "Collaborated with cross-functional engineering teams on integration reliability and data synchronization.",
      ],
      stack: [
        "TypeScript",
        "Node.js",
        "REST APIs",
        "Microsoft Dynamics 365 F&O",
        "BigCommerce",
        "Akeneo PIM",
        "Typesense",
        "Amazon SP-API",
      ],
    },
    {
      sourceId: "exp_457ave",
      role: "Junior Software Engineer",
      organization: "457 Ave. Inc.",
      employmentType: "Full-Time",
      period: "November 2022 – November 2023",
      verifiedFacts: [
        "Built and maintained backend services for Boom Yeah using Node.js, MySQL, and AWS S3.",
        "Integrated frontend and media capabilities using React.js, WebRTC, and FFmpeg on Forms++.",
      ],
      stack: ["Node.js", "MySQL", "AWS S3", "React.js", "WebRTC", "FFmpeg", "JavaScript"],
    },
    {
      sourceId: "exp_deped",
      role: "Teacher II",
      organization: "Department of Education — Siniloan Integrated National High School",
      employmentType: "Full-Time",
      period: "June 2017 – July 2022",
      verifiedFacts: [
        "Taught Senior High School Computer Systems Servicing, networking, foundational programming, and mathematics.",
        "Guided students on hardware troubleshooting, LAN/networking fundamentals, and structured problem solving.",
      ],
      stack: ["Computer Systems Servicing", "Networking", "Foundational Programming", "Technical Mentoring"],
    },
    {
      sourceId: "exp_water_district",
      role: "Systems Developer & Data Encoder",
      organization: "Siniloan Water District",
      employmentType: "Full-Time",
      period: "June 2012 – May 2017",
      verifiedFacts: [
        "Expanded a college thesis inventory management system into a production standalone application for municipal water district operations.",
        "Maintained operational data accuracy and inventory records using PHP, CodeIgniter, and MySQL.",
      ],
      stack: ["PHP", "CodeIgniter", "MySQL", "SQL"],
    },
  ] satisfies VerifiedExperience[],
  projects: [
    {
      sourceId: "proj_applyguard",
      name: "ApplyGuard",
      ownershipAndStage: "Personal portfolio project (Deployed on Vercel)",
      url: "https://applyguard-nu.vercel.app/demo",
      verifiedFacts: [
        "Built and deployed an AI-assisted job application tracker with SSRF-safe scraping, status history tracking, and a public /demo route.",
        "Engineered a dual-LLM pipeline (Google Gemini primary with Groq automatic fallback), Zod schema validation, and deterministic sourceId anti-hallucination auditing.",
        "Implemented Auth.js v5 GitHub OAuth allowlisting, Prisma 7 on Neon PostgreSQL, OWASP security headers, and Vitest unit tests.",
      ],
      stack: ["Next.js", "TypeScript", "Tailwind CSS", "Prisma ORM", "PostgreSQL", "Auth.js v5", "Google Gemini API", "Groq API", "Vitest"],
    },
    {
      sourceId: "proj_flowdesk",
      name: "FlowDesk",
      ownershipAndStage: "Personal portfolio project (Deployed)",
      url: "https://github.com/vincentz89/flowdesk",
      verifiedFacts: [
        "Built and deployed a full-stack service request management application with a public /demo route.",
        "Implemented GraphQL Yoga API, Airtable API integration, Auth.js v5 with GitHub OAuth allowlisting, Vitest unit/integration tests, Playwright E2E tests, and GitHub Actions CI/CD.",
      ],
      stack: [
        "Next.js",
        "TypeScript",
        "GraphQL Yoga",
        "Airtable API",
        "Auth.js v5",
        "Vitest",
        "Playwright",
        "GitHub Actions",
      ],
    },
    {
      sourceId: "proj_integration_engine",
      name: "Universal Integration Engine",
      ownershipAndStage: "Personal engineering project",
      verifiedFacts: [
        "Engineered a multi-tenant integration engine handling encrypted credentials and reliable transactional processing.",
        "Implemented PostgreSQL Outbox pattern, BullMQ background queues, and AES-256-GCM encryption.",
      ],
      stack: ["Node.js", "TypeScript", "PostgreSQL", "BullMQ", "Redis", "AES-256-GCM"],
    },
    {
      sourceId: "proj_invoice_poc",
      name: "Serverless AI Invoice Pipeline",
      ownershipAndStage: "Non-production Proof-of-Concept (MUST explicitly label as PoC, never production)",
      verifiedFacts: [
        "Built a proof-of-concept invoice extraction workflow combining n8n, Groq LLMs, OCR.space, and PostgreSQL.",
      ],
      stack: ["n8n", "Groq LLMs", "OCR.space", "PostgreSQL"],
    },
    {
      sourceId: "proj_mooe_contrib",
      name: "Web-Based MOOE Disclosure System",
      ownershipAndStage:
        "Contributor for Biñan City Senior High School – West Campus (School-owned; NOT personal project, NOT AI automation)",
      verifiedFacts: [
        "Contributed full-stack web features for school MOOE financial disclosure transparency.",
      ],
      stack: ["Next.js", "React", "Tailwind CSS", "Prisma", "Neon PostgreSQL"],
    },
    {
      sourceId: "proj_nestjs_apps",
      name: "Staycation Booking & Custom Pricing Backends",
      ownershipAndStage: "Private development projects",
      verifiedFacts: [
        "Built full-stack booking features and a standalone NestJS custom-pricing backend implementing a generic repository pattern with Prisma and PostgreSQL.",
      ],
      stack: ["Next.js", "NestJS", "Prisma", "PostgreSQL", "TypeScript"],
    },
  ] satisfies VerifiedProject[],
  verifiedSkills: [
    "TypeScript",
    "JavaScript",
    "Python",
    "PHP",
    "SQL",
    "Node.js",
    "NestJS",
    "Next.js",
    "Express.js",
    "FastAPI",
    "React",
    "GraphQL Yoga",
    "Tailwind CSS",
    "Bootstrap",
    "jQuery",
    "AJAX",
    "Fetch API",
    "PostgreSQL",
    "MySQL",
    "MongoDB",
    "Prisma ORM",
    "Redis",
    "BullMQ",
    "Docker",
    "AWS S3",
    "n8n",
    "Vitest",
    "Playwright",
    "GitHub Actions",
    "MCP Servers",
    "Structured LLM Outputs (Zod)",
    "Groq API",
    "Google Gemini API",
    "Claude Code",
    "Accounting Fundamentals",
  ],
  strictBoundaries: [
    "NEVER invent percentages, dollar amounts, user counts, or performance metrics not explicitly present in verifiedFacts.",
    "NEVER claim ownership of the Web-Based MOOE Disclosure System; always state 'contributed to' if referenced, and NEVER describe it as AI automation.",
    "NEVER claim the Serverless AI Invoice Pipeline is production-deployed; always state 'proof-of-concept'.",
    "NEVER claim experience with technologies absent from verifiedSkills; list missing job requirements transparently under honestGaps.",
  ],
} as const;

// Lookup set of valid sourceIds used by deterministic anti-hallucination audit
export const VALID_SOURCE_IDS = new Set<string>([
  ...VERIFIED_PROFILE.education.map((e) => e.sourceId),
  ...VERIFIED_PROFILE.experience.map((e) => e.sourceId),
  ...VERIFIED_PROFILE.projects.map((p) => p.sourceId),
]);