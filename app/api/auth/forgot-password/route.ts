import { after, NextResponse } from "next/server";
import { z } from "zod";
import { createResetToken } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import { clientIpFromHeaders, consumeRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { isResetEmailConfigured, sendResetEmail } from "@/lib/reset-email";

const forgotPasswordSchema = z.object({ email: z.string().trim().toLowerCase().email() });

async function emailResetLink(email: string): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });
    if (user) await sendResetEmail(user.email, createResetToken(user));
  } catch (error) {
    console.error("Password reset email failed", error);
  }
}

export async function POST(request: Request) {
  const rateLimit = await consumeRateLimit(
    `forgot-password:${clientIpFromHeaders(request.headers)}`,
    RATE_LIMITS.forgotPassword,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  const parsed = forgotPasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  if (!isResetEmailConfigured()) {
    console.error("Password reset needs RESEND_API_KEY, and NEXTAUTH_URL when not on Vercel");
    return NextResponse.json({ error: "Password reset isn't available right now." }, { status: 503 });
  }

  // Looking up the account after responding keeps the reply, and how long it
  // takes, the same whether or not the account exists.
  after(() => emailResetLink(parsed.data.email));
  return NextResponse.json({ ok: true });
}
