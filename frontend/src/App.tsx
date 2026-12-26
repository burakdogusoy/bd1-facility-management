import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  LayoutDashboard,
  Building2,
  Users,
  ClipboardList,
  Wrench,
  QrCode,
  ChartBar,
  ShieldCheck,
  Settings,
  LogOut,
  Globe,
  Sun,
  Moon,
  Construction,
} from "lucide-react";

import Login from "./Login";
import type { Session, User } from "./Login";
import Dashboard from "./Dashboard";

import {
  setAccessToken,
  setUnauthorizedHandler,
} from "./api";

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

const navigation = [
  {
    id: "dashboard",
    icon: LayoutDashboard,
    roles: ["admin", "manager", "supervisor"],
  },
  {
    id: "facilities",
    icon: Building2,
    roles: ["admin", "manager", "supervisor"],
  },
  {
    id: "employees",
    icon: Users,
    roles: ["admin", "manager", "supervisor"],
  },
  {
    id: "tasks",
    icon: ClipboardList,
    roles: ["admin", "manager", "supervisor", "employee"],
  },
  {
    id: "faults",
    icon: Wrench,
    roles: ["admin", "manager", "supervisor", "employee"],
  },
  {
    id: "locations",
    icon: QrCode,
    roles: ["admin", "manager", "supervisor", "employee"],
  },
  {
    id: "reports",
    icon: ChartBar,
    roles: ["admin", "manager", "supervisor"],
  },
  {
    id: "users",
    icon: ShieldCheck,
    roles: ["admin", "manager"],
  },
  {
    id: "settings",
    icon: Settings,
    roles: ["admin", "manager", "supervisor", "employee"],
  },
] as const;

function initialPage(user: User): Page {
  return user.role === "employee"
    ? "tasks"
    : "dashboard";
}

export default function App() {
  const { t, i18n } = useTranslation();

  const [session, setSession] =
    useState<Session | null>(null);

  const [page, setPage] =
    useState<Page>("dashboard");

  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem("bd1-theme") === "light"
      ? "light"
      : "dark"
  );

  const [expired, setExpired] = useState(false);

  const isTurkish = i18n.language === "tr";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("bd1-theme", theme);
  }, [theme]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(null);
      setSession(null);
      setExpired(true);
    });

    return () => setUnauthorizedHandler(null);
  }, []);

  function handleLogin(newSession: Session) {
    setAccessToken(newSession.access_token);
    setSession(newSession);
    setPage(initialPage(newSession.user));
    setExpired(false);
  }

  function handleLogout() {
    setAccessToken(null);
    setSession(null);
    setPage("dashboard");
    setExpired(false);
  }

  function toggleLanguage() {
    void i18n.changeLanguage(
      isTurkish ? "en" : "tr"
    );
  }

  function toggleTheme() {
    setTheme((current) =>
      current === "dark" ? "light" : "dark"
    );
  }

  if (!session) {
    return (
      <>
        {expired && (
          <div
            className="error-message"
            role="alert"
            style={{
              textAlign: "center",
              margin: 16,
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
    (item) =>
      (item.roles as readonly string[])
        .includes(user.role)
  );

  const allowedPage = visibleNavigation.some(
    (item) => item.id === page
  );

  function renderPage() {
    if (!allowedPage) {
      return (
        <div className="error-message" role="alert">
          {t("accessDenied")}
        </div>
      );
    }

    if (page === "dashboard") {
      return <Dashboard user={user} />;
    }

    if (page === "settings") {
      return (
        <section>
          <h1>{t("settings")}</h1>

          <div className="card">
            <h2>{t("fullName")}</h2>
            <p>{user.full_name}</p>

            <h2>{t("email")}</h2>
            <p>{user.email}</p>

            <h2>{t("role")}</h2>
            <p>{t(user.role)}</p>

            <hr
              style={{
                border: 0,
                borderTop: "1px solid var(--border)",
                margin: "24px 0",
              }}
            />

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="language">
                  {t("language")}
                </label>

                <select
                  id="language"
                  value={isTurkish ? "tr" : "en"}
                  onChange={(event) =>
                    void i18n.changeLanguage(
                      event.target.value
                    )
                  }
                >
                  <option value="tr">Türkçe</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="theme">
                  {t("theme")}
                </label>

                <select
                  id="theme"
                  value={theme}
                  onChange={(event) =>
                    setTheme(event.target.value as Theme)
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
            </div>
          </div>
        </section>
      );
    }

    return (
      <section>
        <h1>{t(page)}</h1>

        <div className="card empty-state">
          <Construction
            size={48}
            color="var(--primary)"
          />

          <h2 style={{ marginTop: 16 }}>
            {isTurkish
              ? "Modül geliştiriliyor"
              : "Module under development"}
          </h2>

          <p>
            {isTurkish
              ? "Bu ekran sonraki sürümde tamamlanacaktır."
              : "This screen will be completed in a future update."}
          </p>
        </div>
      </section>
    );
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <img
            className="brand-logo"
            src="/logo.png"
            alt="Burak Dogusoy"
          />

          <div>
            <div className="brand-title">BD1</div>

            <div className="brand-subtitle">
              FACILITY MANAGEMENT
            </div>
          </div>
        </div>

        <nav
          className="sidebar-nav"
          aria-label={t("appName")}
        >
          {visibleNavigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                className={
                  page === item.id
                    ? "nav-item active"
                    : "nav-item"
                }
                aria-current={
                  page === item.id
                    ? "page"
                    : undefined
                }
                onClick={() => setPage(item.id)}
              >
                <Icon size={19} />
                {t(item.id)}
              </button>
            );
          })}
        </nav>

        <footer className="sidebar-footer">
          <p>BD1 · v0.1.0-dev</p>
          <p>Developed by Burak Doğusoy</p>

          <a
            href="https://burakdogusoy.net"
            target="_blank"
            rel="noopener noreferrer"
          >
            burakdogusoy.net
          </a>
        </footer>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <strong>{user.full_name}</strong>

            <div
              className="muted"
              style={{ fontSize: 12 }}
            >
              {t(user.role)}
            </div>
          </div>

          <div className="topbar-actions">
            <button
              className="btn btn-secondary"
              onClick={toggleLanguage}
              aria-label={t("language")}
            >
              <Globe size={17} />
              {isTurkish ? "EN" : "TR"}
            </button>

            <button
              className="btn btn-secondary"
              onClick={toggleTheme}
              aria-label={t("theme")}
            >
              {theme === "dark"
                ? <Sun size={18} />
                : <Moon size={18} />}
            </button>

            <button
              className="btn btn-secondary"
              onClick={handleLogout}
            >
              <LogOut size={17} />
              {t("logout")}
            </button>
          </div>
        </header>

        <main className="page-content">
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
