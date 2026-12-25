import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/session";
import { AuthCard } from "@/features/auth/auth-card";
import { RegisterForm } from "@/features/auth/register-form";

export default async function RegisterPage() {
  const userId = await getCurrentUserId();
  if (userId) redirect("/vault");

  return (
    <AuthCard
      title="Create your account"
      description="Start building your vault."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="focus-ring rounded text-accent hover:text-accent-hover">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
