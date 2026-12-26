import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { QRCodeSVG } from "qrcode.react";
import {
  QrCode,
  Plus,
  RefreshCw,
  Download,
  History,
  ScanLine,
  MapPin,
  Camera,
} from "lucide-react";

import { api } from "./api";
import type { Facility, Location } from "./api";
import type { User } from "./Login";
import QRScanner from "./QRScanner";

interface LocationsProps {
  user: User;
}

interface Visit {
  id: string;
  user_id: string;
  full_name?: string;
  visited_at: string;
  notes: string | null;
}

const categories = [
  "security",
  "cleaning",
  "technical",
  "parking",
  "social",
  "office",
  "other",
];

export default function Locations({
  user,
}: LocationsProps) {
  const { t, i18n } = useTranslation();

  const tr = i18n.language === "tr";
  const isAdmin = user.role === "admin";
  const canView = user.role !== "employee";
  const canCreate =
    isAdmin || user.role === "manager";

  const [locations, setLocations] =
    useState<Location[]>([]);

  const [facilities, setFacilities] =
    useState<Facility[]>([]);

  const [facilityId, setFacilityId] = useState(
    user.facility_id ?? ""
  );

  const [facilityFilter, setFacilityFilter] =
    useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");
  const [category, setCategory] = useState("other");

  const [qrToken, setQrToken] = useState("");
  const [notes, setNotes] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showScan, setShowScan] = useState(!canView);
  const [showCamera, setShowCamera] = useState(false);

  const [selectedQR, setSelectedQR] =
    useState<Location | null>(null);

  const [selectedHistory, setSelectedHistory] =
    useState<Location | null>(null);

  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(canView);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!canView) return;

    const controller = new AbortController();

    setLoading(true);
    setError("");

    Promise.all([
      api.get<Location[]>(
        "/locations",
        controller.signal
      ),
      api.get<Facility[]>(
        "/facilities",
        controller.signal
      ),
    ])
      .then(([locationData, facilityData]) => {
        if (!controller.signal.aborted) {
          setLocations(locationData);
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
  }, [canView, refreshKey, t]);

  useEffect(() => {
    if (!selectedHistory) return;

    const controller = new AbortController();

    setHistoryLoading(true);
    setVisits([]);

    api.get<Visit[]>(
      `/locations/${encodeURIComponent(selectedHistory.id)}/visits`,
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setVisits(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(t("error"));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setHistoryLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedHistory, refreshKey, t]);

  async function createLocation(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !canCreate ||
      saving ||
      !name.trim() ||
      !facilityId
    ) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.post<Location>("/locations", {
        facility_id: facilityId,
        name: name.trim(),
        description: description.trim() || null,
        building: building.trim() || null,
        floor: floor.trim() || null,
        category,
      });

      setName("");
      setDescription("");
      setBuilding("");
      setFloor("");
      setCategory("other");
      setShowForm(false);

      setSuccess(
        tr
          ? "Kontrol noktası oluşturuldu."
          : "Checkpoint created successfully."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(t("error"));
    } finally {
      setSaving(false);
    }
  }

  function handleScan(token: string) {
    setQrToken(token);
    setShowCamera(false);
    setShowScan(true);
    setError("");

    setSuccess(
      tr
        ? "QR kod okundu. Kontrolü kaydet butonuna basın."
        : "QR code scanned. Press Record Visit to continue."
    );
  }

  async function registerVisit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (saving || !qrToken.trim()) return;

    const token = qrToken.trim();

    const validUUID =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!validUUID.test(token)) {
      setSuccess("");
      setError(
        tr
          ? "Geçersiz QR kontrol noktası kodu."
          : "Invalid QR checkpoint token."
      );
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api.post("/locations/scan", {
        qr_token: token,
        notes: notes.trim() || null,
      });

      setQrToken("");
      setNotes("");

      setSuccess(
        tr
          ? "Kontrol noktası ziyareti kaydedildi."
          : "Checkpoint visit recorded."
      );

      setRefreshKey((previous) => previous + 1);
    } catch {
      setError(
        tr
          ? "Kontrol kaydedilemedi. Kodu ve yetkinizi kontrol edin."
          : "Visit could not be recorded. Check the token and your permissions."
      );
    } finally {
      setSaving(false);
    }
  }

  function downloadQR() {
    if (!selectedQR) return;

    const svg = document.getElementById(
      "bd1-checkpoint-qr"
    );

    if (!svg) return;

    const content =
      new XMLSerializer().serializeToString(svg);

    const blob = new Blob([content], {
      type: "image/svg+xml;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `BD1-${selectedQR.id}.svg`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  function facilityName(id: string) {
    return facilities.find(
      (facility) => facility.id === id
    )?.name ?? id;
  }

  const filteredLocations = locations.filter(
    (location) =>
      !facilityFilter ||
      location.facility_id === facilityFilter
  );

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{t("locations")}</h1>

          <p className="muted">
            {tr
              ? "QR kodlu saha kontrol noktaları"
              : "QR-based field checkpoints"}
          </p>
        </div>

        <div className="topbar-actions">
          {canView && (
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
            className="btn btn-secondary"
            onClick={() => {
              setShowScan(!showScan);
              setShowCamera(false);
            }}
          >
            <ScanLine size={18} />
            {t("scanQR")}
          </button>

          {canCreate && (
            <button
              className="btn btn-primary"
              onClick={() => setShowForm(!showForm)}
            >
              <Plus size={18} />
              {tr
                ? "Yeni Kontrol Noktası"
                : "New Checkpoint"}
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

      {showCamera && (
        <QRScanner
          onScan={handleScan}
          onClose={() => setShowCamera(false)}
        />
      )}

      {showScan && (
        <form
          className="card"
          onSubmit={registerVisit}
          style={{ marginBottom: 24 }}
        >
          <h2>{t("scanQR")}</h2>

          <p className="muted">
            {tr
              ? "QR kodu kamerayla okutun veya kontrol noktası kodunu manuel girin."
              : "Scan the QR code with your camera or enter the checkpoint token manually."}
          </p>

          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || showCamera}
            onClick={() => {
              setError("");
              setSuccess("");
              setShowCamera(true);
            }}
            style={{ marginBottom: 16 }}
          >
            <Camera size={20} />
            {tr
              ? "Kamerayı Aç"
              : "Open Camera"}
          </button>

          <div className="form-group">
            <label htmlFor="qr-token">
              {tr
                ? "Kontrol Noktası Kodu"
                : "Checkpoint Token"}
            </label>

            <input
              id="qr-token"
              value={qrToken}
              onChange={(event) =>
                setQrToken(event.target.value)
              }
              maxLength={36}
              autoComplete="off"
              required
              disabled={saving}
            />
          </div>

          <div className="form-group">
            <label htmlFor="visit-notes">
              {t("notes")}
            </label>

            <textarea
              id="visit-notes"
              value={notes}
              onChange={(event) =>
                setNotes(event.target.value)
              }
              rows={3}
              maxLength={2000}
              disabled={saving}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={
              saving ||
              showCamera ||
              !qrToken.trim()
            }
          >
            <ScanLine size={18} />
            {saving
              ? t("loading")
              : tr
                ? "Kontrolü Kaydet"
                : "Record Visit"}
          </button>
        </form>
      )}

      {showForm && canCreate && (
        <form
          className="card"
          onSubmit={createLocation}
          style={{ marginBottom: 24 }}
        >
          <h2>
            {tr
              ? "Yeni Kontrol Noktası"
              : "New Checkpoint"}
          </h2>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="location-name">
                {t("name")}
              </label>

              <input
                id="location-name"
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
                maxLength={200}
                required
                disabled={saving}
              />
            </div>

            <div className="form-group">
              <label htmlFor="location-facility">
                {t("facility")}
              </label>

              <select
                id="location-facility"
                value={facilityId}
                onChange={(event) =>
                  setFacilityId(event.target.value)
                }
                required
                disabled={saving || !isAdmin}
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

            <div className="form-group">
              <label htmlFor="location-building">
                {t("building")}
              </label>

              <input
                id="location-building"
                value={building}
                onChange={(event) =>
                  setBuilding(event.target.value)
                }
                maxLength={100}
                disabled={saving}
              />
            </div>

            <div className="form-group">
              <label htmlFor="location-floor">
                {t("floor")}
              </label>

              <input
                id="location-floor"
                value={floor}
                onChange={(event) =>
                  setFloor(event.target.value)
                }
                maxLength={50}
                disabled={saving}
              />
            </div>

            <div className="form-group">
              <label htmlFor="location-category">
                {t("category")}
              </label>

              <select
                id="location-category"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value)
                }
                disabled={saving}
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {t(item)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="location-description">
              {t("description")}
            </label>

            <textarea
              id="location-description"
              value={description}
              onChange={(event) =>
                setDescription(event.target.value)
              }
              rows={3}
              maxLength={2000}
              disabled={saving}
            />
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => setShowForm(false)}
            >
              {t("cancel")}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                saving ||
                !name.trim() ||
                !facilityId
              }
            >
              {saving ? t("loading") : t("save")}
            </button>
          </div>
        </form>
      )}

      {selectedQR && canView && (
        <article
          className="card qr-card"
          style={{ marginBottom: 24 }}
        >
          <h2>{selectedQR.name}</h2>

          <p className="muted">
            {facilityName(selectedQR.facility_id)}
          </p>

          <div
            className="qr-code"
            style={{
              background: "#ffffff",
              padding: 16,
              display: "inline-block",
            }}
          >
            <QRCodeSVG
              id="bd1-checkpoint-qr"
              value={selectedQR.qr_token}
              size={240}
              level="M"
              marginSize={4}
            />
          </div>

          <p
            className="muted"
            style={{ overflowWrap: "anywhere" }}
          >
            {selectedQR.qr_token}
          </p>

          <div className="form-actions">
            <button
              className="btn btn-primary"
              onClick={downloadQR}
            >
              <Download size={18} />
              {tr
                ? "QR Kodu İndir"
                : "Download QR Code"}
            </button>

            <button
              className="btn btn-secondary"
              onClick={() => setSelectedQR(null)}
            >
              {tr ? "Kapat" : "Close"}
            </button>
          </div>
        </article>
      )}

      {selectedHistory && canView && (
        <article
          className="card"
          style={{ marginBottom: 24 }}
        >
          <header className="page-header">
            <h2>
              {selectedHistory.name}
              {" — "}
              {tr
                ? "Kontrol Geçmişi"
                : "Visit History"}
            </h2>

            <button
              className="btn btn-secondary"
              onClick={() => setSelectedHistory(null)}
            >
              {tr ? "Kapat" : "Close"}
            </button>
          </header>

          {historyLoading ? (
            <p>{t("loading")}</p>
          ) : visits.length === 0 ? (
            <p className="muted">
              {error ? t("error") : t("noData")}
            </p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t("employee")}</th>
                    <th>{t("date")}</th>
                    <th>{t("notes")}</th>
                  </tr>
                </thead>

                <tbody>
                  {visits.map((visit) => (
                    <tr key={visit.id}>
                      <td>
                        {visit.full_name ?? visit.user_id}
                      </td>

                      <td>
                        {new Date(
                          visit.visited_at
                        ).toLocaleString(i18n.language)}
                      </td>

                      <td>{visit.notes ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      )}

      {canView && (
        <>
          {isAdmin && (
            <div
              className="card"
              style={{ marginBottom: 20 }}
            >
              <div className="form-group">
                <label htmlFor="location-filter">
                  {t("facility")}
                </label>

                <select
                  id="location-filter"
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
            </div>
          )}

          {loading ? (
            <div className="card empty-state">
              {t("loading")}
            </div>
          ) : filteredLocations.length === 0 ? (
            <div className="card empty-state">
              <MapPin size={42} color="var(--primary)" />
              <p>{error ? t("error") : t("noData")}</p>
            </div>
          ) : (
            <div className="dashboard-grid">
              {filteredLocations.map((location) => (
                <article
                  className="card"
                  key={location.id}
                >
                  <QrCode
                    size={32}
                    color="var(--primary)"
                  />

                  <h2>{location.name}</h2>

                  <p className="muted">
                    {facilityName(location.facility_id)}
                  </p>

                  <p>
                    {[
                      location.building,
                      location.floor,
                    ].filter(Boolean).join(" / ") || "—"}
                  </p>

                  <p>{t(location.category)}</p>

                  <span
                    className={`status-badge ${
                      location.is_active
                        ? "status-active"
                        : "status-inactive"
                    }`}
                  >
                    {location.is_active
                      ? t("active")
                      : t("inactive")}
                  </span>

                  {location.description && (
                    <p className="muted">
                      {location.description}
                    </p>
                  )}

                  <div
                    className="form-actions"
                    style={{ flexWrap: "wrap" }}
                  >
                    <button
                      className="btn btn-primary"
                      onClick={() => {
                        setSelectedQR(location);
                        setSelectedHistory(null);
                      }}
                    >
                      <QrCode size={16} />
                      {t("generateQR")}
                    </button>

                    <button
                      className="btn btn-secondary"
                      onClick={() => {
                        setSelectedHistory(location);
                        setSelectedQR(null);
                      }}
                    >
                      <History size={16} />
                      {tr ? "Geçmiş" : "History"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
