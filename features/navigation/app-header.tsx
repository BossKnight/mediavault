import { Logo } from "@/components/ui/logo";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { AccountMenu } from "@/features/navigation/account-menu";
import { HeaderNav, type HeaderNavProps } from "@/features/navigation/header-nav";
import { ThemeToggle } from "@/features/navigation/theme-toggle";

/**
 * Shared top bar for every signed-in page: logo, section nav, theme and sign out.
 * Rendered on the server, which keeps its markup out of the page's JavaScript.
 */
export function AppHeader({ section }: HeaderNavProps) {
  return (
    <div className="mb-5 flex items-center justify-between gap-x-4 sm:mb-8">
      <div className="flex items-center gap-x-3 sm:gap-x-6">
        <div className="flex items-center gap-2">
          <Logo className="h-7 w-7" />
          <span className="text-sm font-semibold tracking-tight text-foreground">MediaVault</span>
        </div>
        <HeaderNav section={section} />
      </div>
      <div className="hidden shrink-0 items-center gap-2 sm:flex">
        <ThemeToggle />
        <SignOutButton />
      </div>
      <AccountMenu />
    </div>
  );
}
