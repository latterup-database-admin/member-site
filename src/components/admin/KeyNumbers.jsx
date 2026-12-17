import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ClipboardList, HandHeart, RefreshCw, UserPlus, Users } from "lucide-react";
import { loadKeyNumbers } from "../../data/adminInsights";

// The row of key numbers at the top of the Admin page (current school year).
// Hidden entirely if it can't load (for example, no overview permission).

const fmt = (n) => Number(n ?? 0).toLocaleString("en-US");
const shortDate = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });

export default function KeyNumbers() {
  const [k, setK] = useState(null);
  useEffect(() => {
    let live = true;
    loadKeyNumbers().then((d) => live && setK(d)).catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!k) return null;

  const r = k.registrations ?? {};
  const c = k.contributions ?? {};
  const re = k.reenrollment;
  const now = Date.now();
  const reWhen = re?.opens_at && new Date(re.opens_at).getTime() > now
    ? `Opens ${shortDate(re.opens_at)}`
    : re?.closes_at && new Date(re.closes_at).getTime() > now
      ? `Open until ${shortDate(re.closes_at)}`
      : re?.closes_at
        ? `Closed ${shortDate(re.closes_at)}`
        : "No dates set";

  const tiles = [
    { icon: Users, label: "Families", value: fmt(k.families), note: `${fmt(k.students?.youth)} Youth · ${fmt(k.students?.junior)} Junior students`, to: "/admin/households" },
    { icon: ClipboardList, label: "Class registrations", value: fmt(r.seats), note: `${fmt(r.students)} students in ${fmt(r.classes)} classes`, to: "/admin/class-fill" },
    { icon: CheckCircle2, label: "Classes full", value: fmt(r.full), of: r.classes, note: r.waitlisted ? `${fmt(r.waitlisted)} on waitlists` : "No one on a waitlist", to: "/admin/class-fill?show=full" },
    { icon: HandHeart, label: "Contribution spots filled", value: fmt(c.filled), of: c.slots, note: `${fmt(c.families_with)} of ${fmt(c.families)} families contributing`, to: "/admin/contributions/opportunities" },
    re && { icon: RefreshCw, label: `${re.school_year} re-enrollment`, value: fmt(re.done), of: re.of, note: `${re.started ? `${fmt(re.started)} in progress · ` : ""}${reWhen}`, to: "/admin/membership-enrollment" },
    { icon: UserPlus, label: "Admissions in progress", value: fmt(k.admissions_in_progress), note: "Families moving through the steps", to: "/admin/admissions" },
  ].filter(Boolean);

  return (
    <section aria-labelledby="key-numbers">
      <h2 id="key-numbers" className="mb-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-brand-taupe">
        {k.school_year} at a glance
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <Link key={t.label} to={t.to}
            className="focus-ring group flex flex-col rounded-2xl border border-brand-sand/40 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand-sky/70 hover:shadow-md">
            <span className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-brand-taupe">{t.label}</span>
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-sky/20 text-brand-navy transition group-hover:bg-brand-sky/35">
                <t.icon size={15} />
              </span>
            </span>
            <span className="mt-1 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold tracking-tight tabular-nums text-brand-navy">{t.value}</span>
              {t.of != null && <span className="text-sm font-semibold tabular-nums text-brand-taupe">of {fmt(t.of)}</span>}
            </span>
            {t.of != null && Number(t.of) > 0 && (
              <span className="mt-2.5 h-2 overflow-hidden rounded-full bg-brand-sky/20" aria-hidden="true">
                <span className="block h-full rounded-full bg-brand-navy" style={{ width: `${Math.min(100, (Number(String(t.value).replace(/,/g, "")) / Number(t.of)) * 100)}%` }} />
              </span>
            )}
            <span className="mt-auto pt-2 text-xs leading-snug text-brand-taupe">{t.note}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}