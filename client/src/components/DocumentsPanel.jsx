// Jana — Documents tab: tickets, booking confirmations and photos (UC-21).
// Every member can upload, open and download. On a phone the file picker also
// offers the camera.
import { useEffect, useRef, useState } from "react";
import { useToast } from "../lib/toastContext";
import { Button } from "./Button.jsx";
import Icon from "./Icon.jsx";
import "./DocumentsPanel.css";

// Same rules as the server (lib/documents.js), checked here first to save an upload.
const TYPES = { "image/jpeg": "JPG", "image/png": "PNG", "application/pdf": "PDF" };
const MAX_BYTES = 5 * 1024 * 1024;
const FILE_ERROR = "File must be a JPG, PNG or PDF up to 5 MB";

const sizeLabel = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
const dateLabel = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function DocumentsPanel({ tripId, version }) {
  const [documents, setDocuments] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const toast = useToast();
  const url = `/api/trips/${tripId}/documents`;

  // background = a live update: if it fails, keep what's on the screen
  async function load({ background = false } = {}) {
    try {
      const res = await fetch(url);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setDocuments(body.documents);
      setLoadError("");
    } catch (err) {
      if (!background) setLoadError(err.message || "Couldn't load the documents. Please try again.");
    }
  }

  // Load on open and after a live update. load() only sets state after the fetch resolves.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load({ background: documents !== null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, version]);

  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = ""; // so the same file can be chosen again after an error
    if (!file) return;
    setUploadError("");
    if (!TYPES[file.type] || file.size > MAX_BYTES) return setUploadError(FILE_ERROR);

    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(url, { method: "POST", body: form });
      const body = await res.json();
      if (res.ok) {
        toast("Document added");
        load({ background: true });
      } else {
        setUploadError(body.error);
      }
    } catch {
      setUploadError("Couldn't upload the file. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const uploadButton = (
    <Button onClick={() => input.current.click()} disabled={busy}>
      <Icon name="upload" size={16} strokeWidth={2} />{busy ? "Uploading…" : "Upload"}
    </Button>
  );

  return (
    <section>
      <div className="trip-panel__head">
        <h2 className="trip-panel__title">Documents</h2>
        {documents?.length > 0 && uploadButton}
      </div>
      <p className="docs__hint">Tickets, booking confirmations and photos. Only members of this trip can see them. JPG, PNG or PDF, up to 5 MB each.</p>
      <input ref={input} type="file" accept={Object.keys(TYPES).join(",")} onChange={upload} hidden aria-label="Choose a file to upload" />
      {uploadError && <p className="alert docs__error" role="alert">{uploadError}</p>}

      {loadError ? (
        <p className="alert docs__error" role="alert">{loadError}</p>
      ) : !documents ? (
        <p className="docs__hint">Loading documents…</p>
      ) : documents.length === 0 ? (
        <div className="itin-empty">
          <p>No documents yet. Add the first ticket or booking.</p>
          {uploadButton}
        </div>
      ) : (
        <ul className="docs__list">
          {documents.map((d) => (
            <li key={d.id} className="docs__row">
              <span className="docs__icon"><Icon name={d.mimeType === "application/pdf" ? "file" : "image"} /></span>
              <div className="docs__body">
                <a className="docs__name" href={`${url}/${d.id}/file`} target="_blank" rel="noreferrer">{d.name}</a>
                <div className="docs__meta">{TYPES[d.mimeType]} · {sizeLabel(d.size)} · Added by {d.uploadedBy} · {dateLabel(d.createdAt)}</div>
              </div>
              <a className="docs__download" href={`${url}/${d.id}/file?download=1`} download aria-label={`Download ${d.name}`}>
                <Icon name="download" size={18} strokeWidth={2} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
