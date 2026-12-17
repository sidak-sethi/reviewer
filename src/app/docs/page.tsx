import type { Metadata } from "next";
import Link from "next/link";
import { AppBar } from "@/components/AppBar";
import { openApiSpec } from "@/lib/openapi";

export const metadata: Metadata = { title: "API docs – Request Workflow" };

type Spec = typeof openApiSpec;
type Schema = { type?: string; enum?: readonly string[]; minLength?: number; maxLength?: number; description?: string; $ref?: string };
type Param = { name: string; in: string; required?: boolean; description?: string; schema?: Schema };
type Operation = {
  summary: string;
  description?: string;
  parameters?: readonly (Param | { $ref: string })[];
  requestBody?: { content: { "application/json": { schema: { $ref: string } } } };
  responses: Record<string, { description: string }>;
};

const schemas = openApiSpec.components.schemas as unknown as Record<
  string,
  { properties?: Record<string, Schema>; required?: readonly string[] }
>;

function resolveParam(p: Param | { $ref: string }): Param {
  return "$ref" in p ? (openApiSpec.components.parameters.UserId as unknown as Param) : p;
}

function typeOf(s?: Schema): string {
  if (!s) return "";
  if (s.$ref) {
    const name = s.$ref.split("/").pop()!;
    const target = (openApiSpec.components.schemas as unknown as Record<string, Schema>)[name];
    return target?.enum ? target.enum.join(" | ") : name;
  }
  if (s.enum) return s.enum.join(" | ");
  const range =
    s.minLength !== undefined || s.maxLength !== undefined ? ` (${s.minLength ?? 0}-${s.maxLength ?? "∞"} chars)` : "";
  return `${s.type ?? "any"}${range}`;
}

const EXAMPLE_ERROR = `{
  "error": {
    "code": "INVALID_TRANSITION",
    "message": "Cannot move from Approved to Cancelled: Approved is a final status.",
    "details": { "from": "Approved", "to": "Cancelled", "role": "Creator" }
  }
}`;

export default function Docs() {
  const paths = openApiSpec.paths as unknown as Spec["paths"] & Record<string, Record<string, Operation>>;

  return (
    <>
      <AppBar current="docs" />
      <main className="docs">
        <header>
          <h1 style={{ fontSize: "2.4rem" }}>API reference</h1>
          <p>{openApiSpec.info.description}</p>
          <p>
            Every response is JSON: <code>{"{ data }"}</code> on success and{" "}
            <code>{"{ error: { code, message, details? } }"}</code> on failure.
          </p>
          <div className="hero-sub">
            <a href="/api/openapi.json">Download the OpenAPI 3.1 file</a>
            <Link href="/app">Try it in the workspace</Link>
          </div>
        </header>

        {Object.entries(paths).map(([path, ops]) =>
          Object.entries(ops as Record<string, Operation>).map(([method, op]) => {
            const params = (op.parameters ?? []).map(resolveParam);
            const bodyRef = op.requestBody?.content["application/json"].schema.$ref;
            const body = bodyRef ? schemas[bodyRef.split("/").pop()!] : undefined;
            return (
              <section className="endpoint" key={`${method} ${path}`} id={`${method}-${path.replace(/\W+/g, "-")}`}>
                <div className="endpoint-head">
                  <span className={`method ${method}`}>{method.toUpperCase()}</span>
                  <span className="endpoint-path">{path}</span>
                  <span className="endpoint-summary">{op.summary}</span>
                </div>
                <div className="endpoint-body">
                  {op.description && <p>{op.description}</p>}

                  {params.length > 0 && (
                    <div>
                      <h4>Parameters</h4>
                      <table className="kv">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>In</th>
                            <th>Type</th>
                            <th>Required</th>
                          </tr>
                        </thead>
                        <tbody>
                          {params.map((p) => (
                            <tr key={p.name}>
                              <td>{p.name}</td>
                              <td>{p.in}</td>
                              <td>{typeOf(p.schema)}</td>
                              <td>{p.required ? "Yes" : "No"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {body?.properties && (
                    <div>
                      <h4>JSON body</h4>
                      <table className="kv">
                        <thead>
                          <tr>
                            <th>Field</th>
                            <th>Type</th>
                            <th>Required</th>
                            <th>Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(body.properties).map(([name, s]) => (
                            <tr key={name}>
                              <td>{name}</td>
                              <td>{typeOf(s)}</td>
                              <td>{body.required?.includes(name) ? "Yes" : "No"}</td>
                              <td>{s.description ?? ""}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div>
                    <h4>Responses</h4>
                    <table className="kv responses">
                      <tbody>
                        {Object.entries(op.responses).map(([code, r]) => (
                          <tr key={code}>
                            <td>
                              <span className={`code-status c${code[0]}`}>{code}</span>
                            </td>
                            <td>{r.description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            );
          })
        )}

        <section className="docs-block">
          <h2>Error shape</h2>
          <p style={{ color: "var(--ink-soft)", marginTop: 8 }}>
            Validation errors put a list of <code>{"{ field, message }"}</code> in <code>details</code>. Workflow errors
            put the attempted move there.
          </p>
          <pre>{EXAMPLE_ERROR}</pre>
        </section>
      </main>
    </>
  );
}
