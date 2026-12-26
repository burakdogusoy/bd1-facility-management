import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart3,
  Users,
  Wrench,
  MapPin,
  RefreshCw,
  Download,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import { api } from "./api";

import type {
  Facility,
  EmployeePerformance,
  FaultAnalysis,
  LocationActivity,
} from "./api";

import type { User } from "./Login";

interface ReportsProps {
  user: User;
}

type ReportTab =
  | "employees"
  | "faults"
  | "locations";

const colors = {
  gold: "#b5a478",
  green: "#82c69a",
  red: "#e58080",
  blue: "#81a9d8",
  orange: "#e2b66c",
};

export default function Reports({
  user,
}: ReportsProps) {
  const { t, i18n } = useTranslation();

  const tr = i18n.language === "tr";
  const isAdmin = user.role === "admin";

  const [tab, setTab] =
    useState<ReportTab>("employees");

  const [facilityId, setFacilityId] = useState(
    user.facility_id ?? ""
  );

  const [facilities, setFacilities] =
    useState<Facility[]>([]);

  const [performance, setPerformance] =
    useState<EmployeePerformance[]>([]);

  const [faultAnalysis, setFaultAnalysis] =
    useState<FaultAnalysis[]>([]);

  const [locationActivity, setLocationActivity] =
    useState<LocationActivity[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    api.get<Facility[]>(
      "/facilities",
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setFacilities(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(t("error"));
        }
      });

    return () => controller.abort();
  }, [t, refreshKey]);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

    const query = facilityId
      ? `?facility_id=${encodeURIComponent(facilityId)}`
      : "";

    Promise.all([
      api.get<EmployeePerformance[]>(
        `/reports/employee-performance${query}`,
        controller.signal
      ),
      api.get<FaultAnalysis[]>(
        `/reports/fault-analysis${query}`,
        controller.signal
      ),
      api.get<LocationActivity[]>(
        `/reports/location-activity${query}`,
        controller.signal
      ),
    ])
      .then(([employees, faults, locations]) => {
        if (!controller.signal.aborted) {
          setPerformance(employees);
          setFaultAnalysis(faults);
          setLocationActivity(locations);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(t("error"));
          setPerformance([]);
          setFaultAnalysis([]);
          setLocationActivity([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [facilityId, refreshKey, t]);

  function facilityName(id: string) {
    return facilities.find(
      (facility) => facility.id === id
    )?.name ?? id;
  }

  function formatDate(value: string | null) {
    if (!value) return "—";

    return new Date(value).toLocaleString(
      tr ? "tr-TR" : "en-GB"
    );
  }

  function escapeCSV(value: unknown) {
    let text = String(value ?? "");

    // Prevent spreadsheet formula injection.
    if (/^[\s]*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
  }

  function exportCSV(
    filename: string,
    headers: string[],
    rows: unknown[][]
  ) {
    const csv = [
      headers.map(escapeCSV).join(";"),
      ...rows.map((row) =>
        row.map(escapeCSV).join(";")
      ),
    ].join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  function downloadReport() {
    if (tab === "employees") {
      exportCSV(
        "BD1-employee-performance",
        [
          t("fullName"),
          t("facility"),
          t("totalTasks"),
          t("completedTasks"),
          t("openTasks"),
          t("inProgressTasks"),
          t("completionRate"),
        ],
        performance.map((employee) => [
          employee.display_name,
          facilityName(employee.facility_id),
          employee.total_tasks,
          employee.completed_tasks,
          employee.open_tasks,
          employee.in_progress_tasks,
          employee.completion_rate ?? "",
        ])
      );
    }

    if (tab === "faults") {
      exportCSV(
        "BD1-fault-analysis",
        [
          t("priority"),
          t("status"),
          tr ? "Toplam" : "Total",
        ],
        faultAnalysis.map((fault) => [
          t(fault.priority),
          t(fault.status),
          fault.total,
        ])
      );
    }

    if (tab === "locations") {
      exportCSV(
        "BD1-location-activity",
        [
          t("name"),
          t("facility"),
          t("category"),
          tr ? "Toplam Ziyaret" : "Total Visits",
          t("visitsLast24Hours"),
          tr ? "Son Ziyaret" : "Last Visit",
        ],
        locationActivity.map((location) => [
          location.name,
          facilityName(location.facility_id),
          t(location.category),
          location.total_visits,
          location.visits_last_24_hours,
          formatDate(location.last_visit),
        ])
      );
    }
  }

  const totalTasks = performance.reduce(
    (sum, employee) =>
      sum + employee.total_tasks,
    0
  );

  const completedTasks = performance.reduce(
    (sum, employee) =>
      sum + employee.completed_tasks,
    0
  );

  const completionRate =
    totalTasks > 0
      ? (completedTasks / totalTasks) * 100
      : null;

  const totalFaults = faultAnalysis.reduce(
    (sum, fault) => sum + fault.total,
    0
  );

  const totalVisits = locationActivity.reduce(
    (sum, location) =>
      sum + location.total_visits,
    0
  );

  const employeeChartData = [...performance]
    .sort(
      (a, b) => b.total_tasks - a.total_tasks
    )
    .slice(0, 10)
    .map((employee) => ({
      name: employee.display_name,
      completed: employee.completed_tasks,
      open: employee.open_tasks,
      inProgress: employee.in_progress_tasks,
    }));

  const faultChartData = [
    "low",
    "medium",
    "high",
    "critical",
  ].map((priority) => ({
    name: t(priority),
    open: faultAnalysis
      .filter(
        (fault) =>
          fault.priority === priority &&
          fault.status === "open"
      )
      .reduce((sum, fault) => sum + fault.total, 0),
    inProgress: faultAnalysis
      .filter(
        (fault) =>
          fault.priority === priority &&
          fault.status === "in_progress"
      )
      .reduce((sum, fault) => sum + fault.total, 0),
    resolved: faultAnalysis
      .filter(
        (fault) =>
          fault.priority === priority &&
          fault.status === "resolved"
      )
      .reduce((sum, fault) => sum + fault.total, 0),
  }));

  const locationChartData = [...locationActivity]
    .sort(
      (a, b) => b.total_visits - a.total_visits
    )
    .slice(0, 10)
    .map((location) => ({
      name: location.name,
      visits: location.total_visits,
      recent: location.visits_last_24_hours,
    }));

  const tooltipStyle = {
    backgroundColor: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    color: "var(--text)",
  };

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{t("reports")}</h1>

          <p className="muted">
            {tr
              ? "Operasyonel analiz ve yönetim raporları"
              : "Operational analytics and management reports"}
          </p>
        </div>

        <div className="topbar-actions">
          <button
            className="btn btn-secondary"
            disabled={loading}
            onClick={() =>
              setRefreshKey((previous) => previous + 1)
            }
          >
            <RefreshCw size={16} />
            {t("refresh")}
          </button>

          <button
            className="btn btn-primary"
            disabled={loading || Boolean(error)}
            onClick={downloadReport}
          >
            <Download size={18} />
            {tr ? "CSV İndir" : "Export CSV"}
          </button>
        </div>
      </header>

      {isAdmin && (
        <div
          className="card"
          style={{ marginBottom: 24 }}
        >
          <div className="form-group">
            <label htmlFor="report-facility">
              {t("facility")}
            </label>

            <select
              id="report-facility"
              value={facilityId}
              onChange={(event) =>
                setFacilityId(event.target.value)
              }
            >
              <option value="">
                {t("allFacilities")}
              </option>

              {facilities.map((facility) => (
                <option
                  key={facility.id}
                  value={facility.id}
                >
                  {facility.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div
        className="dashboard-grid"
        style={{ marginBottom: 24 }}
      >
        <article className="stat-card">
          <div className="stat-label">
            <Users size={18} />
            {tr
              ? "Raporlanan Personel"
              : "Reported Employees"}
          </div>

          <div className="stat-value">
            {loading || error
              ? "—"
              : performance.length}
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-label">
            <BarChart3 size={18} />
            {t("completionRate")}
          </div>

          <div
            className="stat-value"
            style={{ color: colors.green }}
          >
            {loading || error || completionRate === null
              ? "—"
              : `${completionRate.toFixed(1)}%`}
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-label">
            <Wrench size={18} />
            {tr ? "Toplam Arıza" : "Total Faults"}
          </div>

          <div className="stat-value">
            {loading || error ? "—" : totalFaults}
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-label">
            <MapPin size={18} />
            {tr ? "Toplam Ziyaret" : "Total Visits"}
          </div>

          <div className="stat-value">
            {loading || error ? "—" : totalVisits}
          </div>
        </article>
      </div>

      <div
        className="card"
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 24,
        }}
      >
        <button
          className={`btn ${
            tab === "employees"
              ? "btn-primary"
              : "btn-secondary"
          }`}
          aria-pressed={tab === "employees"}
          onClick={() => setTab("employees")}
        >
          <Users size={18} />
          {t("employeePerformance")}
        </button>

        <button
          className={`btn ${
            tab === "faults"
              ? "btn-primary"
              : "btn-secondary"
          }`}
          aria-pressed={tab === "faults"}
          onClick={() => setTab("faults")}
        >
          <Wrench size={18} />
          {t("faultAnalysis")}
        </button>

        <button
          className={`btn ${
            tab === "locations"
              ? "btn-primary"
              : "btn-secondary"
          }`}
          aria-pressed={tab === "locations"}
          onClick={() => setTab("locations")}
        >
          <MapPin size={18} />
          {t("locationActivity")}
        </button>
      </div>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card empty-state" role="status">
          {t("loading")}
        </div>
      ) : error ? (
        <div className="card empty-state">
          {t("error")}
        </div>
      ) : (
        <>
          {tab === "employees" && (
            <>
              <article
                className="card"
                style={{ marginBottom: 24 }}
              >
                <h2>{t("employeePerformance")}</h2>

                <p className="muted">
                  {tr
                    ? "Görev sayısına göre ilk 10 personel"
                    : "Top 10 employees by task volume"}
                </p>

                {employeeChartData.length === 0 ? (
                  <p>{t("noData")}</p>
                ) : (
                  <ResponsiveContainer
                    width="100%"
                    height={320}
                  >
                    <BarChart data={employeeChartData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                      />

                      <XAxis
                        dataKey="name"
                        stroke="var(--muted)"
                        tick={{ fontSize: 11 }}
                      />

                      <YAxis
                        allowDecimals={false}
                        stroke="var(--muted)"
                      />

                      <Tooltip
                        contentStyle={tooltipStyle}
                      />

                      <Legend />

                      <Bar
                        dataKey="completed"
                        name={t("done")}
                        stackId="tasks"
                        fill={colors.green}
                      />

                      <Bar
                        dataKey="inProgress"
                        name={t("in_progress")}
                        stackId="tasks"
                        fill={colors.blue}
                      />

                      <Bar
                        dataKey="open"
                        name={t("open")}
                        stackId="tasks"
                        fill={colors.orange}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </article>

              <div className="card table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>{t("fullName")}</th>
                      <th>{t("facility")}</th>
                      <th>{t("totalTasks")}</th>
                      <th>{t("completedTasks")}</th>
                      <th>{t("openTasks")}</th>
                      <th>{t("inProgressTasks")}</th>
                      <th>{t("completionRate")}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {performance.map((employee) => (
                      <tr key={employee.id}>
                        <td>{employee.display_name}</td>

                        <td>
                          {facilityName(
                            employee.facility_id
                          )}
                        </td>

                        <td>{employee.total_tasks}</td>
                        <td>{employee.completed_tasks}</td>
                        <td>{employee.open_tasks}</td>
                        <td>{employee.in_progress_tasks}</td>

                        <td>
                          {employee.completion_rate === null
                            ? "—"
                            : (
                              <>
                                {Number(
                                  employee.completion_rate
                                ).toFixed(1)}%

                                <div
                                  className="progress-track"
                                  style={{ marginTop: 6 }}
                                >
                                  <div
                                    className="progress-fill"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.max(
                                          0,
                                          Number(
                                            employee.completion_rate
                                          )
                                        )
                                      )}%`,
                                    }}
                                  />
                                </div>
                              </>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {performance.length === 0 && (
                  <p className="muted">{t("noData")}</p>
                )}
              </div>
            </>
          )}

          {tab === "faults" && (
            <>
              <article
                className="card"
                style={{ marginBottom: 24 }}
              >
                <h2>{t("faultAnalysis")}</h2>

                <ResponsiveContainer
                  width="100%"
                  height={320}
                >
                  <BarChart data={faultChartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                    />

                    <XAxis
                      dataKey="name"
                      stroke="var(--muted)"
                    />

                    <YAxis
                      allowDecimals={false}
                      stroke="var(--muted)"
                    />

                    <Tooltip
                      contentStyle={tooltipStyle}
                    />

                    <Legend />

                    <Bar
                      dataKey="open"
                      name={t("open")}
                      fill={colors.red}
                    />

                    <Bar
                      dataKey="inProgress"
                      name={t("in_progress")}
                      fill={colors.orange}
                    />

                    <Bar
                      dataKey="resolved"
                      name={t("resolved")}
                      fill={colors.green}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </article>

              <div className="card table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>{t("priority")}</th>
                      <th>{t("status")}</th>
                      <th>{tr ? "Toplam" : "Total"}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {faultAnalysis.map((fault) => (
                      <tr
                        key={`${fault.priority}-${fault.status}`}
                      >
                        <td>
                          <span
                            className={`status-badge status-${fault.priority}`}
                          >
                            {t(fault.priority)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`status-badge status-${fault.status}`}
                          >
                            {t(fault.status)}
                          </span>
                        </td>

                        <td>{fault.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {faultAnalysis.length === 0 && (
                  <p className="muted">{t("noData")}</p>
                )}
              </div>
            </>
          )}

          {tab === "locations" && (
            <>
              <article
                className="card"
                style={{ marginBottom: 24 }}
              >
                <h2>{t("locationActivity")}</h2>

                <p className="muted">
                  {tr
                    ? "En çok ziyaret kaydı bulunan 10 kontrol noktası"
                    : "Top 10 checkpoints by recorded visits"}
                </p>

                {locationChartData.length === 0 ? (
                  <p>{t("noData")}</p>
                ) : (
                  <ResponsiveContainer
                    width="100%"
                    height={320}
                  >
                    <BarChart data={locationChartData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                      />

                      <XAxis
                        dataKey="name"
                        stroke="var(--muted)"
                        tick={{ fontSize: 11 }}
                      />

                      <YAxis
                        allowDecimals={false}
                        stroke="var(--muted)"
                      />

                      <Tooltip
                        contentStyle={tooltipStyle}
                      />

                      <Legend />

                      <Bar
                        dataKey="visits"
                        name={
                          tr
                            ? "Toplam Ziyaret"
                            : "Total Visits"
                        }
                        fill={colors.gold}
                      />

                      <Bar
                        dataKey="recent"
                        name={t("visitsLast24Hours")}
                        fill={colors.green}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </article>

              <div className="card table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>{t("name")}</th>
                      <th>{t("facility")}</th>
                      <th>{t("category")}</th>
                      <th>
                        {tr
                          ? "Toplam Ziyaret"
                          : "Total Visits"}
                      </th>
                      <th>{t("visitsLast24Hours")}</th>
                      <th>
                        {tr
                          ? "Son Ziyaret"
                          : "Last Visit"}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {locationActivity.map((location) => (
                      <tr key={location.id}>
                        <td>{location.name}</td>

                        <td>
                          {facilityName(
                            location.facility_id
                          )}
                        </td>

                        <td>{t(location.category)}</td>
                        <td>{location.total_visits}</td>

                        <td>
                          {location.visits_last_24_hours}
                        </td>

                        <td>
                          {formatDate(location.last_visit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {locationActivity.length === 0 && (
                  <p className="muted">{t("noData")}</p>
                )}
              </div>
            </>
          )}
        </>
      )}

      <p className="muted" style={{ marginTop: 24 }}>
        {tr
          ? "Görev tamamlama oranı tek başına personelin iş kalitesini veya verimliliğini göstermez."
          : "Task completion rates alone do not measure employee work quality or productivity."}
      </p>
    </section>
  );
}
