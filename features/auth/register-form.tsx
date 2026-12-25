"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { emailError, newPasswordError } from "@/features/auth/validation";
import { loadAuthClient, preloadAuthClient } from "@/lib/auth-client";

interface FieldErrors {
  email?: string;
  password?: string;
}

function validate(email: string, password: string): FieldErrors {
  return { email: emailError(email), password: newPasswordError(password) };
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when the account was created but automatic sign-in didn't work. Not
  // an error: the account exists, so it's styled as information.
  const [accountCreated, setAccountCreated] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const errors = validate(email, password);
    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || undefined, email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error ?? "Couldn't create your account.");
        setSubmitting(false);
        return;
      }
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setSubmitting(false);
      return;
    }

    // The account exists at this point, so any sign-in failure (including a
    // network error) means "sign in manually", not "try registering again".
    const result = await loadAuthClient()
      .then(({ signIn }) => signIn("credentials", { email, password, redirect: false }))
      .catch(() => null);
    if (!result || result.error) {
      setAccountCreated(true);
      setSubmitting(false);
      return;
    }

    // push alone is enough: see the matching comment in login-form.tsx.
    router.push("/vault");
  }

  return (
    <form
      onSubmit={handleSubmit}
      onFocus={preloadAuthClient}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormField
        label="Name (optional)"
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />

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
        hint="At least 8 characters."
        error={fieldErrors.password}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          if (fieldErrors.password) {
            setFieldErrors((current) => ({ ...current, password: undefined }));
          }
        }}
      />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {accountCreated && (
        <p role="status" className="text-sm text-surface-foreground">
          Your account is ready.{" "}
          <Link href="/login" className="focus-ring rounded font-medium text-accent underline underline-offset-2">
            Sign in to continue
          </Link>
        </p>
      )}

      <Button type="submit" disabled={submitting} className="mt-2">
        {submitting ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
