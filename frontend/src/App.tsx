import { useRef, useState } from "react";
import "./App.css";

const API: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

type RootCause = { cause: string; confidence: number; evidence: string[] };
type Report = { summary: string; root_causes: RootCause[]; recommended_action: string };
type Ticket = { title: string; owner: string; details: string };

type AgentEvent =
  | { type: "tool_call"; step: number; name: string; args: Record<string, unknown> }
  | { type: "tool_result"; step: number; result: string; flagged: boolean }
  | { type: "report"; data: Report }
  | { type: "approval_required"; name: string; args: Ticket }
  | { type: "error"; message: string };

type Step = { name: string; args: Record<string, unknown>; result?: string; flagged?: boolean };
type Status = "idle" | "running" | "done" | "error" | "stopped";
type Outcome = { tone: "ok" | "muted" | "bad"; text: string };

const LABELS: Record<string, string> = {
  compare_periods: "Compare revenue across periods",
  breakdown_by: "Break the drop down",
  check_inventory: "Check stock levels",
  get_promotions: "Look up promotions",
};

const EXAMPLES = [
  "Why did revenue drop last week?",
  "Which region is hurting sales the most?",
  "Is a stockout behind the decline?",
];

const clean = (r: string) => r.replace(/<\/?tool_data>/g, "").trim();
const preview = (r: string) => {
  const t = clean(r).replace(/\s+/g, " ");
  return t.length > 110 ? t.slice(0, 110) + "…" : t;
};
const fmtArgs = (a: Record<string, unknown>) =>
  Object.entries(a).map(([k, v]) => `${k}: ${String(v)}`).join(", ");

export default function App() {
  const [question, setQuestion] = useState("Why did revenue drop last week?");
  const [steps, setSteps] = useState<Step[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [report, setReport] = useState<Report | null>(null);
  const [pending, setPending] = useState<Ticket | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  function handle(ev: AgentEvent) {
    if (ev.type === "tool_call") {
      setSteps((p) => [...p, { name: ev.name, args: ev.args }]);
    } else if (ev.type === "tool_result") {
      setSteps((p) =>
        p.map((s, i) => (i === p.length - 1 ? { ...s, result: ev.result, flagged: ev.flagged } : s))
      );
    } else if (ev.type === "report") {
      setReport(ev.data);
    } else if (ev.type === "approval_required") {
      setPending(ev.args);
    } else if (ev.type === "error") {
      setErrorMsg(ev.message);
      setStatus("error");
    }
  }

  async function run() {
    setSteps([]);
    setReport(null);
    setPending(null);
    setOutcome(null);
    setErrorMsg("");
    setStatus("running");
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch(`${API}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) throw new Error(`Server returned ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          if (!chunk.startsWith("data: ")) continue;
          handle(JSON.parse(chunk.slice(6)) as AgentEvent);
        }
      }
      setStatus((s) => (s === "running" ? "done" : s));
    } catch (e) {
      if (ctrl.signal.aborted) setStatus("stopped");
      else {
        setErrorMsg(e instanceof Error ? e.message : "The request failed.");
        setStatus("error");
      }
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function createTicket() {
    if (!pending) return;
    try {
      const res = await fetch(`${API}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pending),
      });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const data = await res.json();
      setOutcome({ tone: "ok", text: `Ticket ${data.ticket_id} created and assigned to ${data.owner}.` });
      setPending(null);
    } catch (e) {
      setOutcome({
        tone: "bad",
        text: `The ticket was not created: ${e instanceof Error ? e.message : "request failed"}. Try again.`,
      });
    }
  }

  function reject() {
    setPending(null);
    setOutcome({ tone: "muted", text: "Rejected. No ticket was created." });
  }

  const running = status === "running";
  const n = steps.length;
  const statusText: Record<Status, string> = {
    idle: "Ready",
    running: `Working · ${n} tool call${n === 1 ? "" : "s"}`,
    done: "Finished",
    error: "Failed",
    stopped: "Stopped",
  };

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <span className="mark" aria-hidden="true" />
          KPI Drop Investigator
        </div>
        <span className={`state state-${status}`} role="status">
          <span className="dot" aria-hidden="true" />
          {statusText[status]}
        </span>
      </header>

      <section className="ask">
        <h1>Why did the number fall?</h1>
        <p className="lede">
          The agent tests the likely causes with real tools, shows every step, and asks before it
          acts.
        </p>

        <div className="askbar">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !running && question.trim() && run()}
            disabled={running}
            placeholder="Ask about a metric drop"
            aria-label="Your question"
          />
          {running ? (
            <button className="btn btn-stop" onClick={stop}>Stop</button>
          ) : (
            <button className="btn btn-primary" onClick={run} disabled={!question.trim()}>
              Investigate
            </button>
          )}
        </div>

        <div className="chips">
          {EXAMPLES.map((ex) => (
            <button key={ex} className="chip" disabled={running} onClick={() => setQuestion(ex)}>
              {ex}
            </button>
          ))}
        </div>
      </section>

      {status === "error" && (
        <div className="alert alert-bad" role="alert">
          <div>
            <strong>The investigation failed.</strong>
            <span>{errorMsg}</span>
          </div>
          <button className="btn btn-ghost" onClick={run}>Retry</button>
        </div>
      )}
      {status === "stopped" && (
        <div className="alert alert-muted">
          Stopped. The steps completed so far are kept below.
        </div>
      )}

      <main className="grid">
        <section className="log" aria-label="Investigation log">
          <h2>Investigation</h2>
          {n === 0 ? (
            <p className="empty">
              {running ? "Planning the first step…" : "Each tool the agent uses will appear here, in order."}
            </p>
          ) : (
            <ol className="steps">
              {steps.map((s, i) => {
                const waiting = s.result === undefined;
                return (
                  <li key={i} className={`step${waiting ? " waiting" : ""}${s.flagged ? " flagged" : ""}`}>
                    <span className="num" aria-hidden="true">{i + 1}</span>
                    <div className="stepbody">
                      <div className="steptitle">{LABELS[s.name] ?? s.name}</div>
                      <code className="args">{s.name}({fmtArgs(s.args)})</code>
                      {s.flagged && (
                        <p className="flagnote">
                          Hidden instructions were found in this data and removed before the agent saw them.
                        </p>
                      )}
                      {waiting ? (
                        <p className="running-note">Running…</p>
                      ) : (
                        <details>
                          <summary>{preview(s.result as string)}</summary>
                          <pre>{clean(s.result as string)}</pre>
                        </details>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section className="sheet" aria-label="Findings">
          <h2>Findings</h2>

          {!report && !pending && !outcome && (
            <p className="empty">
              {running
                ? "Gathering evidence…"
                : "Ranked causes and a drafted ticket will appear here."}
            </p>
          )}

          {report && (
            <div className="report">
              <p className="summary">{report.summary}</p>

              {report.root_causes.map((rc, i) => (
                <article key={i} className="cause">
                  <div className="causehead">
                    <h3>{rc.cause}</h3>
                    <span className="pct">{Math.round(rc.confidence * 100)}%</span>
                  </div>
                  <div
                    className="meter"
                    role="img"
                    aria-label={`Confidence ${Math.round(rc.confidence * 100)} percent`}
                  >
                    <span style={{ width: `${Math.round(rc.confidence * 100)}%` }} />
                  </div>
                  <ul className="evidence">
                    {rc.evidence.map((e, j) => (
                      <li key={j}>{e}</li>
                    ))}
                  </ul>
                </article>
              ))}

              <div className="reco">
                <span className="recolabel">Recommended action</span>
                <p>{report.recommended_action}</p>
              </div>
            </div>
          )}

          {pending && (
            <div className="approval">
              <h3>Needs your approval</h3>
              <p className="hint">The agent drafted this ticket. Nothing is created until you approve it.</p>
              <dl>
                <dt>Title</dt>
                <dd>{pending.title}</dd>
                <dt>Owner</dt>
                <dd>{pending.owner}</dd>
                <dt>Details</dt>
                <dd>{pending.details}</dd>
              </dl>
              <div className="actions">
                <button className="btn btn-primary" onClick={createTicket}>Create ticket</button>
                <button className="btn btn-ghost" onClick={reject}>Reject</button>
              </div>
            </div>
          )}

          {outcome && <div className={`outcome outcome-${outcome.tone}`}>{outcome.text}</div>}
        </section>
      </main>
    </div>
  );
}