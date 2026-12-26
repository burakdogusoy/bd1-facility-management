import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";

import { api } from "./api";
import type { Facility } from "./api";
import type { User } from "./Login";

interface FacilitiesProps {
  user: User;
}

export default function Facilities({
  user,
}: FacilitiesProps) {
  const { t, i18n } = useTranslation();

  const [facilities, setFacilities] =
    useState<Facility[]>([]);

  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const isAdmin = user.role === "admin";
  const isTurkish = i18n.language === "tr";

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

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
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [refreshKey, t]);

  async function createFacility(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!isAdmin || saving || !name.trim()) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.post<Facility>("/facilities", {
        name: name.trim(),
      });

      setName("");
      setShowForm(false);

      setSuccess(
        isTurkish
          ? "Tesis başarıyla oluşturuldu."
          : "Facility created successfully."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(t("error"));
    } finally {
      setSaving(false);
    }
  }

  const filteredFacilities = facilities.filter(
    (facility) =>
      facility.name
        .toLocaleLowerCase(isTurkish ? "tr" : "en")
        .includes(
          search
            .trim()
            .toLocaleLowerCase(
              isTurkish ? "tr" : "en"
            )
        )
  );

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{t("facilities")}</h1>

          <p className="muted">
            {isTurkish
              ? "Yönetilen tesis ve projeler"
              : "Managed facilities and projects"}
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

          {isAdmin && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setShowForm(!showForm);
                setSuccess("");
              }}
            >
              <Plus size={18} />
              {isTurkish
                ? "Yeni Tesis"
                : "New Facility"}
            </button>
          )}
        </div>
      </header>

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

      {showForm && isAdmin && (
        <form
          className="card"
          onSubmit={createFacility}
          style={{ marginBottom: 24 }}
        >
          <h2>
            {isTurkish
              ? "Yeni Tesis Oluştur"
              : "Create New Facility"}
          </h2>

          <div className="form-group">
            <label htmlFor="facility-name">
              {isTurkish
                ? "Tesis Adı"
                : "Facility Name"}
            </label>

            <input
              id="facility-name"
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              maxLength={200}
              required
              disabled={saving}
              placeholder={
                isTurkish
                  ? "Örn. Merkez Rezidans"
                  : "E.g. Central Residence"
              }
            />
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                setName("");
              }}
            >
              {t("cancel")}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || !name.trim()}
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
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Search size={20} color="var(--primary)" />

          <input
            aria-label={t("search")}
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder={t("search")}
          />
        </div>
      </div>

      {loading ? (
        <div className="card empty-state" role="status">
          {t("loading")}
        </div>
      ) : filteredFacilities.length === 0 ? (
        <div className="card empty-state">
          <Building2
            size={42}
            color="var(--primary)"
          />

          <p>{t("noData")}</p>
        </div>
      ) : (
        <div className="dashboard-grid">
          {filteredFacilities.map((facility) => (
            <article
              className="card"
              key={facility.id}
            >
              <Building2
                size={32}
                color="var(--primary)"
              />

              <h2 style={{ marginTop: 16 }}>
                {facility.name}
              </h2>

              <p
                className="muted"
                style={{
                  fontSize: 11,
                  overflowWrap: "anywhere",
                }}
              >
                ID: {facility.id}
              </p>
            </article>
          ))}
        </div>
      )}

      <p className="muted" style={{ marginTop: 20 }}>
        {isTurkish ? "Toplam tesis" : "Total facilities"}
        {": "}
        {facilities.length}
      </p>
    </section>
  );
}
