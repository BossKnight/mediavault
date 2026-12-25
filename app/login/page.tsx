import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/session";
import { safeNextPath } from "@/lib/next-path";
import { AuthCard } from "@/features/auth/auth-card";
import { LoginForm } from "@/features/auth/login-form";

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  // Where to land after signing in, e.g. back on the wishlist after a
  // session expired there.
  const { next } = await searchParams;
  const redirectTo = safeNextPath(Array.isArray(next) ? next[0] : next);

  const userId = await getCurrentUserId();
  if (userId) redirect(redirectTo);

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to your vault."
      footer={
        <>
          Don&rsquo;t have an account?{" "}
          <Link href="/register" className="focus-ring rounded text-accent hover:text-accent-hover">
            Create one
          </Link>
        </>
      }
    >
      <LoginForm redirectTo={redirectTo} />
    </AuthCard>
  );
}
