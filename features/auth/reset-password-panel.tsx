"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { AuthCard } from "@/features/auth/auth-card";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { readResetToken } from "@/lib/reset-link";

const linkClass = "focus-ring rounded text-accent hover:text-accent-hover";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** Reads the emailed link's token, which only the browser can see, and asks for a new password. */
export function ResetPasswordPanel() {
  // Undefined on the server and while the page starts, so a good link never flashes the error.
  const token = useSyncExternalStore(
    subscribe,
    () => readResetToken(window.location.hash),
    () => undefined,
  );

  if (token === null) {
    return (
      <AuthCard
        title="This link doesn’t work"
        description="It’s incomplete or out of date."
        footer={
          <Link href="/forgot-password" className={linkClass}>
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
        <>
          <Link href="/login" className={linkClass}>
            Go to sign in
          </Link>
          {" · "}
          <Link href="/forgot-password" className={linkClass}>
            Request a new link
          </Link>
        </>
      }
    >
      {/* A second link opened in the same tab starts the form again. */}
      {token && <ResetPasswordForm key={token} token={token} />}
    </AuthCard>
  );
}
