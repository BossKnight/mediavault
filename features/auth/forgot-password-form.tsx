"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { postForError } from "@/features/auth/post-for-error";
import { emailError } from "@/features/auth/validation";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const invalid = emailError(email);
    setFieldError(invalid);
    if (invalid) return;

    setSubmitting(true);
    const failure = await postForError("/api/auth/forgot-password", { email }, "Couldn't send the link. Try again.");
    setSubmitting(false);
    setError(failure);
    setSent(!failure);
  }

  if (sent) {
    return (
      <p role="status" className="text-sm text-surface-foreground">
        If an account uses that email, a reset link is on its way. It expires in 30 minutes. Check your
        spam folder if you don&rsquo;t see it.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        error={fieldError}
        onChange={(event) => {
          setEmail(event.target.value);
          setFieldError(undefined);
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={submitting} className="mt-2">
        {submitting ? "Sending link..." : "Send reset link"}
      </Button>
    </form>
  );
}
