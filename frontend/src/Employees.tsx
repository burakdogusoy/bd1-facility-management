import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Users,
  UserPlus,
  RefreshCw,
  Search,
} from "lucide-react";

import { api } from "./api";
import type { Employee, Facility } from "./api";
import type { User } from "./Login";

interface EmployeesProps {
  user: User;
}

export default function Employees({
  user,
}: EmployeesProps) {
  const { t, i18n } = useTranslation();

  const [employees, setEmployees] =
    useState<Employee[]>([]);

  const [facilities, setFacilities] =
    useState<Facility[]>([]);

  const [facilityId, setFacilityId] = useState(
    user.facility_id ?? ""
  );

  const [newFacilityId, setNewFacilityId] = useState(
    user.facility_id ?? ""
  );

  const [displayName, setDisplayName] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const isTurkish = i18n.language === "tr";
  const isAdmin = user.role === "admin";

  const canCreate =
    user.role === "admin" ||
    user.role === "manager";

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

    Promise.all([
      api.get<Employee[]>(
        "/employees",
        controller.signal
      ),
      api.get<Facility[]>(
        "/facilities",
        controller.signal
      ),
    ])
      .then(([employeeData, facilityData]) => {
        if (!controller.signal.aborted) {
          setEmployees(employeeData);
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
  }, [refreshKey, t]);

  async function createEmployee(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !canCreate ||
      saving ||
      !displayName.trim() ||
      !newFacilityId
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.post<Employee>("/employees", {
        facility_id: newFacilityId,
        display_name: displayName.trim(),
      });

      setDisplayName("");
      setShowForm(false);

      setSuccess(
        isTurkish
          ? "Personel başarıyla oluşturuldu."
          : "Employee created successfully."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(t("error"));
    } finally {
      setSaving(false);
    }
  }

  function getFacilityName(id: string) {
    return (
      facilities.find((facility) => facility.id === id)
        ?.name ?? id
    );
  }

  const locale = isTurkish ? "tr" : "en";

  const filteredEmployees = employees.filter(
    (employee) => {
      const matchesFacility =
        !facilityId ||
        employee.facility_id === facilityId;

      const matchesSearch = employee.display_name
        .toLocaleLowerCase(locale)
        .includes(
          search.trim().toLocaleLowerCase(locale)
        );

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && employee.active) ||
        (statusFilter === "inactive" && !employee.active);

      return (
        matchesFacility &&
        matchesSearch &&
        matchesStatus
      );
    }
  );

  const activeCount = employees.filter(
    (employee) => employee.active
  ).length;

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{t("employees")}</h1>

          <p className="muted">
            {isTurkish
              ? "Personel ve saha ekipleri yönetimi"
              : "Employee and field team management"}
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
              <UserPlus size={18} />
              {isTurkish
                ? "Yeni Personel"
                : "New Employee"}
            </button>
          )}
        </div>
      </header>

      <div
        className="dashboard-grid"
        style={{ marginBottom: 24 }}
      >
        <article className="stat-card">
          <div className="stat-label">
            <Users size={18} />
            {isTurkish
              ? "Toplam Personel"
              : "Total Employees"}
          </div>

          <div className="stat-value">
            {loading ? "—" : employees.length}
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-label">
            {t("activeEmployees")}
          </div>

          <div
            className="stat-value"
            style={{ color: "var(--success)" }}
          >
            {loading ? "—" : activeCount}
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-label">
            {isTurkish
              ? "Pasif Personel"
              : "Inactive Employees"}
          </div>

          <div className="stat-value">
            {loading
              ? "—"
              : employees.length - activeCount}
          </div>
        </article>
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
          onSubmit={createEmployee}
          style={{ marginBottom: 24 }}
        >
          <h2>
            {isTurkish
              ? "Yeni Personel Oluştur"
              : "Create New Employee"}
          </h2>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="employee-name">
                {t("fullName")}
              </label>

              <input
                id="employee-name"
                value={displayName}
                onChange={(event) =>
                  setDisplayName(event.target.value)
                }
                maxLength={200}
                required
                disabled={saving}
              />
            </div>

            <div className="form-group">
              <label htmlFor="employee-facility">
                {t("facility")}
              </label>

              <select
                id="employee-facility"
                value={newFacilityId}
                onChange={(event) =>
                  setNewFacilityId(event.target.value)
                }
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
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                setDisplayName("");
              }}
            >
              {t("cancel")}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                saving ||
                !displayName.trim() ||
                !newFacilityId
              }
            >
              {saving ? t("loading") : t("save")}
            </button>
          </div>
        </form>
      )}

      <div
        className="card"
        style={{ marginBottom: 20 }}
      >
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="employee-search">
              <Search size={16} />
              {t("search")}
            </label>

            <input
              id="employee-search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder={t("fullName")}
            />
          </div>

          {isAdmin && (
            <div className="form-group">
              <label htmlFor="facility-filter">
                {t("facility")}
              </label>

              <select
                id="facility-filter"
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
          )}

          <div className="form-group">
            <label htmlFor="status-filter">
              {t("status")}
            </label>

            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="all">
                {isTurkish ? "Tümü" : "All"}
              </option>
              <option value="active">
                {t("active")}
              </option>
              <option value="inactive">
                {t("inactive")}
              </option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card empty-state" role="status">
          {t("loading")}
        </div>
      ) : error && employees.length === 0 ? (
        <div className="card empty-state">
          {t("error")}
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="card empty-state">
          <Users size={42} color="var(--primary)" />
          <p>{t("noData")}</p>
        </div>
      ) : (
        <div className="card table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("fullName")}</th>
                <th>{t("facility")}</th>
                <th>{t("status")}</th>
              </tr>
            </thead>

            <tbody>
              {filteredEmployees.map(
                (employee, index) => (
                  <tr key={employee.id}>
                    <td>{index + 1}</td>
                    <td>{employee.display_name}</td>
                    <td>
                      {getFacilityName(
                        employee.facility_id
                      )}
                    </td>
                    <td>
                      <span
                        className={`status-badge ${
                          employee.active
                            ? "status-active"
                            : "status-inactive"
                        }`}
                      >
                        {employee.active
                          ? t("active")
                          : t("inactive")}
                      </span>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted" style={{ marginTop: 20 }}>
        {isTurkish
          ? "Gösterilen personel"
          : "Displayed employees"}
        {": "}
        {filteredEmployees.length} / {employees.length}
      </p>
    </section>
  );
}
