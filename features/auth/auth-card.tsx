import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";

interface AuthCardProps {
  title: string;
  description: string;
  footer: ReactNode;
  children?: ReactNode;
}

export function AuthCard({ title, description, footer, children }: AuthCardProps) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-card border border-border bg-surface p-8">
        <div className="mb-6 flex items-center gap-2">
          <Logo className="h-6 w-6" />
          <span className="text-sm font-semibold tracking-tight text-surface-foreground">
            MediaVault
          </span>
        </div>
        <h1 className="text-xl font-semibold text-surface-foreground">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        {children && <div className="mt-6">{children}</div>}
        <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
      </div>
    </main>
  );
}
