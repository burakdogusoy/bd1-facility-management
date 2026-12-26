import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ShieldCheck,
  UserPlus,
  RefreshCw,
  Search,
  Users as UsersIcon,
  UserCheck,
  UserX,
  Eye,
  EyeOff,
} from "lucide-react";

import { api } from "./api";
import type { Facility, Employee } from "./api";
import type { User } from "./Login";

interface UsersProps {
  user: User;
}

interface ManagedUser extends User {
  is_active: boolean;
  employee_id?: string | null;
  created_at?: string;
  last_login?: string | null;
}

type Role = User["role"];

const allRoles: Role[] = [
  "admin",
  "manager",
  "supervisor",
  "employee",
];

const managerRoles: Role[] = [
  "supervisor",
  "employee",
];

export default function Users({
  user,
}: UsersProps) {
  const { t, i18n } = useTranslation();

  const tr = i18n.language === "tr";
  const isAdmin = user.role === "admin";

  const canManage =
    isAdmin || user.role === "manager";

  const availableRoles =
    isAdmin ? allRoles : managerRoles;

  const [users, setUsers] =
    useState<ManagedUser[]>([]);

  const [facilities, setFacilities] =
    useState<Facility[]>([]);

  const [employees, setEmployees] =
    useState<Employee[]>([]);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [role, setRole] =
    useState<Role>("employee");

  const [facilityId, setFacilityId] = useState(
    user.facility_id ?? ""
  );

  const [employeeId, setEmployeeId] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showForm, setShowForm] =
    useState(false);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] =
    useState("all");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [facilityFilter, setFacilityFilter] =
    useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [updatingId, setUpdatingId] =
    useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!canManage) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError("");

    Promise.all([
      api.get<ManagedUser[]>(
        "/users",
        controller.signal
      ),
      api.get<Facility[]>(
        "/facilities",
        controller.signal
      ),
      api.get<Employee[]>(
        "/employees",
        controller.signal
      ),
    ])
      .then(([userData, facilityData, employeeData]) => {
        if (!controller.signal.aborted) {
          setUsers(userData);
          setFacilities(facilityData);
          setEmployees(employeeData);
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
  }, [canManage, refreshKey, t]);

  function resetForm() {
    setFullName("");
    setEmail("");
    setPassword("");
    setRole("employee");
    setFacilityId(user.facility_id ?? "");
    setEmployeeId("");
    setShowPassword(false);
  }

  function changeRole(nextRole: Role) {
    setRole(nextRole);
    setEmployeeId("");

    if (nextRole === "admin") {
      setFacilityId("");
    } else if (!isAdmin) {
      setFacilityId(user.facility_id ?? "");
    }
  }

  async function createUser(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!canManage || saving) return;

    setError("");
    setSuccess("");

    if (!fullName.trim() || !email.trim()) {
      setError(
        tr
          ? "Ad soyad ve e-posta zorunludur."
          : "Full name and email are required."
      );
      return;
    }

    if (password.length < 12) {
      setError(
        tr
          ? "Şifre en az 12 karakter olmalıdır."
          : "Password must contain at least 12 characters."
      );
      return;
    }

    if (!availableRoles.includes(role)) {
      setError(t("accessDenied"));
      return;
    }

    if (role !== "admin" && !facilityId) {
      setError(
        tr
          ? "Bir tesis seçmelisiniz."
          : "You must select a facility."
      );
      return;
    }

    setSaving(true);

    try {
      await api.post<ManagedUser>("/users", {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
        facility_id:
          role === "admin" ? null : facilityId,
        employee_id:
          role === "employee"
            ? employeeId || null
            : null,
      });

      resetForm();
      setShowForm(false);

      setSuccess(
        tr
          ? "Kullanıcı hesabı oluşturuldu."
          : "User account created successfully."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(
        tr
          ? "Hesap oluşturulamadı. E-posta adresini, tesis ve personel bağlantısını kontrol edin."
          : "Account creation failed. Check the email, facility and employee association."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateUserStatus(
    target: ManagedUser
  ) {
    if (
      !canManage ||
      updatingId ||
      target.id === user.id ||
      target.role === "admin"
    ) return;

    if (
      !isAdmin &&
      !managerRoles.includes(target.role)
    ) return;

    const nextStatus = !target.is_active;

    const confirmed = window.confirm(
      nextStatus
        ? tr
          ? `${target.full_name} hesabı etkinleştirilsin mi?`
          : `Activate ${target.full_name}'s account?`
        : tr
          ? `${target.full_name} hesabı devre dışı bırakılsın mı?`
          : `Deactivate ${target.full_name}'s account?`
    );

    if (!confirmed) return;

    setUpdatingId(target.id);
    setError("");
    setSuccess("");

    try {
      await api.patch(
        `/users/${encodeURIComponent(target.id)}/status`,
        { is_active: nextStatus }
      );

      setSuccess(
        tr
          ? "Kullanıcı durumu güncellendi."
          : "User status updated successfully."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(t("error"));
    } finally {
      setUpdatingId(null);
    }
  }

  function facilityName(id: string | null) {
    if (!id) {
      return tr
        ? "Sistem geneli"
        : "System-wide";
    }

    return facilities.find(
      (facility) => facility.id === id
    )?.name ?? id;
  }

  const availableEmployees = employees.filter(
    (employee) =>
      employee.active &&
      employee.facility_id === facilityId &&
      !users.some(
        (account) =>
          account.employee_id === employee.id
      )
  );

  const filteredUsers = users.filter(
    (account) => {
      const locale = tr ? "tr" : "en";

      const matchesSearch = (
        account.full_name + " " + account.email
      )
        .toLocaleLowerCase(locale)
        .includes(
          search.trim().toLocaleLowerCase(locale)
        );

      const matchesRole =
        roleFilter === "all" ||
        account.role === roleFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" &&
          account.is_active) ||
        (statusFilter === "inactive" &&
          !account.is_active);

      const matchesFacility =
        !facilityFilter ||
        account.facility_id === facilityFilter;

      return (
        matchesSearch &&
        matchesRole &&
        matchesStatus &&
        matchesFacility
      );
    }
  );

  const statistics = [
    {
      label: tr
        ? "Toplam Kullanıcı"
        : "Total Users",
      value: users.length,
      icon: UsersIcon,
      color: "var(--primary)",
    },
    {
      label: tr
        ? "Aktif Kullanıcı"
        : "Active Users",
      value: users.filter(
        (account) => account.is_active
      ).length,
      icon: UserCheck,
      color: "var(--success)",
    },
    {
      label: tr
        ? "Pasif Kullanıcı"
        : "Inactive Users",
      value: users.filter(
        (account) => !account.is_active
      ).length,
      icon: UserX,
      color: "var(--danger)",
    },
  ];

  if (!canManage) {
    return (
      <div className="card empty-state">
        <ShieldCheck size={42} />
        <h2>{t("accessDenied")}</h2>
      </div>
    );
  }

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{t("users")}</h1>

          <p className="muted">
            {tr
              ? "Kullanıcı hesapları ve erişim yetkileri"
              : "User accounts and access permissions"}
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
            onClick={() => {
              setShowForm(!showForm);
              setError("");
              setSuccess("");
            }}
          >
            <UserPlus size={18} />
            {tr
              ? "Yeni Kullanıcı"
              : "New User"}
          </button>
        </div>
      </header>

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
                <Icon
                  size={18}
                  color={stat.color}
                />
                {stat.label}
              </div>

              <div
                className="stat-value"
                style={{ color: stat.color }}
              >
                {loading || error
                  ? "—"
                  : stat.value}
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

      {showForm && (
        <form
          className="card"
          onSubmit={createUser}
          style={{ marginBottom: 24 }}
        >
          <h2>
            {tr
              ? "Yeni Kullanıcı Hesabı"
              : "New User Account"}
          </h2>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="user-name">
                {t("fullName")}
              </label>

              <input
                id="user-name"
                value={fullName}
                onChange={(event) =>
                  setFullName(event.target.value)
                }
                required
                maxLength={200}
                disabled={saving}
                autoComplete="off"
              />
            </div>

            <div className="form-group">
              <label htmlFor="user-email">
                {t("email")}
              </label>

              <input
                id="user-email"
                type="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                required
                maxLength={254}
                disabled={saving}
                autoComplete="off"
              />
            </div>

            <div className="form-group">
              <label htmlFor="user-password">
                {t("password")}
              </label>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                }}
              >
                <input
                  id="user-password"
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  minLength={12}
                  maxLength={1024}
                  required
                  disabled={saving}
                  autoComplete="new-password"
                  style={{ flex: 1 }}
                />

                <button
                  type="button"
                  className="btn btn-secondary"
                  aria-label={
                    showPassword
                      ? tr
                        ? "Şifreyi gizle"
                        : "Hide password"
                      : tr
                        ? "Şifreyi göster"
                        : "Show password"
                  }
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                >
                  {showPassword
                    ? <EyeOff size={18} />
                    : <Eye size={18} />}
                </button>
              </div>

              <small className="muted">
                {tr
                  ? "En az 12 karakter."
                  : "At least 12 characters."}
              </small>
            </div>

            <div className="form-group">
              <label htmlFor="user-role">
                {t("role")}
              </label>

              <select
                id="user-role"
                value={role}
                disabled={saving}
                onChange={(event) =>
                  changeRole(
                    event.target.value as Role
                  )
                }
              >
                {availableRoles.map((item) => (
                  <option key={item} value={item}>
                    {t(item)}
                  </option>
                ))}
              </select>
            </div>

            {role !== "admin" && (
              <div className="form-group">
                <label htmlFor="user-facility">
                  {t("facility")}
                </label>

                <select
                  id="user-facility"
                  value={facilityId}
                  required
                  disabled={saving || !isAdmin}
                  onChange={(event) => {
                    setFacilityId(event.target.value);
                    setEmployeeId("");
                  }}
                >
                  <option value="">
                    {tr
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

            {role === "employee" && (
              <div className="form-group">
                <label htmlFor="user-employee">
                  {tr
                    ? "Personel Kaydı"
                    : "Employee Record"}
                </label>

                <select
                  id="user-employee"
                  value={employeeId}
                  disabled={saving || !facilityId}
                  onChange={(event) =>
                    setEmployeeId(event.target.value)
                  }
                >
                  <option value="">
                    {tr
                      ? "Personel seçin"
                      : "Select employee"}
                  </option>

                  {availableEmployees.map(
                    (employee) => (
                      <option
                        key={employee.id}
                        value={employee.id}
                      >
                        {employee.display_name}
                      </option>
                    )
                  )}
                </select>

                <small className="muted">
                  {tr
                    ? "Görevlerin kullanıcıya bağlanabilmesi için personel kaydı seçilmelidir."
                    : "Select an employee record to associate assigned tasks with this account."}
                </small>
              </div>
            )}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
            >
              {t("cancel")}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                saving ||
                !fullName.trim() ||
                !email.trim() ||
                password.length < 12 ||
                (role !== "admin" && !facilityId) ||
                (role === "employee" && !employeeId)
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
            <label htmlFor="user-search">
              <Search size={16} />
              {t("search")}
            </label>

            <input
              id="user-search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder={t("search")}
            />
          </div>

          <div className="form-group">
            <label htmlFor="role-filter">
              {t("role")}
            </label>

            <select
              id="role-filter"
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(event.target.value)
              }
            >
              <option value="all">
                {tr ? "Tümü" : "All"}
              </option>

              {availableRoles.map((item) => (
                <option key={item} value={item}>
                  {t(item)}
                </option>
              ))}
            </select>
          </div>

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
                {tr ? "Tümü" : "All"}
              </option>

              <option value="active">
                {t("active")}
              </option>

              <option value="inactive">
                {t("inactive")}
              </option>
            </select>
          </div>

          {isAdmin && (
            <div className="form-group">
              <label htmlFor="facility-filter">
                {t("facility")}
              </label>

              <select
                id="facility-filter"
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
        </div>
      </div>

      {loading ? (
        <div className="card empty-state">
          {t("loading")}
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="card empty-state">
          <ShieldCheck
            size={42}
            color="var(--primary)"
          />
          <p>{error ? t("error") : t("noData")}</p>
        </div>
      ) : (
        <div className="card table-wrapper">
          <table>
            <thead>
              <tr>
                <th>{t("fullName")}</th>
                <th>{t("email")}</th>
                <th>{t("role")}</th>
                <th>{t("facility")}</th>
                <th>{t("status")}</th>
                <th>
                  {tr
                    ? "Son Giriş"
                    : "Last Login"}
                </th>
                <th>
                  {tr ? "İşlemler" : "Actions"}
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((account) => (
                <tr key={account.id}>
                  <td>
                    <strong>
                      {account.full_name}
                    </strong>

                    {account.id === user.id && (
                      <small className="muted">
                        {" "}
                        ({tr ? "Siz" : "You"})
                      </small>
                    )}
                  </td>

                  <td>{account.email}</td>
                  <td>{t(account.role)}</td>

                  <td>
                    {facilityName(
                      account.facility_id
                    )}
                  </td>

                  <td>
                    <span
                      className={`status-badge ${
                        account.is_active
                          ? "status-active"
                          : "status-inactive"
                      }`}
                    >
                      {account.is_active
                        ? t("active")
                        : t("inactive")}
                    </span>
                  </td>

                  <td>
                    {account.last_login
                      ? new Date(
                          account.last_login
                        ).toLocaleString(
                          tr ? "tr-TR" : "en-GB"
                        )
                      : "—"}
                  </td>

                  <td>
                    {account.id !== user.id &&
                    account.role !== "admin" &&
                    (
                      isAdmin ||
                      managerRoles.includes(
                        account.role
                      )
                    ) ? (
                      <button
                        className={`btn ${
                          account.is_active
                            ? "btn-danger"
                            : "btn-secondary"
                        }`}
                        disabled={
                          updatingId !== null
                        }
                        onClick={() =>
                          void updateUserStatus(
                            account
                          )
                        }
                      >
                        {account.is_active
                          ? tr
                            ? "Devre Dışı Bırak"
                            : "Deactivate"
                          : tr
                            ? "Etkinleştir"
                            : "Activate"}
                      </button>
                    ) : (
                      <span className="muted">
                        {tr
                          ? "Korumalı"
                          : "Protected"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p
        className="muted"
        style={{ marginTop: 20 }}
      >
        {tr
          ? "Gösterilen kullanıcı"
          : "Displayed users"}
        {": "}
        {filteredUsers.length} / {users.length}
      </p>
    </section>
  );
}
