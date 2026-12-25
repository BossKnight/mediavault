import { NextResponse } from "next/server";
import { z } from "zod";
import { passwordSchema } from "@/lib/password";
import { resetPassword } from "@/lib/password-reset";
import { clientIpFromHeaders, consumeRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

const resetPasswordSchema = z.object({ token: z.string().min(1).max(1000), password: passwordSchema });

export async function POST(request: Request) {
  const rateLimit = await consumeRateLimit(
    `reset-password:${clientIpFromHeaders(request.headers)}`,
    RATE_LIMITS.resetPassword,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  const parsed = resetPasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  const changed = await resetPassword(parsed.data.token, parsed.data.password);
  if (!changed) {
    return NextResponse.json(
      { error: "This link has expired or was already used. Request a new one." },
      { status: 410 },
    );
  }
  return NextResponse.json({ ok: true });
}
