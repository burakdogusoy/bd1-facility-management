import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  LayoutDashboard,
  Building2,
  Users as UsersIcon,
  ClipboardList,
  Wrench,
  QrCode,
  BarChart3,
  ShieldCheck,
  Settings,
  LogOut,
  Globe,
  Sun,
  Moon,
} from "lucide-react";

import Login from "./Login";
import DemoPreview from "./DemoPreview";
import type { Session, User } from "./Login";

import Dashboard from "./Dashboard";
import Facilities from "./Facilities";
import Employees from "./Employees";
import Tasks from "./Tasks";
import Faults from "./Faults";
import Locations from "./Locations";
import Reports from "./Reports";
import Users from "./Users";

import {
  setAccessToken,
  setUnauthorizedHandler,
} from "./api";

type Role = User["role"];

type Page =
  | "dashboard"
  | "facilities"
  | "employees"
  | "tasks"
  | "faults"
  | "locations"
  | "reports"
  | "users"
  | "settings";

type Theme = "dark" | "light";

const managementRoles: Role[] = [
  "admin",
  "manager",
  "supervisor",
];

const allRoles: Role[] = [
  "admin",
  "manager",
  "supervisor",
  "employee",
];

const navigation = [
  {
    page: "dashboard" as Page,
    icon: LayoutDashboard,
    roles: managementRoles,
  },
  {
    page: "facilities" as Page,
    icon: Building2,
    roles: managementRoles,
  },
  {
    page: "employees" as Page,
    icon: UsersIcon,
    roles: managementRoles,
  },
  {
    page: "tasks" as Page,
    icon: ClipboardList,
    roles: allRoles,
  },
  {
    page: "faults" as Page,
    icon: Wrench,
    roles: allRoles,
  },
  {
    page: "locations" as Page,
    icon: QrCode,
    roles: allRoles,
  },
  {
    page: "reports" as Page,
    icon: BarChart3,
    roles: managementRoles,
  },
  {
    page: "users" as Page,
    icon: ShieldCheck,
    roles: ["admin", "manager"] as Role[],
  },
  {
    page: "settings" as Page,
    icon: Settings,
    roles: allRoles,
  },
];

function initialPage(role: Role): Page {
  return role === "employee"
    ? "tasks"
    : "dashboard";
}

function initialTheme(): Theme {
  try {
    return localStorage.getItem("bd1-theme") === "light"
      ? "light"
      : "dark";
  } catch {
    return "dark";
  }
}

export default function App() {
  const { t, i18n } = useTranslation();

  const [session, setSession] =
    useState<Session | null>(null);

  const [page, setPage] =
    useState<Page>("dashboard");

  const [theme, setTheme] =
    useState<Theme>(initialTheme);

  const [sessionExpired, setSessionExpired] =
    useState(false);

  const tr = i18n.language === "tr";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem("bd1-theme", theme);
    } catch {
      // Theme remains available for this session.
    }
  }, [theme]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(null);
      setSession(null);
      setSessionExpired(true);
    });

    return () => {
      setUnauthorizedHandler(() => {});
    };
  }, []);

  function handleLogin(nextSession: Session) {
    setAccessToken(nextSession.access_token);
    setSession(nextSession);
    setSessionExpired(false);
    setPage(initialPage(nextSession.user.role));
  }

  function handleLogout() {
    setAccessToken(null);
    setSession(null);
    setSessionExpired(false);
    setPage("dashboard");
  }

  function toggleTheme() {
    setTheme((previous) =>
      previous === "dark" ? "light" : "dark"
    );
  }

  function toggleLanguage() {
    void i18n.changeLanguage(
      tr ? "en" : "tr"
    );
  }

  if (window.location.pathname === "/demo") {
    return <DemoPreview />;
  }

  if (!session) {
    return (
      <>
        {sessionExpired && (
          <div
            className="error-message"
            role="alert"
            style={{
              position: "fixed",
              top: 16,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 1000,
              maxWidth: "90vw",
            }}
          >
            {t("sessionExpired")}
          </div>
        )}

        <Login onLogin={handleLogin} />
      </>
    );
  }

  const user = session.user;

  const visibleNavigation = navigation.filter(
    (item) => item.roles.includes(user.role)
  );

  function navigate(nextPage: Page) {
    const allowed = navigation.some(
      (item) =>
        item.page === nextPage &&
        item.roles.includes(user.role)
    );

    if (allowed) {
      setPage(nextPage);
      window.scrollTo(0, 0);
    }
  }

  function renderSettings() {
    return (
      <section>
        <header className="page-header">
          <div>
            <h1>{t("settings")}</h1>

            <p className="muted">
              {tr
                ? "Hesap ve uygulama tercihleri"
                : "Account and application preferences"}
            </p>
          </div>
        </header>

        <div className="chart-grid">
          <article className="card">
            <h2>
              {tr
                ? "Hesap Bilgileri"
                : "Account Information"}
            </h2>

            <div className="form-group">
              <label>{t("fullName")}</label>
              <strong>{user.full_name}</strong>
            </div>

            <div className="form-group">
              <label>{t("email")}</label>
              <span>{user.email}</span>
            </div>

            <div className="form-group">
              <label>{t("role")}</label>

              <span
                className="status-badge status-active"
              >
                {t(user.role)}
              </span>
            </div>
          </article>

          <article className="card">
            <h2>
              {tr
                ? "Görünüm ve Dil"
                : "Appearance and Language"}
            </h2>

            <div className="form-group">
              <label htmlFor="settings-language">
                {t("language")}
              </label>

              <select
                id="settings-language"
                value={tr ? "tr" : "en"}
                onChange={(event) =>
                  void i18n.changeLanguage(
                    event.target.value
                  )
                }
              >
                <option value="tr">
                  Türkçe
                </option>

                <option value="en">
                  English
                </option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="settings-theme">
                {t("theme")}
              </label>

              <select
                id="settings-theme"
                value={theme}
                onChange={(event) =>
                  setTheme(
                    event.target.value as Theme
                  )
                }
              >
                <option value="dark">
                  {t("dark")}
                </option>

                <option value="light">
                  {t("light")}
                </option>
              </select>
            </div>
          </article>

          <article className="card">
            <img
              src="/logo.png"
              alt="Burak Dogusoy"
              style={{
                width: 100,
                height: 100,
                objectFit: "contain",
                borderRadius: 12,
              }}
            />

            <h2>BD1 Facility Management</h2>

            <p className="muted">
              {tr
                ? "Açık kaynak tesis yönetimi platformu"
                : "Open-source facility management platform"}
            </p>

            <p>Version 0.1.0-dev</p>

            <p>Apache License 2.0</p>

            <a
              href="https://burakdogusoy.net"
              target="_blank"
              rel="noopener noreferrer"
            >
              burakdogusoy.net
            </a>

            <a
              href="https://github.com/burakdogusoy/bd1-facility-management"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub Repository
            </a>
          </article>

          <article className="card">
            <h2>
              {tr
                ? "Oturum Güvenliği"
                : "Session Security"}
            </h2>

            <p className="muted">
              {tr
                ? "Güvenliğiniz için erişim anahtarı tarayıcının kalıcı depolama alanına kaydedilmez."
                : "For your security, the access token is not stored in persistent browser storage."}
            </p>

            <button
              className="btn btn-danger"
              onClick={handleLogout}
            >
              <LogOut size={18} />
              {t("logout")}
            </button>
          </article>
        </div>
      </section>
    );
  }

  function renderPage() {
    const allowed = visibleNavigation.some(
      (item) => item.page === page
    );

    if (!allowed) {
      return (
        <div className="card empty-state">
          <ShieldCheck size={48} />
          <h2>{t("accessDenied")}</h2>
        </div>
      );
    }

    switch (page) {
      case "dashboard":
        return <Dashboard user={user} />;

      case "facilities":
        return <Facilities user={user} />;

      case "employees":
        return <Employees user={user} />;

      case "tasks":
        return <Tasks user={user} />;

      case "faults":
        return <Faults user={user} />;

      case "locations":
        return <Locations user={user} />;

      case "reports":
        return <Reports user={user} />;

      case "users":
        return <Users user={user} />;

      case "settings":
        return renderSettings();

      default:
        return null;
    }
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <img
            src="/logo.png"
            alt="Burak Dogusoy"
            className="brand-logo"
          />

          <div>
            <div className="brand-title">
              BD1
            </div>

            <div className="brand-subtitle">
              Facility Management
            </div>
          </div>
        </div>

        <nav
          className="sidebar-nav"
          aria-label={
            tr ? "Ana menü" : "Main navigation"
          }
        >
          {visibleNavigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.page}
                className={`nav-item ${
                  page === item.page
                    ? "active"
                    : ""
                }`}
                aria-current={
                  page === item.page
                    ? "page"
                    : undefined
                }
                onClick={() =>
                  navigate(item.page)
                }
              >
                <Icon size={20} />

                <span>{t(item.page)}</span>
              </button>
            );
          })}
        </nav>

        <footer className="sidebar-footer">
          <div className="muted">
            BD1 v0.1.0-dev
          </div>

          <a
            href="https://burakdogusoy.net"
            target="_blank"
            rel="noopener noreferrer"
          >
            burakdogusoy.net
          </a>

          <button
            className="nav-item"
            onClick={handleLogout}
          >
            <LogOut size={20} />
            <span>{t("logout")}</span>
          </button>
        </footer>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <strong>{t("operationCenter")}</strong>

            <div className="muted">
              {user.full_name}
              {" · "}
              {t(user.role)}
            </div>
          </div>

          <div className="topbar-actions">
            <button
              className="btn btn-secondary"
              onClick={toggleLanguage}
              aria-label={t("language")}
              title={t("language")}
            >
              <Globe size={18} />
              {tr ? "EN" : "TR"}
            </button>

            <button
              className="btn btn-secondary"
              onClick={toggleTheme}
              aria-label={t("theme")}
              title={t("theme")}
            >
              {theme === "dark"
                ? <Sun size={18} />
                : <Moon size={18} />}
            </button>

            <button
              className="btn btn-secondary"
              onClick={handleLogout}
              aria-label={t("logout")}
              title={t("logout")}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <div className="page-content" key={page}>
          {renderPage()}
        </div>
      </main>
    </div>
  );
}
