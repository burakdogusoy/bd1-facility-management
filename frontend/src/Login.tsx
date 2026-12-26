import { useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, LogIn, Globe } from "lucide-react";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "manager" | "supervisor" | "employee";
  facility_id: string | null;
}

export interface Session {
  access_token: string;
  token_type: string;
  user: User;
}

interface LoginProps {
  onLogin: (session: Session) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const { t, i18n } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isTurkish = i18n.language === "tr";

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      if (!response.ok) {
        setError(
          response.status === 401
            ? t("loginError")
            : t("error")
        );
        return;
      }

      const session: Session = await response.json();

      if (!session.access_token || !session.user) {
        setError(t("loginError"));
        return;
      }

      setPassword("");
      onLogin(session);
    } catch {
      setError(
        isTurkish
          ? "Sunucuya bağlanılamadı. Lütfen tekrar deneyin."
          : "Unable to connect to the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function changeLanguage() {
    void i18n.changeLanguage(isTurkish ? "en" : "tr");
    setError("");
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginBottom: 20,
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={changeLanguage}
            aria-label={t("language")}
          >
            <Globe size={16} />
            {isTurkish ? "EN" : "TR"}
          </button>
        </div>

        <div
          style={{
            textAlign: "center",
            marginBottom: 30,
          }}
        >
          <img
            src="/logo.png"
            alt="Burak Dogusoy"
            style={{
              width: 160,
              maxWidth: "100%",
              height: "auto",
              borderRadius: 12,
            }}
          />

          <h1
            style={{
              color: "var(--primary)",
              fontSize: 36,
              letterSpacing: 4,
              margin: "16px 0 0",
            }}
          >
            BD1
          </h1>

          <p
            className="muted"
            style={{
              letterSpacing: 2,
              fontSize: 11,
              marginBottom: 24,
            }}
          >
            FACILITY MANAGEMENT
          </p>

          <h2>{t("welcome")}</h2>

          <p className="muted">
            {isTurkish
              ? "Operasyon yönetim sistemine giriş yapın."
              : "Sign in to your operations management system."}
          </p>
        </div>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label htmlFor="login-email">
              {t("email")}
            </label>

            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              maxLength={254}
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">
              {t("password")}
            </label>

            <div style={{ position: "relative" }}>
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="••••••••••••"
                maxLength={1024}
                required
                disabled={loading}
                style={{ paddingRight: 48 }}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  isTurkish
                    ? showPassword
                      ? "Şifreyi gizle"
                      : "Şifreyi göster"
                    : showPassword
                      ? "Hide password"
                      : "Show password"
                }
                style={{
                  position: "absolute",
                  right: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: 0,
                  color: "var(--muted)",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {showPassword
                  ? <EyeOff size={20} />
                  : <Eye size={20} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ marginTop: 12 }}
          >
            <LogIn size={18} />
            {loading ? t("loading") : t("login")}
          </button>
        </form>

        <a
          className="btn btn-secondary"
          href="/demo"
          style={{ display: "flex", justifyContent: "center", marginTop: 14 }}
        >
          {isTurkish ? "Örnek Demoyu İncele (Ücretsiz)" : "Explore Read-Only Demo"}
        </a>

        <footer className="login-footer">
          <p>BD1 Facility Management</p>
          <p>
            Developed by Burak Doğusoy
          </p>

          <a
            href="https://burakdogusoy.net"
            target="_blank"
            rel="noopener noreferrer"
          >
            burakdogusoy.net
          </a>

          <p style={{ marginTop: 12 }}>
            Open Source Software · Apache 2.0
          </p>
        </footer>
      </section>
    </main>
  );
}
