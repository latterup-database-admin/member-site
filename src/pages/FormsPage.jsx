import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadMyForms } from "../data/forms";

function formatDate(value) {
  return value ? new Date(value).toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }) : "";
}

export default function FormsPage() {
  const [forms, setForms] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadMyForms().then(setForms).catch((err) => setError(err.message));
  }, []);

  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;
  if (!forms) return <p className="text-brand-taupe">Loading…</p>;

  const open = forms.filter((f) => f.is_open);
  const past = forms.filter((f) => !f.is_open);

  const Card = ({ f }) => (
    <li className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to={`/forms/${f.slug}`} className="text-lg font-extrabold text-brand-navy underline-offset-2 hover:underline">{f.title}</Link>
          {f.description && <p className="mt-1 text-sm text-brand-taupe">{f.description}</p>}
          {f.closes_at && f.is_open && <p className="mt-1 text-xs text-brand-taupe">Closes {formatDate(f.closes_at)}</p>}
        </div>
        <Link to={`/forms/${f.slug}`} className={f.targets.every((t) => t.submitted) ? "btn-secondary" : "btn-primary"}>
          {f.targets.every((t) => t.submitted) ? (f.allow_edits && f.is_open ? "View or Edit" : "View") : "Open Form"}
        </Link>
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {f.targets.map((t, i) => (
          <li key={t.person_id ?? i} className={t.submitted ? "font-semibold text-emerald-700" : "text-brand-taupe"}>
            {t.name ? `${t.name}: ` : ""}{t.submitted ? "Submitted" : "Not started"}
          </li>
        ))}
      </ul>
    </li>
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-widest text-brand-junior">Forms</p>
        <h1 className="brand-title mt-2 text-3xl text-brand-navy">Forms</h1>
      </div>
      {open.length === 0 ? (
        <p className="text-brand-taupe">There are no open forms for you right now.</p>
      ) : (
        <ul className="space-y-4">{open.map((f) => <Card key={f.slug} f={f} />)}</ul>
      )}
      {past.length > 0 && (
        <>
          <h2 className="pt-4 text-lg font-extrabold text-brand-navy">Closed forms you answered</h2>
          <ul className="space-y-4">{past.map((f) => <Card key={f.slug} f={f} />)}</ul>
        </>
      )}
    </div>
  );
}