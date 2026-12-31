// File: src/app/api/auth/[...nextauth]/route.ts
import { handlers } from "@/auth";

// Exposes Auth.js OAuth GET and POST handlers
export const { GET, POST } = handlers;