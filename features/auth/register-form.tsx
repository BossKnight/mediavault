"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadAuthClient, preloadAuthClient } from "@/lib/auth-client";

interface FieldErrors {
  email?: string;
  password?: string;
}

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim()) {
    errors.email = "Enter your email.";
  } else if (!/\S+@\S+\.\S+/.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!password) {
    errors.password = "Enter a password.";
  } else if (password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  return errors;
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
  const emailErrorId = useId();
  const passwordErrorId = useId();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const errors = validate(email, password);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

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
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-surface-foreground">Name (optional)</span>
        <Input
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-surface-foreground">Email</span>
        <Input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
          }}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? emailErrorId : undefined}
        />
        {fieldErrors.email && (
          <p id={emailErrorId} role="alert" className="text-xs text-danger">
            {fieldErrors.email}
          </p>
        )}
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-surface-foreground">Password</span>
        <Input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (fieldErrors.password) {
              setFieldErrors((current) => ({ ...current, password: undefined }));
            }
          }}
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
        />
        {fieldErrors.password ? (
          <p id={passwordErrorId} role="alert" className="text-xs text-danger">
            {fieldErrors.password}
          </p>
        ) : (
          <span className="text-xs text-muted-foreground">At least 8 characters.</span>
        )}
      </label>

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
