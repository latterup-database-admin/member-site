import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CalendarDays, ClipboardList, HandHeart, Users } from "lucide-react";
import { loadMyForms } from "../../data/forms";

// Dashboard → "Important Links" tiles. Forms and Directory live here (not in the side menu).
// The Forms tile shows a count, and says so, when a form is waiting for someone in the family.

const LINKS = [
  { to: "/classes", label: "Browse Classes", detail: "Search the current catalog", icon: BookOpen, accent: "text-brand-gold" },
  { to: "/registration", label: "Registration", detail: "Enroll students & waitlists", icon: CalendarDays, accent: "text-brand-sky" },
  { to: "/contributions", label: "Contributions", detail: "Opportunities & approvals", icon: HandHeart, accent: "text-brand-junior" },
  { to: "/forms", label: "Forms", detail: "Sign-ups, permission slips & surveys", icon: ClipboardList, accent: "text-brand-gold", forms: true },
  { to: "/directory", label: "Directory", detail: "Find Latter UP families", icon: Users, accent: "text-brand-sky" },
];

export default function ImportantLinks() {
  const [formsWaiting, setFormsWaiting] = useState(0);

  useEffect(() => {
    let active = true;
    loadMyForms()
      .then((forms) => {
        if (!active) return;
        setFormsWaiting(
          (forms ?? []).filter((f) => f.is_open && f.can_answer !== false && f.targets?.some((t) => !t.submitted)).length,
        );
      })
      .catch(() => {}); // the count is a hint; the Forms page shows any error
    return () => {
      active = false;
    };
  }, []);

  return (
    <section>
      <div className="mb-3">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-brand-junior">Start here</p>
        <h2 className="brand-title text-2xl text-brand-navy">Important Links</h2>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {LINKS.map(({ to, label, detail, icon: Icon, accent, forms }) => {
          const count = forms ? formsWaiting : 0;
          return (
            <Link
              key={to}
              to={to}
              className={`focus-ring group relative rounded-2xl border bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-sky hover:shadow-md ${
                count > 0 ? "border-brand-junior/60" : "border-brand-sand/45"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="relative grid h-10 w-10 place-items-center rounded-xl bg-brand-navy">
                  <Icon size={20} className={accent} />
                  {count > 0 && (
                    <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-brand-junior px-1 text-[11px] font-extrabold text-white ring-2 ring-white">
                      {count}
                    </span>
                  )}
                </div>
                <ArrowRight size={17} className="mt-1 text-brand-taupe transition group-hover:translate-x-1 group-hover:text-brand-navy" />
              </div>

              <p className="mt-4 font-extrabold text-brand-navy">{label}</p>
              <p className={`mt-0.5 text-sm ${count > 0 ? "font-bold text-[#9f3d39]" : "text-brand-taupe"}`}>
                {count > 0 ? `${count} ${count === 1 ? "form needs" : "forms need"} your response` : detail}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}