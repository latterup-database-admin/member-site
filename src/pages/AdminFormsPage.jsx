import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, MoreHorizontal, Plus } from "lucide-react";
import {
  loadAdminForms,
  setAdminFormStatus,
  deleteAdminForm,
  duplicateAdminForm,
  slugify,
} from "../data/adminForms";
import AgreementEditorModal from "../components/admin/AgreementEditorModal";

const STATUS_TONE = {
  draft: "bg-brand-sand/20 text-brand-taupe",
  published: "bg-emerald-50 text-emerald-700",
  closed: "bg-brand-gold/15 text-brand-navy",
  archived: "bg-brand-sand/20 text-brand-taupe",
};

const SCOPE = {
  household: "Once per family",
  person: "Once per person",
  student: "Once per student",
  public: "Public",
};

const AUDIENCE = {
  everyone: "Everyone",
  youth_families: "Families with Youth",
  junior_families: "Families with Juniors",
  adults: "Adults",
  youth_students: "Youth students",
  roles: "Specific roles",
  public: "Public",
};

function formatDate(value) {
  return value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";
}

function DuplicateDialog({ form, onClose, onCreated }) {
  const nextYear = new Date().getFullYear() + 1;
  const suggestedTitle = form.title.match(/\b20\d\d\b/)
    ? form.title.replace(/\b20\d\d\b/, String(nextYear))
    : form.title;
  const suggestSlug = (title) =>
    slugify(/\b20\d\d\b/.test(title) ? title : `${title} ${nextYear}`);

  const [title, setTitle] = useState(suggestedTitle);
  const [slug, setSlug] = useState(suggestSlug(suggestedTitle));
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    setSaving(true);
    setError("");
    try {
      const id = await duplicateAdminForm(form.id, slug, title);
      onCreated(id);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <AgreementEditorModal
      open
      title="Duplicate Form"
      onClose={() => !saving && onClose()}
      saving={saving}
    >
      <div className="space-y-4">
        <p className="text-sm text-brand-taupe">
          Copies every section, question and condition from{" "}
          <strong className="text-brand-navy">{form.title}</strong> into a new
          draft. Responses and dates aren't copied.
        </p>
        <label className="block text-sm font-semibold text-brand-navy">
          Title
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(suggestSlug(e.target.value));
            }}
            className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 font-normal"
          />
        </label>
        <label className="block text-sm font-semibold text-brand-navy">
          Link name
          <input
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 font-normal"
          />
          <span className="mt-1 block text-xs font-normal text-brand-taupe">
            Lowercase letters, numbers and dashes. Must be different from every
            other form.
          </span>
        </label>
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-brand-sand/40 pt-4">
          <button
            type="button"
            className="btn-secondary"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={saving || !title.trim() || !slug.trim()}
            onClick={create}
          >
            {saving ? "Copying…" : "Create Copy"}
          </button>
        </div>
      </div>
    </AgreementEditorModal>
  );
}

function DeleteDialog({ form, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false);
  return (
    <AgreementEditorModal
      open
      title="Delete Form"
      onClose={() => !busy && onClose()}
      saving={busy}
    >
      <div className="space-y-4">
        <p className="text-sm text-brand-navy">
          Delete <strong>{form.title}</strong>? This can't be undone.
        </p>
        <div className="flex justify-end gap-3 border-t border-brand-sand/40 pt-4">
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm();
            }}
          >
            {busy ? "Deleting…" : "Delete Form"}
          </button>
        </div>
      </div>
    </AgreementEditorModal>
  );
}

export default function AdminFormsPage() {
  const navigate = useNavigate();
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState("current");
  const [reloadKey, setReloadKey] = useState(0);
  const [duplicating, setDuplicating] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    setLoading(true);
    loadAdminForms()
      .then(setForms)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  async function run(action) {
    setError("");
    try {
      await action();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  const archivedCount = forms.filter((f) => f.status === "archived").length;
  const visible = forms.filter((f) => (view === "archived" ? f.status === "archived" : f.status !== "archived"));

  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="brand-title text-3xl text-brand-navy">Forms</h1>
            <p className="mt-1 text-sm text-brand-taupe">Forms for members, families and students, plus the public interest form and application.</p>
          </div>
          <Link to="/admin/forms/new" className="btn-primary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
            <Plus size={15} /> New form
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {[
          ["current", "Current", forms.length - archivedCount],
          ["archived", "Archived", archivedCount],
        ].map(([key, label, n]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`focus-ring rounded-full border px-3 py-1.5 text-sm font-bold transition ${
              view === key ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 bg-white text-brand-navy hover:border-brand-sky"
            }`}
          >
            {label} <span className={view === key ? "text-white/70" : "text-brand-taupe"}>{n}</span>
          </button>
        ))}
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}

      {loading ? (
        <p className="text-brand-taupe">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-brand-sand/60 bg-white p-6 text-center text-sm text-brand-taupe">
          {view === "archived" ? "No archived forms." : <>No forms yet. Click <strong>New form</strong> to build one.</>}
        </p>
      ) : (
        <ul className="divide-y divide-brand-sand/30 rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
          {visible.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <Link to={`/admin/forms/${f.id}`} className="font-extrabold text-brand-navy underline-offset-2 hover:underline">
                    {f.title}
                  </Link>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${STATUS_TONE[f.status]}`}>{f.status}</span>
                  {f.system_key && <span className="rounded-full bg-brand-sky/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-navy">System</span>}
                </p>
                <p className="mt-0.5 text-xs text-brand-taupe">
                  {[
                    AUDIENCE[f.audience],
                    f.response_scope !== "public" && SCOPE[f.response_scope],
                    f.opens_at || f.closes_at ? `${formatDate(f.opens_at) || "Now"} – ${formatDate(f.closes_at) || "no end"}` : "Always open",
                    f.system_key ? `/${f.slug}` : `/${f.audience === "public" ? "f" : "forms"}/${f.slug}`,
                  ].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Link to={`/admin/forms/${f.id}/responses`} className="text-sm font-bold text-brand-navy underline-offset-2 hover:underline">
                {f.response_count} {f.response_count === 1 ? "response" : "responses"}
              </Link>
              <RowMenu
                items={[
                  !f.system_key && f.status !== "published" && f.status !== "archived" && {
                    label: f.status === "closed" ? "Reopen" : "Publish",
                    onClick: () => run(() => setAdminFormStatus(f.id, "published")),
                  },
                  !f.system_key && f.status === "published" && { label: "Close", onClick: () => run(() => setAdminFormStatus(f.id, "closed")) },
                  { label: "Duplicate", onClick: () => setDuplicating(f) },
                  !f.system_key && f.status !== "archived" && { label: "Archive", onClick: () => run(() => setAdminFormStatus(f.id, "archived")) },
                  !f.system_key && f.status === "archived" && { label: "Restore as draft", onClick: () => run(() => setAdminFormStatus(f.id, "draft")) },
                  f.response_count === 0 && !f.system_key && { label: "Delete", danger: true, onClick: () => setDeleting(f) },
                ].filter(Boolean)}
              />
            </li>
          ))}
        </ul>
      )}
      {duplicating && (
        <DuplicateDialog form={duplicating} onClose={() => setDuplicating(null)} onCreated={(id) => navigate(`/admin/forms/${id}`)} />
      )}
      {deleting && (
        <DeleteDialog
          form={deleting}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await run(() => deleteAdminForm(deleting.id));
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

// Small "⋯" menu for a row's actions.
function RowMenu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  if (items.length === 0) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="More actions"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-brand-navy hover:bg-brand-sand/15"
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-brand-sand/50 bg-white py-1 shadow-lg">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-semibold hover:bg-brand-sand/10 ${item.danger ? "text-[#9f3d39]" : "text-brand-navy"}`}
            >
              {item.icon && <item.icon size={14} />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
