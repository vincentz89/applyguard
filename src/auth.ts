import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

const isProd = process.env.NODE_ENV === "production";

// Stateless JWT Auth.js v5 config locked to owner GitHub login with an isolated cookie name
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  cookies: {
    sessionToken: {
      // Prevents JWTSessionError caused by leftover cookies from other localhost:3000 apps
      name: isProd ? "__Secure-applyguard.session-token" : "applyguard.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProd,
      },
    },
  },
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    }),
  ],
  callbacks: {
    // Rejects any GitHub user whose login does not match ALLOWED_GITHUB_LOGIN
    async signIn({ profile }) {
      const allowed = process.env.ALLOWED_GITHUB_LOGIN?.trim().toLowerCase();
      const login = (profile as { login?: string } | undefined)?.login?.trim().toLowerCase();
      if (!allowed || !login) return false;
      return login === allowed;
    },
    // Stores GitHub login inside encrypted JWT
    async jwt({ token, profile }) {
      if (profile && "login" in profile) {
        token.githubLogin = String(profile.login);
      }
      return token;
    },
    // Exposes owner login on session object for UI and API guards
    async session({ session, token }) {
      if (session.user && token.githubLogin) {
        (session.user as { githubLogin?: string }).githubLogin = String(token.githubLogin);
      }
      return session;
    },
  },
});
