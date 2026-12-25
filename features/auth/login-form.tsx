"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { TOO_MANY_LOGIN_ATTEMPTS } from "@/lib/auth-errors";
import { loadAuthClient, preloadAuthClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { emailError } from "@/features/auth/validation";

interface FieldErrors {
  email?: string;
  password?: string;
}

function validate(email: string, password: string): FieldErrors {
  return { email: emailError(email), password: password ? undefined : "Enter your password." };
}

interface LoginFormProps {
  // Where to go once signed in. app/login/page.tsx has already checked it's
  // a path on this site.
  redirectTo?: string;
}

export function LoginForm({ redirectTo = "/vault" }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const errors = validate(email, password);
    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setSubmitting(true);

    // Loading the client, or signIn's own request, throws on a network
    // failure rather than resolving with an error, which would leave the
    // button stuck.
    const result = await loadAuthClient()
      .then(({ signIn }) => signIn("credentials", { email, password, redirect: false }))
      .catch(() => null);

    if (!result) {
      setError("Couldn't reach the server. Check your connection and try again.");
      setSubmitting(false);
      return;
    }

    if (result.error) {
      setError(
        result.error === TOO_MANY_LOGIN_ATTEMPTS
          ? "Too many sign-in attempts. Wait a few minutes and try again."
          : "Incorrect email or password.",
      );
      setSubmitting(false);
      return;
    }

    // push alone is enough: this is a brand-new pathname, so the App
    // Router always fetches it fresh (with the session cookie signIn just
    // set), not from a stale cache. A trailing router.refresh() here used
    // to fire a second, redundant RSC request for the same destination,
    // doubling the server round trip (and its DB queries) on every login.
    router.push(redirectTo);
  }

  return (
    <form
      onSubmit={handleSubmit}
      onFocus={preloadAuthClient}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormField
        label="Email"
        error={fieldErrors.email}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
        }}
      />

      <FormField
        label="Password"
        error={fieldErrors.password}
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          if (fieldErrors.password) {
            setFieldErrors((current) => ({ ...current, password: undefined }));
          }
        }}
      />

      <Link
        href="/forgot-password"
        className="focus-ring self-end rounded text-sm text-accent hover:text-accent-hover"
      >
        Forgot password?
      </Link>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <Button type="submit" disabled={submitting} className="mt-2">
        {submitting ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
