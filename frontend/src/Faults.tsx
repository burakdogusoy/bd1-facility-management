import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Wrench,
  Plus,
  RefreshCw,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Search,
} from "lucide-react";

import { api } from "./api";
import type { Fault, Facility } from "./api";
import type { User } from "./Login";

interface FaultsProps {
  user: User;
}

const priorities = [
  "low",
  "medium",
  "high",
  "critical",
] as const;

const statuses = [
  "open",
  "in_progress",
  "resolved",
] as const;

export default function Faults({ user }: FaultsProps) {
  const { t, i18n } = useTranslation();

  const [faults, setFaults] = useState<Fault[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);

  const [facilityId, setFacilityId] = useState(
    user.facility_id ?? ""
  );

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [priority, setPriority] =
    useState<Fault["priority"]>("medium");

  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [facilityFilter, setFacilityFilter] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [updatingId, setUpdatingId] =
    useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const isTurkish = i18n.language === "tr";
  const isAdmin = user.role === "admin";
  const canManage = user.role !== "employee";
  const locale = isTurkish ? "tr" : "en";

  useEffect(() => {
    if (!canManage) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError("");

    Promise.all([
      api.get<Fault[]>("/faults", controller.signal),
      api.get<Facility[]>("/facilities", controller.signal),
    ])
      .then(([faultData, facilityData]) => {
        if (!controller.signal.aborted) {
          setFaults(faultData);
          setFacilities(facilityData);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(t("error"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [refreshKey, canManage, t]);

  async function createFault(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving || !title.trim() || !facilityId) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.post<Fault>("/faults", {
        facility_id: facilityId,
        title: title.trim(),
        description: description.trim() || null,
        priority,
      });

      setTitle("");
      setDescription("");
      setPriority("medium");
      setShowForm(false);

      setSuccess(
        isTurkish
          ? "Arıza bildirimi başarıyla kaydedildi."
          : "Fault report submitted successfully."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(t("error"));
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(
    faultId: string,
    status: Fault["status"]
  ) {
    if (!canManage || updatingId) return;

    setUpdatingId(faultId);
    setError("");
    setSuccess("");

    try {
      await api.patch<Fault>(
        `/faults/${encodeURIComponent(faultId)}/status`,
        { status }
      );

      setSuccess(
        isTurkish
          ? "Arıza durumu güncellendi."
          : "Fault status updated."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(t("error"));
    } finally {
      setUpdatingId(null);
    }
  }

  function facilityName(id: string) {
    return facilities.find(
      (facility) => facility.id === id
    )?.name ?? id;
  }

  const filteredFaults = faults
    .filter((fault) => {
      const matchesPriority =
        priorityFilter === "all" ||
        fault.priority === priorityFilter;

      const matchesStatus =
        statusFilter === "all" ||
        fault.status === statusFilter;

      const matchesFacility =
        !facilityFilter ||
        fault.facility_id === facilityFilter;

      const matchesSearch = (
        fault.title + " " + (fault.description ?? "")
      )
        .toLocaleLowerCase(locale)
        .includes(search.trim().toLocaleLowerCase(locale));

      return (
        matchesPriority &&
        matchesStatus &&
        matchesFacility &&
        matchesSearch
      );
    })
    .sort((a, b) => {
      const resolvedDifference =
        Number(a.status === "resolved") -
        Number(b.status === "resolved");

      if (resolvedDifference !== 0) {
        return resolvedDifference;
      }

      const priorityDifference =
        priorities.indexOf(b.priority) -
        priorities.indexOf(a.priority);

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      return (
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
      );
    });

  const statistics = [
    {
      label: "openFaults",
      value: faults.filter(
        (fault) => fault.status !== "resolved"
      ).length,
      icon: Wrench,
      color: "var(--primary)",
    },
    {
      label: "criticalFaults",
      value: faults.filter(
        (fault) =>
          fault.priority === "critical" &&
          fault.status !== "resolved"
      ).length,
      icon: AlertTriangle,
      color: "var(--danger)",
    },
    {
      label: "in_progress",
      value: faults.filter(
        (fault) => fault.status === "in_progress"
      ).length,
      icon: Activity,
      color: "var(--info)",
    },
    {
      label: "resolved",
      value: faults.filter(
        (fault) => fault.status === "resolved"
      ).length,
      icon: CheckCircle2,
      color: "var(--success)",
    },
  ];

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{t("faults")}</h1>

          <p className="muted">
            {isTurkish
              ? "Arıza bildirimi ve teknik operasyon takibi"
              : "Fault reporting and technical operations"}
          </p>
        </div>

        <div className="topbar-actions">
          {canManage && (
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
          )}

          <button
            className="btn btn-primary"
            onClick={() => {
              setShowForm(!showForm);
              setSuccess("");
            }}
          >
            <Plus size={18} />
            {isTurkish ? "Arıza Bildir" : "Report Fault"}
          </button>
        </div>
      </header>

      {canManage && (
        <div
          className="dashboard-grid"
          style={{ marginBottom: 24 }}
        >
          {statistics.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                className="stat-card"
                key={stat.label}
              >
                <div className="stat-label">
                  <Icon size={18} color={stat.color} />
                  {t(stat.label)}
                </div>

                <div
                  className="stat-value"
                  style={{ color: stat.color }}
                >
                  {loading ? "—" : stat.value}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="success-message" role="status">
          {success}
        </div>
      )}

      {showForm && (
        <form
          className="card"
          onSubmit={createFault}
          style={{ marginBottom: 24 }}
        >
          <h2>
            {isTurkish
              ? "Yeni Arıza Bildirimi"
              : "New Fault Report"}
          </h2>

          <div className="form-group">
            <label htmlFor="fault-title">
              {t("title")}
            </label>

            <input
              id="fault-title"
              value={title}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              maxLength={200}
              required
              disabled={saving}
              placeholder={
                isTurkish
                  ? "Örn. B Blok asansör arızası"
                  : "E.g. Block B elevator failure"
              }
            />
          </div>

          <div className="form-group">
            <label htmlFor="fault-description">
              {t("description")}
            </label>

            <textarea
              id="fault-description"
              value={description}
              onChange={(event) =>
                setDescription(event.target.value)
              }
              rows={5}
              maxLength={5000}
              disabled={saving}
            />
          </div>

          <div className="form-grid">
            {isAdmin && (
              <div className="form-group">
                <label htmlFor="fault-facility">
                  {t("facility")}
                </label>

                <select
                  id="fault-facility"
                  value={facilityId}
                  onChange={(event) =>
                    setFacilityId(event.target.value)
                  }
                  required
                  disabled={saving}
                >
                  <option value="">
                    {isTurkish
                      ? "Tesis seçin"
                      : "Select facility"}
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
            )}

            <div className="form-group">
              <label htmlFor="fault-priority">
                {t("priority")}
              </label>

              <select
                id="fault-priority"
                value={priority}
                disabled={saving}
                onChange={(event) =>
                  setPriority(
                    event.target.value as Fault["priority"]
                  )
                }
              >
                {priorities.map((item) => (
                  <option key={item} value={item}>
                    {t(item)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {priority === "critical" && (
            <div className="error-message" role="status">
              <AlertTriangle size={18} />

              {isTurkish
                ? "Kritik arızalarda ilgili acil müdahale prosedürlerini de uygulayın."
                : "For critical faults, follow the applicable emergency response procedures."}
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                setTitle("");
                setDescription("");
                setPriority("medium");
              }}
            >
              {t("cancel")}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                saving ||
                !title.trim() ||
                !facilityId
              }
            >
              {saving ? t("loading") : t("save")}
            </button>
          </div>
        </form>
      )}

      {!canManage && !showForm && (
        <div className="card empty-state">
          <Wrench size={48} color="var(--primary)" />

          <h2>
            {isTurkish
              ? "Sahada bir arıza mı tespit ettiniz?"
              : "Have you identified a fault?"}
          </h2>

          <p>
            {isTurkish
              ? "Arızayı açıklayarak yönetime bildirin."
              : "Describe the fault and report it to management."}
          </p>

          <button
            className="btn btn-primary"
            onClick={() => setShowForm(true)}
          >
            <Plus size={18} />
            {isTurkish ? "Arıza Bildir" : "Report Fault"}
          </button>
        </div>
      )}

      {canManage && (
        <>
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="fault-search">
                  <Search size={16} />
                  {t("search")}
                </label>

                <input
                  id="fault-search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder={t("search")}
                />
              </div>

              {isAdmin && (
                <div className="form-group">
                  <label htmlFor="fault-facility-filter">
                    {t("facility")}
                  </label>

                  <select
                    id="fault-facility-filter"
                    value={facilityFilter}
                    onChange={(event) =>
                      setFacilityFilter(event.target.value)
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
              )}

              <div className="form-group">
                <label htmlFor="fault-priority-filter">
                  {t("priority")}
                </label>

                <select
                  id="fault-priority-filter"
                  value={priorityFilter}
                  onChange={(event) =>
                    setPriorityFilter(event.target.value)
                  }
                >
                  <option value="all">
                    {isTurkish ? "Tümü" : "All"}
                  </option>

                  {priorities.map((item) => (
                    <option key={item} value={item}>
                      {t(item)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="fault-status-filter">
                  {t("status")}
                </label>

                <select
                  id="fault-status-filter"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                >
                  <option value="all">
                    {isTurkish ? "Tümü" : "All"}
                  </option>

                  {statuses.map((item) => (
                    <option key={item} value={item}>
                      {t(item)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="card empty-state" role="status">
              {t("loading")}
            </div>
          ) : filteredFaults.length === 0 ? (
            <div className="card empty-state">
              <Wrench size={42} color="var(--primary)" />
              <p>{error ? t("error") : t("noData")}</p>
            </div>
          ) : (
            <div className="card table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t("title")}</th>
                    <th>{t("facility")}</th>
                    <th>{t("priority")}</th>
                    <th>{t("date")}</th>
                    <th>{t("status")}</th>
                    <th>
                      {isTurkish ? "İşlemler" : "Actions"}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredFaults.map((fault) => (
                    <tr key={fault.id}>
                      <td>
                        <strong>{fault.title}</strong>

                        {fault.description && (
                          <p
                            className="muted"
                            style={{
                              fontSize: 12,
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {fault.description}
                          </p>
                        )}
                      </td>

                      <td>
                        {facilityName(fault.facility_id)}
                      </td>

                      <td>
                        <span
                          className={`status-badge status-${fault.priority}`}
                        >
                          {t(fault.priority)}
                        </span>
                      </td>

                      <td>
                        {new Date(
                          fault.created_at
                        ).toLocaleString(locale)}
                      </td>

                      <td>
                        <span
                          className={`status-badge status-${fault.status}`}
                        >
                          {t(fault.status)}
                        </span>
                      </td>

                      <td>
                        <select
                          aria-label={`${fault.title}: ${t("status")}`}
                          value={fault.status}
                          disabled={updatingId !== null}
                          onChange={(event) =>
                            void updateStatus(
                              fault.id,
                              event.target.value as Fault["status"]
                            )
                          }
                        >
                          {statuses.map((item) => (
                            <option key={item} value={item}>
                              {t(item)}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="muted" style={{ marginTop: 20 }}>
            {isTurkish
              ? "Gösterilen arıza"
              : "Displayed faults"}
            {": "}
            {filteredFaults.length} / {faults.length}
          </p>
        </>
      )}
    </section>
  );
}
