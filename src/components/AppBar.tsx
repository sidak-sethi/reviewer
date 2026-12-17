import Link from "next/link";
import type { ReactNode } from "react";

export function AppBar({ current, children }: { current: "app" | "docs"; children?: ReactNode }) {
  return (
    <header className="appbar">
      <div className="appbar-inner">
        <Link href="/" className="wordmark">
          Request Workflow
        </Link>
        <nav className="appnav" aria-label="Main">
          <Link href="/app" aria-current={current === "app" ? "page" : undefined}>
            Workspace
          </Link>
          <Link href="/docs" aria-current={current === "docs" ? "page" : undefined}>
            API docs
          </Link>
          <Link href="/">About</Link>
        </nav>
        {children}
      </div>
    </header>
  );
}
