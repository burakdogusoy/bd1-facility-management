import { useEffect, useState } from "react";
import { ArrowLeft, Building2, ClipboardCheck, ShieldCheck, Wrench } from "lucide-react";

type Facility = {
  name: string;
  employees: number;
  tasks: number;
  completed_tasks: number;
  open_faults: number;
  checkpoints: number;
};

type Task = { facility: string; title: string; status: string };
type Fault = { facility: string; title: string; priority: string; status: string };

type DemoData = {
  mode: "read_only";
  synthetic: true;
  facilities: Facility[];
  tasks: Task[];
  faults: Fault[];
};

const statusLabels: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  done: "Completed",
  resolved: "Resolved",
};

function metric(value: number, label: string) {
  return (
    <div className="card" style={{ textAlign: "center", padding: 18 }}>
      <strong style={{ display: "block", fontSize: 28, color: "var(--primary)" }}>
        {value}
      </strong>
      <span className="muted">{label}</span>
    </div>
  );
}

export default function DemoPreview() {
  const [data, setData] = useState<DemoData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch("/api/demo/overview", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) throw new Error("Demo endpoint unavailable");
        const result = (await response.json()) as DemoData;
        if (result.mode !== "read_only" || result.synthetic !== true)
          throw new Error("Unexpected demo data");
        setData(result);
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error ? reason.message : "Could not load demo data"
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  const total = (field: keyof Facility) =>
    data?.facilities.reduce((sum, facility) => {
      const value = facility[field];
      return sum + (typeof value === "number" ? value : 0);
    }, 0) ?? 0;

  return (
    <main style={{ maxWidth: 1180, padding: "28px 20px 60px", margin: "0 auto" }}>
      <header style={{ marginBottom: 28 }}>
        <a
          href="/"
          className="btn btn-secondary"
          style={{ display: "inline-flex", marginBottom: 22 }}
        >
          <ArrowLeft size={17} /> Back to sign in
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <img
            src="/logo.png"
            alt="BD1"
            width={68}
            height={68}
            style={{ objectFit: "contain", borderRadius: 10 }}
          />
          <div>
            <h1 style={{ color: "var(--primary)", marginBottom: 5 }}>
              BD1 Facility Management
            </h1>
            <p className="muted" style={{ margin: 0 }}>
              Public showcase · Synthetic data · Read-only access
            </p>
          </div>
        </div>
      </header>

      <section
        className="card"
        style={{ padding: 22, marginBottom: 22 }}
        aria-label="Demo explanation"
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
          <ShieldCheck size={22} color="var(--primary)" />
          <h2 style={{ margin: 0 }}>Safe public preview</h2>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Explore a sample of facility operations without a login. All records shown here
          are fictional and no changes can be made in this view. Administrative and
          employee workflows require a separate authenticated account.
        </p>
      </section>

      {loading && <div className="card" role="status">Loading demo data...</div>}
      {error && (
        <div className="card" role="alert">
          Demo data is currently unavailable ({error}). Please try again later.
        </div>
      )}

      {data && (
        <>
          <section aria-label="Demo metrics" style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: 14,
            marginBottom: 24,
          }}>
            {metric(data.facilities.length, "Demo facilities")}
            {metric(total("employees"), "Employees")}
            {metric(total("tasks"), "Tasks")}
            {metric(total("completed_tasks"), "Completed tasks")}
            {metric(total("open_faults"), "Open faults")}
            {metric(total("checkpoints"), "QR checkpoints")}
          </section>

          <section style={{ marginBottom: 28 }}>
            <h2><Building2 size={20} style={{ verticalAlign: "middle" }} /> Facilities</h2>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 14,
            }}>
              {data.facilities.map((facility) => (
                <article key={facility.name} className="card" style={{ padding: 20 }}>
                  <h3>{facility.name}</h3>
                  <p className="muted" style={{ marginBottom: 0 }}>
                    {facility.employees} employees · {facility.tasks} tasks
                    <br />
                    {facility.checkpoints} QR checkpoints · {facility.open_faults} open faults
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section style={{ marginBottom: 28 }}>
            <h2><ClipboardCheck size={20} style={{ verticalAlign: "middle" }} /> Sample tasks</h2>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: "grid", gap: 12 }}>
                {data.tasks.map((task, index) => (
                  <div
                    key={index}
                    style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap",
                      borderBottom: "1px solid var(--border)", paddingBottom: 10 }}
                  >
                    <div>
                      <strong>{task.title}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>{task.facility}</div>
                    </div>
                    <span className="muted">{statusLabels[task.status] || task.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section>
            <h2><Wrench size={20} style={{ verticalAlign: "middle" }} /> Sample faults</h2>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: "grid", gap: 12 }}>
                {data.faults.map((fault, index) => (
                  <div
                    key={index}
                    style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap",
                      borderBottom: "1px solid var(--border)", paddingBottom: 10 }}
                  >
                    <div>
                      <strong>{fault.title}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>{fault.facility}</div>
                    </div>
                    <span className="muted">
                      {fault.priority} · {statusLabels[fault.status] || fault.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      <footer style={{ textAlign: "center", marginTop: 36 }} className="muted">
        BD1 · An open-source project by Burak Doğusoy
      </footer>
    </main>
  );
}
