import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, ClipboardList } from "lucide-react";
import { loadMyForms } from "../data/forms";

// Member forms: what still needs filling in first, then what's done, then closed forms.

const allDone = (f) => f.targets.length > 0 && f.targets.every((t) => t.submitted);

function closesText(value) {
  if (!value) return "";
  const d = new Date(value);
  const days = Math.ceil((d.getTime() - Date.now()) / 86400000);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (days <= 0) return "Closes today";
  if (days <= 7) return `Closes ${date} · ${days} ${days === 1 ? "day" : "days"} left`;
  return `Closes ${date}`;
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
  const todo = open.filter((f) => !allDone(f));
  const done = open.filter(allDone);
  const closed = forms.filter((f) => !f.is_open);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="brand-title flex flex-wrap items-center gap-3 text-3xl text-brand-navy">
          Forms
          {todo.length > 0 && (
            <span className="rounded-full bg-brand-gold/20 px-2.5 py-1 font-sans text-xs font-extrabold text-brand-navy">
              {todo.length} to do
            </span>
          )}
        </h1>
        <p className="mt-1 text-sm text-brand-taupe">Sign-ups, permission slips and surveys for your family.</p>
      </header>

      {open.length === 0 && closed.length === 0 && (
        <div className="rounded-2xl border border-dashed border-brand-sand/60 bg-brand-sand/5 p-6 text-center">
          <ClipboardList className="mx-auto text-brand-gold" />
          <p className="mt-2 font-extrabold text-brand-navy">No forms right now</p>
          <p className="mt-1 text-sm text-brand-taupe">When there's a form for your family, it shows up here.</p>
        </div>
      )}

      <FormGroup title="To do" forms={todo} empty={open.length > 0 ? "You're all caught up." : null} />
      <FormGroup title="Done" forms={done} />
      <FormGroup title="Closed" forms={closed} muted />
    </div>
  );
}

function FormGroup({ title, forms, empty = null, muted = false }) {
  if (!forms.length && !empty) return null;
  return (
    <section>
      <h2 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{title}</h2>
      {forms.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-brand-taupe">
          <CheckCircle2 size={16} className="text-emerald-600" /> {empty}
        </p>
      ) : (
        <ul className={`divide-y divide-brand-sand/25 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm ${muted ? "opacity-80" : ""}`}>
          {forms.map((f) => (
            <FormRow key={f.slug} form={f} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FormRow({ form: f }) {
  const done = allDone(f);
  const action = done ? (f.allow_edits && f.is_open ? "View or edit" : "View") : f.targets.some((t) => t.submitted) ? "Continue" : "Fill out";
  const named = f.targets.filter((t) => t.name);

  return (
    <li>
      <Link to={`/forms/${f.slug}`} className="focus-ring group flex items-center gap-4 px-4 py-3 transition hover:bg-brand-sand/5">
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-brand-navy">{f.title}</p>
          {f.description && <p className="mt-0.5 line-clamp-1 text-sm text-brand-taupe">{f.description}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {named.length > 0 ? (
              named.map((t, i) => (
                <span key={t.person_id ?? i} className={`inline-flex items-center gap-1 font-semibold ${t.submitted ? "text-emerald-700" : "text-brand-taupe"}`}>
                  {t.submitted ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                  {t.name}
                </span>
              ))
            ) : (
              <span className={`inline-flex items-center gap-1 font-semibold ${done ? "text-emerald-700" : "text-brand-taupe"}`}>
                {done ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                {done ? "Submitted" : "Not started"}
              </span>
            )}
            {f.is_open && f.closes_at && <span className="text-brand-taupe">{closesText(f.closes_at)}</span>}
          </div>
        </div>
        <span className={`shrink-0 ${done ? "btn-secondary" : "btn-primary"} !px-3 !py-1.5 text-sm`}>{action}</span>
      </Link>
    </li>
  );
}