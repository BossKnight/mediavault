import Link from "next/link";
import { Menu } from "@/components/ui/theme-icons";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { ThemeToggle } from "@/features/navigation/theme-toggle";

const MENU_ID = "account-menu";

/** What a phone's top bar has no room for. The browser's own popover closes it on Escape or a tap outside. */
export function AccountMenu() {
  return (
    <div className="sm:hidden">
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-label="Menu"
        className="focus-ring flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:text-foreground"
      >
        <Menu className="h-5 w-5" />
      </button>
      <div
        id={MENU_ID}
        popover="auto"
        className="absolute inset-auto right-4 top-16 m-0 w-52 rounded-card border border-border bg-surface p-2 text-surface-foreground shadow-2xl sm:hidden"
      >
        <Link
          href="/changelog"
          prefetch={false}
          className="focus-ring flex h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-surface-raised"
        >
          What’s new
        </Link>
        <ThemeToggle isMenuItem />
        <SignOutButton isMenuItem />
      </div>
    </div>
  );
}
