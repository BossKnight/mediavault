import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    passwordFingerprint: string;
  }

  interface Session {
    user: {
      id: string;
      // Missing on sessions that began before fingerprints existed.
      passwordFingerprint?: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    passwordFingerprint?: string;
  }
}
