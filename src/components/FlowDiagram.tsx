/** The workflow as a diagram. Colors match the status inks used in the app. */
const NODE_W = 132;
const NODE_H = 46;

const nodes = [
  { id: "Draft", x: 24, y: 104, ink: "var(--draft)", wash: "var(--draft-wash)" },
  { id: "Submitted", x: 300, y: 104, ink: "var(--submitted)", wash: "var(--submitted-wash)" },
  { id: "Approved", x: 664, y: 16, ink: "var(--approved)", wash: "var(--approved-wash)", final: true },
  { id: "Rejected", x: 664, y: 104, ink: "var(--rejected)", wash: "var(--rejected-wash)", final: true },
  { id: "Cancelled", x: 664, y: 206, ink: "var(--cancelled)", wash: "var(--cancelled-wash)", final: true },
] as const;

// Right-angle connectors, like lines on a printed form.
const edges = [
  { d: "M156 127 H292", label: "Creator submits", lx: 224, ly: 117 },
  { d: "M432 116 H500 V39 H656", label: "Reviewer approves", lx: 580, ly: 29 },
  { d: "M432 127 H656", label: "Reviewer rejects", lx: 580, ly: 117 },
  { d: "M432 138 H500 V218 H656", label: "Creator cancels", lx: 580, ly: 208 },
  { d: "M90 150 V240 H656", label: "Creator cancels", lx: 300, ly: 230 },
] as const;

export function FlowDiagram() {
  return (
    <svg
      viewBox="0 0 820 262"
      role="img"
      aria-labelledby="flow-title flow-desc"
      style={{ fontFamily: "var(--body)" }}
    >
      <title id="flow-title">Request status workflow</title>
      <desc id="flow-desc">
        A Creator submits a Draft. A Reviewer approves or rejects a Submitted request. A Creator can cancel a Draft or a
        Submitted request. Approved, Rejected and Cancelled are final.
      </desc>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="var(--ink-soft)" />
        </marker>
      </defs>

      {edges.map((e, i) => (
        <g key={i}>
          <path d={e.d} fill="none" stroke="var(--ink-soft)" strokeWidth="1.6" strokeLinejoin="round" markerEnd="url(#arrow)" />
          <text
            x={e.lx}
            y={e.ly}
            textAnchor="middle"
            fontSize="12.5"
            fill="var(--ink-soft)"
            stroke="var(--sheet)"
            strokeWidth="5"
            paintOrder="stroke"
          >
            {e.label}
          </text>
        </g>
      ))}

      {nodes.map((n) => (
        <g key={n.id}>
          <rect x={n.x} y={n.y} width={NODE_W} height={NODE_H} rx="5" fill={n.wash} stroke={n.ink} strokeWidth="2" />
          {"final" in n && (
            <rect
              x={n.x + 4}
              y={n.y + 4}
              width={NODE_W - 8}
              height={NODE_H - 8}
              rx="3"
              fill="none"
              stroke={n.ink}
              strokeWidth="1"
            />
          )}
          <text
            x={n.x + NODE_W / 2}
            y={n.y + NODE_H / 2 + 6}
            textAnchor="middle"
            fontSize="17"
            fontWeight="750"
            fill={n.ink}
            style={{ fontFamily: "var(--display)", fontStretch: "80%" }}
          >
            {n.id}
          </text>
        </g>
      ))}
    </svg>
  );
}
