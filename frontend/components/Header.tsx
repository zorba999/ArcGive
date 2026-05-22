import Link from "next/link";
import { Logo } from "./Logo";
import { ConnectButton } from "./ConnectButton";
import { ThemeToggle } from "./ThemeToggle";
import { BlockHeight } from "./BlockHeight";

export function Header() {
  return (
    <header className="border-b border-[var(--rule)] sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur">
      <div className="container-edit flex items-center justify-between py-3 gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <Logo size={26} />
          <span className="font-serif text-[1.35rem] leading-none tracking-tight">
            ArcGive
          </span>
          <span className="hidden md:inline-block label-eyebrow pl-2 ml-1 border-l border-[var(--rule-dim)] opacity-70">
            Vol. I · 2026
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 label-eyebrow">
          <Link href="/" className="hover:text-[var(--slug)] transition">Browse</Link>
          <Link href="/new" className="hover:text-[var(--slug)] transition">Publish</Link>
          <Link href="/me" className="hover:text-[var(--slug)] transition">Dashboard</Link>
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex"><BlockHeight /></div>
          <ThemeToggle />
          <ConnectButton />
        </div>
      </div>
    </header>
  );
}
