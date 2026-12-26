import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Building2,
  Users,
  ClipboardList,
  Clock,
  CheckCircle2,
  Wrench,
  AlertTriangle,
  QrCode,
  ScanLine,
  RefreshCw,
  Activity,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";

import { api } from "./api";
import type { DashboardStats, Facility } from "./api";
import type { User } from "./Login";

interface DashboardProps {
  user: User;
}

export default function Dashboard({ user }: DashboardProps) {
  const { t, i18n } = useTranslation();

  const [stats, setStats] =
    useState<DashboardStats | null>(null);

  const [facilities, setFacilities] =
    useState<Facility[]>([]);

  const [facilityId, setFacilityId] = useState(
    user.facility_id ?? ""
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const isAdmin = user.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;

    const controller = new AbortController();

    api.get<Facility[]>("/facilities", controller.signal)
      .then(setFacilities)
      .catch(() => {
        if (!controller.signal.aborted) {
          setFacilities([]);
        }
      });

    return () => controller.abort();
  }, [isAdmin]);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError(false);
    setStats(null);

    const query = facilityId
      ? `?facility_id=${encodeURIComponent(facilityId)}`
      : "";

    api.get<DashboardStats>(
      `/reports/dashboard${query}`,
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setStats(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [facilityId, refreshKey]);

  const formatNumber = (value: number) =>
    new Intl.NumberFormat(i18n.language).format(value);

  const cards = stats
    ? [
        {
          label: "totalFacilities",
          value: stats.total_facilities,
          icon: Building2,
        },
        {
          label: "activeEmployees",
          value: stats.active_employees,
          icon: Users,
        },
        {
          label: "totalTasks",
          value: stats.total_tasks,
          icon: ClipboardList,
        },
        {
          label: "openTasks",
          value: stats.open_tasks,
          icon: Clock,
        },
        {
          label: "inProgressTasks",
          value: stats.in_progress_tasks,
          icon: Activity,
        },
        {
          label: "completedTasks",
          value: stats.completed_tasks,
          icon: CheckCircle2,
          color: "var(--success)",
        },
        {
          label: "openFaults",
          value: stats.open_faults,
          icon: Wrench,
        },
        {
          label: "criticalFaults",
          value: stats.critical_faults,
          icon: AlertTriangle,
          color: "var(--danger)",
        },
        {
          label: "activeLocations",
          value: stats.active_locations,
          icon: QrCode,
        },
        {
          label: "visitsLast24Hours",
          value: stats.visits_last_24_hours,
          icon: ScanLine,
        },
      ]
    : [];

  const taskData = stats
    ? [
        {
          name: t("open"),
          value: stats.open_tasks,
          color: "#e2b66c",
        },
        {
          name: t("in_progress"),
          value: stats.in_progress_tasks,
          color: "#81a9d8",
        },
        {
          name: t("done"),
          value: stats.completed_tasks,
          color: "#70b98b",
        },
      ].filter((item) => item.value > 0)
    : [];

  const completionRate =
    stats?.task_completion_rate ?? null;

  return (
    <section>
      <header className="page-header">
        <div>
          <h1 style={{ marginBottom: 4 }}>
            {t("operationCenter")}
          </h1>

          <p className="muted" style={{ margin: 0 }}>
            {t("welcome")}, {user.full_name}
          </p>
        </div>

        <div className="topbar-actions">
          {isAdmin && (
            <select
              aria-label={t("facility")}
              value={facilityId}
              onChange={(event) =>
                setFacilityId(event.target.value)
              }
              style={{ width: "auto", maxWidth: 260 }}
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
          )}

          <button
            className="btn btn-secondary"
            onClick={() =>
              setRefreshKey((previous) => previous + 1)
            }
            disabled={loading}
          >
            <RefreshCw size={16} />
            {t("refresh")}
          </button>
        </div>
      </header>

      {loading && (
        <div className="card empty-state" role="status">
          {t("loading")}
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          {t("error")}
        </div>
      )}

      {!loading && !error && stats && (
        <>
          <div className="dashboard-grid">
            {cards.map((card) => {
              const Icon = card.icon;

              return (
                <article
                  className="stat-card"
                  key={card.label}
                >
                  <div className="stat-label">
                    <Icon
                      size={18}
                      color="var(--primary)"
                    />
                    {t(card.label)}
                  </div>

                  <div
                    className="stat-value"
                    style={{ color: card.color }}
                  >
                    {formatNumber(card.value)}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="chart-grid">
            <article className="card">
              <h2>{t("tasks")}</h2>

              {taskData.length > 0 ? (
                <div style={{ width: "100%", height: 300 }}>
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={taskData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="45%"
                        innerRadius={60}
                        outerRadius={95}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {taskData.map((item) => (
                          <Cell
                            key={item.name}
                            fill={item.color}
                          />
                        ))}
                      </Pie>

                      <Tooltip
                        contentStyle={{
                          background: "var(--surface)",
                          border: "1px solid var(--border)",
                          borderRadius: 8,
                          color: "var(--text)",
                        }}
                        itemStyle={{
                          color: "var(--text)",
                        }}
                      />

                      <Legend
                        formatter={(value: string) => (
                          <span
                            style={{
                              color: "var(--text)",
                            }}
                          >
                            {value}
                          </span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="empty-state">
                  {t("noData")}
                </div>
              )}
            </article>

            <article className="card">
              <h2>{t("completionRate")}</h2>

              <div
                style={{
                  textAlign: "center",
                  padding: "32px 0",
                }}
              >
                <div
                  style={{
                    fontSize: 64,
                    fontWeight: 700,
                    color: "var(--primary)",
                  }}
                >
                  {completionRate === null
                    ? "—"
                    : new Intl.NumberFormat(
                        i18n.language,
                        {
                          style: "percent",
                          maximumFractionDigits: 2,
                        }
                      ).format(completionRate / 100)}
                </div>

                <p className="muted">
                  {formatNumber(stats.completed_tasks)}
                  {" / "}
                  {formatNumber(stats.total_tasks)}
                  {" "}
                  {t("tasks")}
                </p>
              </div>

              <div
                className="progress-track"
                role="progressbar"
                aria-label={t("completionRate")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={
                  completionRate ?? undefined
                }
              >
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, completionRate ?? 0)
                    )}%`,
                  }}
                />
              </div>
            </article>
          </div>

          {stats.critical_faults > 0 && (
            <div className="error-message" role="status">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <AlertTriangle size={20} />

                <strong>
                  {formatNumber(stats.critical_faults)}
                  {" "}
                  {t("criticalFaults")}
                </strong>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
