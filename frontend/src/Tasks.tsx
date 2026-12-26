import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ClipboardList,
  Plus,
  RefreshCw,
  Clock,
  Activity,
  CheckCircle2,
  Search,
} from "lucide-react";

import { api } from "./api";
import type { Task, Facility, Employee } from "./api";
import type { User } from "./Login";

interface TasksProps {
  user: User;
}

export default function Tasks({ user }: TasksProps) {
  const { t, i18n } = useTranslation();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [title, setTitle] = useState("");
  const [facilityId, setFacilityId] = useState(
    user.facility_id ?? ""
  );
  const [employeeId, setEmployeeId] = useState("");

  const [facilityFilter, setFacilityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const isTurkish = i18n.language === "tr";
  const isAdmin = user.role === "admin";
  const canCreate = user.role !== "employee";
  const locale = isTurkish ? "tr" : "en";

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

    async function loadData() {
      try {
        const taskData = await api.get<Task[]>(
          "/tasks",
          controller.signal
        );

        if (controller.signal.aborted) return;

        setTasks(taskData);

        if (canCreate) {
          const [facilityData, employeeData] =
            await Promise.all([
              api.get<Facility[]>(
                "/facilities",
                controller.signal
              ),
              api.get<Employee[]>(
                "/employees",
                controller.signal
              ),
            ]);

          if (controller.signal.aborted) return;

          setFacilities(facilityData);
          setEmployees(employeeData);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError(t("error"));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => controller.abort();
  }, [refreshKey, canCreate, t]);

  async function createTask(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !canCreate ||
      saving ||
      !title.trim() ||
      !facilityId
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.post<Task>("/tasks", {
        facility_id: facilityId,
        employee_id: employeeId || null,
        title: title.trim(),
      });

      setTitle("");
      setEmployeeId("");
      setShowForm(false);

      setSuccess(
        isTurkish
          ? "Görev başarıyla oluşturuldu."
          : "Task created successfully."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(t("error"));
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(
    taskId: string,
    status: Task["status"]
  ) {
    if (updatingId) return;

    setUpdatingId(taskId);
    setError("");
    setSuccess("");

    try {
      await api.patch<Task>(
        `/tasks/${encodeURIComponent(taskId)}/status?status=${encodeURIComponent(status)}`
      );

      setSuccess(
        isTurkish
          ? "Görev durumu güncellendi."
          : "Task status updated."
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

  function employeeName(id: string | null) {
    if (!id) {
      return isTurkish ? "Atanmamış" : "Unassigned";
    }

    return employees.find(
      (employee) => employee.id === id
    )?.display_name ?? id;
  }

  const availableEmployees = employees.filter(
    (employee) =>
      employee.facility_id === facilityId &&
      employee.active
  );

  const filteredTasks = tasks.filter((task) => {
    const matchesStatus =
      statusFilter === "all" ||
      task.status === statusFilter;

    const matchesFacility =
      !facilityFilter ||
      task.facility_id === facilityFilter;

    const matchesSearch = task.title
      .toLocaleLowerCase(locale)
      .includes(search.trim().toLocaleLowerCase(locale));

    return (
      matchesStatus &&
      matchesFacility &&
      matchesSearch
    );
  });

  const statistics = [
    {
      label: "totalTasks",
      value: tasks.length,
      icon: ClipboardList,
      color: "var(--primary)",
    },
    {
      label: "openTasks",
      value: tasks.filter(
        (task) => task.status === "open"
      ).length,
      icon: Clock,
      color: "var(--warning)",
    },
    {
      label: "inProgressTasks",
      value: tasks.filter(
        (task) => task.status === "in_progress"
      ).length,
      icon: Activity,
      color: "var(--info)",
    },
    {
      label: "completedTasks",
      value: tasks.filter(
        (task) => task.status === "done"
      ).length,
      icon: CheckCircle2,
      color: "var(--success)",
    },
  ];

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{t("tasks")}</h1>

          <p className="muted">
            {canCreate
              ? isTurkish
                ? "Görev atama ve operasyon takibi"
                : "Task assignment and operations tracking"
              : isTurkish
                ? "Bana atanan görevler"
                : "My assigned tasks"}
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

          {canCreate && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setShowForm(!showForm);
                setSuccess("");
              }}
            >
              <Plus size={18} />
              {isTurkish ? "Yeni Görev" : "New Task"}
            </button>
          )}
        </div>
      </header>

      <div
        className="dashboard-grid"
        style={{ marginBottom: 24 }}
      >
        {statistics.map((stat) => {
          const Icon = stat.icon;

          return (
            <article className="stat-card" key={stat.label}>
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

      {showForm && canCreate && (
        <form
          className="card"
          onSubmit={createTask}
          style={{ marginBottom: 24 }}
        >
          <h2>
            {isTurkish
              ? "Yeni Görev Oluştur"
              : "Create New Task"}
          </h2>

          <div className="form-group">
            <label htmlFor="task-title">
              {t("title")}
            </label>

            <input
              id="task-title"
              value={title}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              placeholder={
                isTurkish
                  ? "Örn. Hidrofor kontrolü"
                  : "E.g. Water pump inspection"
              }
              maxLength={200}
              required
              disabled={saving}
            />
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="task-facility">
                {t("facility")}
              </label>

              <select
                id="task-facility"
                value={facilityId}
                onChange={(event) => {
                  setFacilityId(event.target.value);
                  setEmployeeId("");
                }}
                required
                disabled={saving || !isAdmin}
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

            <div className="form-group">
              <label htmlFor="task-employee">
                {t("employee")}
              </label>

              <select
                id="task-employee"
                value={employeeId}
                onChange={(event) =>
                  setEmployeeId(event.target.value)
                }
                disabled={saving || !facilityId}
              >
                <option value="">
                  {isTurkish
                    ? "Personel atanmamış"
                    : "Unassigned"}
                </option>

                {availableEmployees.map((employee) => (
                  <option
                    key={employee.id}
                    value={employee.id}
                  >
                    {employee.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                setTitle("");
                setEmployeeId("");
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

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="task-search">
              <Search size={16} />
              {t("search")}
            </label>

            <input
              id="task-search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder={t("title")}
            />
          </div>

          {isAdmin && (
            <div className="form-group">
              <label htmlFor="task-facility-filter">
                {t("facility")}
              </label>

              <select
                id="task-facility-filter"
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
            <label htmlFor="task-status-filter">
              {t("status")}
            </label>

            <select
              id="task-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="all">
                {isTurkish ? "Tümü" : "All"}
              </option>
              <option value="open">{t("open")}</option>
              <option value="in_progress">
                {t("in_progress")}
              </option>
              <option value="done">{t("done")}</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card empty-state" role="status">
          {t("loading")}
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="card empty-state">
          <ClipboardList size={42} color="var(--primary)" />
          <p>{error ? t("error") : t("noData")}</p>
        </div>
      ) : (
        <div className="card table-wrapper">
          <table>
            <thead>
              <tr>
                <th>{t("title")}</th>

                {canCreate && (
                  <>
                    <th>{t("facility")}</th>
                    <th>{t("employee")}</th>
                  </>
                )}

                <th>{t("date")}</th>
                <th>{t("status")}</th>
                <th>
                  {isTurkish ? "İşlemler" : "Actions"}
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredTasks.map((task) => (
                <tr key={task.id}>
                  <td>{task.title}</td>

                  {canCreate && (
                    <>
                      <td>{facilityName(task.facility_id)}</td>
                      <td>{employeeName(task.employee_id)}</td>
                    </>
                  )}

                  <td>
                    {new Date(
                      task.created_at
                    ).toLocaleString(locale)}
                  </td>

                  <td>
                    <span
                      className={`status-badge status-${task.status}`}
                    >
                      {t(task.status)}
                    </span>
                  </td>

                  <td>
                    {canCreate ? (
                      <select
                        aria-label={`${task.title}: ${t("status")}`}
                        value={task.status}
                        disabled={updatingId !== null}
                        onChange={(event) =>
                          void updateStatus(
                            task.id,
                            event.target.value as Task["status"]
                          )
                        }
                      >
                        <option value="open">
                          {t("open")}
                        </option>
                        <option value="in_progress">
                          {t("in_progress")}
                        </option>
                        <option value="done">
                          {t("done")}
                        </option>
                      </select>
                    ) : task.status === "open" ? (
                      <button
                        className="btn btn-primary"
                        disabled={updatingId !== null}
                        onClick={() =>
                          void updateStatus(
                            task.id,
                            "in_progress"
                          )
                        }
                      >
                        {isTurkish ? "Başlat" : "Start"}
                      </button>
                    ) : task.status === "in_progress" ? (
                      <button
                        className="btn btn-primary"
                        disabled={updatingId !== null}
                        onClick={() =>
                          void updateStatus(task.id, "done")
                        }
                      >
                        <CheckCircle2 size={16} />
                        {isTurkish ? "Tamamla" : "Complete"}
                      </button>
                    ) : (
                      <CheckCircle2
                        size={20}
                        color="var(--success)"
                        aria-label={t("done")}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted" style={{ marginTop: 20 }}>
        {isTurkish ? "Gösterilen görev" : "Displayed tasks"}
        {": "}
        {filteredTasks.length} / {tasks.length}
      </p>
    </section>
  );
}
