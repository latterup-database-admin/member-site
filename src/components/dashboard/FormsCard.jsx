import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, FileText } from "lucide-react";
import { loadMyForms } from "../../data/forms";

export default function FormsCard() {
  const [waiting, setWaiting] = useState([]);

  useEffect(() => {
    loadMyForms()
      .then((forms) => setWaiting(forms.filter((f) => f.is_open && f.can_answer && f.targets.some((t) => !t.submitted))))
      .catch(() => setWaiting([]));
  }, []);

  if (waiting.length === 0) return null;

  return (
    <div className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-brand-junior">Forms</p>
          <p className="mt-2 text-lg font-extrabold text-brand-navy">
            {waiting.length} {waiting.length === 1 ? "form needs" : "forms need"} your response
          </p>
        </div>
        <FileText className="text-brand-sky" />
      </div>
      <ul className="mt-3 space-y-1.5">
        {waiting.slice(0, 4).map((f) => (
          <li key={f.slug}>
            <Link to={`/forms/${f.slug}`} className="text-sm font-semibold text-brand-navy underline-offset-2 hover:underline">{f.title}</Link>
          </li>
        ))}
      </ul>
      <Link to="/forms" className="focus-ring mt-4 inline-flex items-center gap-2 text-sm font-extrabold text-brand-navy hover:text-brand-junior">
        All forms <ArrowRight size={15} />
      </Link>
    </div>
  );
}