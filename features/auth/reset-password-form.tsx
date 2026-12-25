"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { postForError } from "@/features/auth/post-for-error";
import { newPasswordError } from "@/features/auth/validation";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [changed, setChanged] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const invalid = newPasswordError(password);
    setFieldError(invalid);
    if (invalid) return;

    setSubmitting(true);
    const failure = await postForError(
      "/api/auth/reset-password",
      { token, password },
      "Couldn't change your password. Try again.",
    );
    setSubmitting(false);
    setError(failure);
    setChanged(!failure);
  }

  if (changed) {
    return (
      <p role="status" className="text-sm text-surface-foreground">
        Your password is changed, and every device is signed out. Sign in with the new one.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <FormField
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        value={password}
        error={fieldError}
        onChange={(event) => {
          setPassword(event.target.value);
          setFieldError(undefined);
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={submitting} className="mt-2">
        {submitting ? "Saving..." : "Save new password"}
      </Button>
    </form>
  );
}
