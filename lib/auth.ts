import { cookies } from "next/headers";
import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { createDeviceCookie, DEVICE_COOKIE } from "@/lib/known-device";
import { PLACEHOLDER_HASH, passwordFingerprint } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { TOO_MANY_LOGIN_ATTEMPTS } from "@/lib/auth-errors";
import { clientIpFromHeaders } from "@/lib/rate-limit";
import { isSignInAllowed } from "@/lib/sign-in-limits";

export const authOptions: AuthOptions = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        // Lowercased once, so the limit, the cookie and the lookup all mean the same account.
        const email = credentials.email.toLowerCase();
        const cookieStore = await cookies();
        const allowed = await isSignInAllowed({
          email,
          clientIp: clientIpFromHeaders(req.headers ?? {}),
          deviceCookie: cookieStore.get(DEVICE_COOKIE)?.value,
        });
        // NextAuth surfaces a thrown error's message to the client as
        // `signIn(...).error`, which the login form maps to its own copy.
        if (!allowed) throw new Error(TOO_MANY_LOGIN_ATTEMPTS);

        const user = await prisma.user.findUnique({ where: { email } });
        // Compared even without an account, so every failed sign-in takes as long.
        const isValid = await bcrypt.compare(
          credentials.password,
          user?.passwordHash ?? PLACEHOLDER_HASH,
        );
        if (!user || !isValid) return null;

        // Set only after a correct password, since that is what makes a browser known.
        cookieStore.set(createDeviceCookie(email));

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          passwordFingerprint: passwordFingerprint(user.passwordHash),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.passwordFingerprint = user.passwordFingerprint;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.passwordFingerprint = token.passwordFingerprint;
      }
      return session;
    },
  },
};
