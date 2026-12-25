import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/features/auth/auth-card";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { findUserByResetToken } from "@/lib/password-reset";

// The address holds the reset token, so it must not be passed on to other pages.
export const metadata: Metadata = { referrer: "no-referrer" };

interface ResetPasswordPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const validToken = typeof token === "string" && (await findUserByResetToken(token)) ? token : null;

  if (!validToken) {
    return (
      <AuthCard
        title="This link doesn’t work"
        description="It has expired or was already used."
        footer={
          <Link href="/forgot-password" className="focus-ring rounded text-accent hover:text-accent-hover">
            Request a new link
          </Link>
        }
      />
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="This signs you out on every device."
      footer={
        <Link href="/login" className="focus-ring rounded text-accent hover:text-accent-hover">
          Go to sign in
        </Link>
      }
    >
      <ResetPasswordForm token={validToken} />
    </AuthCard>
  );
}
