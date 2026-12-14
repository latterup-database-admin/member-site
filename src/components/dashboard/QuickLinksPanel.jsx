import { ArrowUpRight, CalendarDays, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import DashboardCard from "./DashboardCard";

// Links starting with http open the outside page in a new tab; the rest stay in the portal.
const links = [
  { label: "Important Dates", icon: CalendarDays, href: "/important-dates" },
  { label: "Member Handbook", icon: FileText, href: "https://www.latterup.org/important-links/handbook" },
  // Support & FAQs: add back once that page is built.
];

const rowClass =
  "focus-ring flex items-center justify-between gap-3 px-5 py-3.5 font-bold text-brand-navy transition hover:bg-brand-sky/10";

export default function QuickLinksPanel() {
  return (
    <DashboardCard className="overflow-hidden">
      <div className="border-b border-brand-sand/25 p-5">
        <h2 className="brand-title text-xl text-brand-navy">Quick Links</h2>
      </div>
      <div className="divide-y divide-brand-sand/25">
        {links.map(({ label, icon: Icon, href }) => {
          const inside = (
            <>
              <span className="flex items-center gap-3">
                <Icon size={17} className="text-brand-sky" />
                {label}
              </span>
              <ArrowUpRight size={14} className="text-brand-taupe" />
            </>
          );
          return href.startsWith("http") ? (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={rowClass}>
              {inside}
            </a>
          ) : (
            <Link key={label} to={href} className={rowClass}>
              {inside}
            </Link>
          );
        })}
      </div>
    </DashboardCard>
  );
}