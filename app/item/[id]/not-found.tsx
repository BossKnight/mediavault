import Link from "next/link";

export default function ItemNotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <h1 className="text-xl font-semibold text-foreground">Item not found</h1>
      <p className="text-sm text-muted-foreground">
        It isn&rsquo;t in your vault or wishlist. It may have been removed.
      </p>
      <Link href="/vault" className="focus-ring rounded font-medium text-accent hover:text-accent-hover">
        Go to your vault
      </Link>
    </main>
  );
}
