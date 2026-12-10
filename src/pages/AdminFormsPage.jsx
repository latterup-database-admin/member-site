import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Copy, Plus } from "lucide-react";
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
  const [showArchived, setShowArchived] = useState(false);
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

  const visible = forms.filter((f) => showArchived || f.status !== "archived");

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin"
          className="text-sm font-semibold text-brand-navy underline"
        >
          ← Back to Admin
        </Link>
        <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-brand-junior">
          Forms
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="brand-title text-3xl text-brand-navy">Forms</h1>
          <Link to="/admin/forms/new" className="btn-primary">
            <Plus size={16} /> New Form
          </Link>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-brand-navy">
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.target.checked)}
          className="h-4 w-4 accent-brand-navy"
        />
        Show archived forms
      </label>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-brand-taupe">Loading…</p>
      ) : visible.length === 0 ? (
        <p className="text-brand-taupe">
          No forms yet. Click <strong>New Form</strong> to build one.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-brand-sand/40 text-xs uppercase tracking-wide text-brand-taupe">
              <tr>
                <th className="px-4 py-3">Form</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Answered</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3 text-center">Responses</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-sand/25 text-brand-navy">
              {visible.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3">
                    <Link
                      to={`/admin/forms/${f.id}`}
                      className="font-semibold underline-offset-2 hover:underline"
                    >
                      {f.title}
                                        {f.system_key && (
                    <span className="ml-2 rounded-full bg-brand-sky/20 px-2 py-0.5 text-xs font-bold text-brand-navy">System form</span>
                  )}
                    </Link>
                    <p className="text-xs text-brand-taupe">
                                          {f.system_key ? `/${f.slug}` : `/${f.audience === "public" ? "f" : "forms"}/${f.slug}`} ·{" "}
                      {AUDIENCE[f.audience]}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold capitalize ${STATUS_TONE[f.status]}`}
                    >
                      {f.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-brand-taupe">
                    {SCOPE[f.response_scope]}
                  </td>
                  <td className="px-4 py-3 text-xs text-brand-taupe">
                    {f.opens_at || f.closes_at
                      ? `${formatDate(f.opens_at) || "Now"} – ${formatDate(f.closes_at) || "no end"}`
                      : "Always open"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Link
                      to={`/admin/forms/${f.id}/responses`}
                      className="font-semibold underline"
                    >
                      {f.response_count}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {!f.system_key && (
                        <>
                          {f.status !== "published" && f.status !== "archived" && (
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => run(() => setAdminFormStatus(f.id, "published"))}
                            >
                              {f.status === "closed" ? "Reopen" : "Publish"}
                            </button>
                          )}
                          {f.status === "published" && (
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => run(() => setAdminFormStatus(f.id, "closed"))}
                            >
                              Close
                            </button>
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setDuplicating(f)}
                      >
                        <Copy size={14} /> Duplicate
                      </button>

                      {!f.system_key && (
                        f.status !== "archived" ? (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => run(() => setAdminFormStatus(f.id, "archived"))}
                          >
                            Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => run(() => setAdminFormStatus(f.id, "draft"))}
                          >
                            Restore
                          </button>
                        )
                      )}

                      {f.response_count === 0 && !f.system_key && (
                        <button
                          type="button"
                          className="btn-danger"
                          onClick={() => setDeleting(f)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {duplicating && (
        <DuplicateDialog
          form={duplicating}
          onClose={() => setDuplicating(null)}
          onCreated={(id) => navigate(`/admin/forms/${id}`)}
        />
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
