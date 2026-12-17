import type { Metadata } from "next";
import Link from "next/link";
import { FlowDiagram } from "@/components/FlowDiagram";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: `Request Workflow, built by ${site.name}`,
  description:
    "A Next.js request workflow where Creators draft and submit and Reviewers decide, with every rule enforced on the server.",
};

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function Landing() {
  return (
    <div className="landing">
      <div className="l-wrap">
        <header className="l-top">
          <Link href="/" className="l-name">
            {site.name}
          </Link>
          <nav className="l-links" aria-label="Site">
            <Link href="/app">Workspace</Link>
            <Link href="/docs">API docs</Link>
            <a href={site.repoUrl} {...external}>
              GitHub
            </a>
          </nav>
        </header>

        <main>
          <section className="hero" aria-labelledby="hero-title">
            <div>
              <h1 id="hero-title">A request workflow where the server checks every step.</h1>
              <p className="hero-lede">
                I&apos;m <strong>{site.name}</strong>, and I built this as {site.builtFor}. Creators draft and submit
                requests, Reviewers approve or reject them, and the API refuses anything the rules don&apos;t allow, no
                matter what the UI sends.
              </p>
              <div className="hero-ctas">
                <Link href="/app" className="btn btn-primary">
                  Open the workspace
                </Link>
                <a href={site.resumeUrl} className="btn" {...external}>
                  View my resume
                </a>
                <a href={site.portfolioUrl} className="btn" {...external}>
                  Visit my portfolio
                </a>
              </div>
              <div className="hero-sub">
                <Link href="/docs">Read the API docs</Link>
                <a href={site.repoUrl} {...external}>
                  Browse the source on GitHub
                </a>
              </div>
            </div>

            <figure className="routing s-Approved" role="img" aria-label="An example request moving from Draft to Submitted to Approved, then stamped Approved" style={{ margin: 0 }}>
              <div className="routing-head" aria-hidden="true">
                <h2>Request routing slip</h2>
                <span>No. 0142</span>
              </div>
              <dl aria-hidden="true">
                <dt>Title</dt>
                <dd className="hand">Laptop for the new design hire</dd>
                <dt>Requested by</dt>
                <dd>Alice, Creator</dd>
              </dl>
              <ol aria-hidden="true">
                <li className="s-Draft">
                  <span className="dot" />
                  <span>
                    <strong>Draft</strong> by Alice
                  </span>
                  <span className="t">09:02</span>
                </li>
                <li className="s-Submitted">
                  <span className="dot" />
                  <span>
                    <strong>Submitted</strong> by Alice
                  </span>
                  <span className="t">09:14</span>
                </li>
                <li className="s-Approved">
                  <span className="dot" />
                  <span>
                    <strong>Approved</strong> by Riya
                  </span>
                  <span className="t">10:31</span>
                </li>
              </ol>
              <div className="routing-foot" aria-hidden="true">
                <span>Decision</span>
                <span className="stamp final-stamp">Approved</span>
              </div>
            </figure>
          </section>

          <section className="l-section" aria-labelledby="flow-heading">
            <div className="l-section-head">
              <h2 id="flow-heading">Five statuses, five allowed moves, nothing else</h2>
              <p>
                Every change is checked against one table in <code>workflow.ts</code>. The buttons in the workspace are
                built from that same table, so the screen never offers a move the server would refuse. Anything outside
                it comes back as a 409 or 403 with a structured error.
              </p>
            </div>
            <div className="flow">
              <FlowDiagram />
            </div>
            <p className="flow-caption">Approved, Rejected and Cancelled are final. Drafts stay private to their author.</p>
          </section>

          <section className="l-section" aria-labelledby="notes-heading">
            <div className="l-section-head">
              <h2 id="notes-heading">What I&apos;d look at first</h2>
              <p>
                The PRD asks for backend-enforced roles, validated input and proper status codes. These are the parts
                that show it.
              </p>
            </div>
            <div className="notes">
              <div className="note">
                <h3>Rules in one place</h3>
                <p>
                  <code>validateTransition(from, to, role)</code> answers every &ldquo;can this happen?&rdquo; question.
                  Route handlers only parse input and call the service; the service has no Next.js dependency.
                </p>
              </div>
              <div className="note">
                <h3>Every move is on the record</h3>
                <p>
                  Each request keeps an append-only history of who changed its status, from what, to what, and when.
                  Reviewers can add a reason when they reject.
                </p>
              </div>
              <div className="note">
                <h3>Refusals you can watch</h3>
                <p>
                  The workspace has a panel that fires six requests the server must refuse and shows the exact error
                  that comes back, from 400 to 409.
                </p>
              </div>
              <div className="note">
                <h3>Tested at two levels</h3>
                <p>
                  Unit tests cover the workflow, schemas and service. API tests call the route handlers directly to pin
                  the HTTP contract. CI runs typecheck, tests and a build on every push.
                </p>
              </div>
            </div>
          </section>

          <section className="l-section l-cta" aria-labelledby="cta-heading">
            <div>
              <h2 id="cta-heading">Switch between Alice, Carlos and Riya to see each role</h2>
              <p>
                The workspace starts with a few example requests. Data lives in memory, so it resets when the server
                restarts.
              </p>
            </div>
            <Link href="/app" className="btn btn-primary">
              Open the workspace
            </Link>
          </section>
        </main>

        <footer className="l-foot">
          <span>
            Built by {site.name} with Next.js App Router, TypeScript, Zod and Vitest.
            {site.email && (
              <>
                {" "}
                <a href={`mailto:${site.email}`}>{site.email}</a>
              </>
            )}
          </span>
          <span className="hero-sub" style={{ margin: 0 }}>
            <a href={site.resumeUrl} {...external}>
              Resume
            </a>
            <a href={site.portfolioUrl} {...external}>
              Portfolio
            </a>
            <a href={site.repoUrl} {...external}>
              GitHub
            </a>
          </span>
        </footer>
      </div>
    </div>
  );
}
