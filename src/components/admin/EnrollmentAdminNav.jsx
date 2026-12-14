import { Link, NavLink } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

// Shared header for the Annual Enrollment pages: back link, title, tabs, and an optional control on the right (the year picker).
const TABS = [
  { to: "/admin/membership-enrollment", label: "Enrollment status" },
  { to: "/admin/annual-meeting", label: "Annual meeting" },
  { to: "/admin/annual-feedback", label: "Annual feedback" },
];

export default function EnrollmentAdminNav({ right = null }) {
  return (
    <header>
      <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
        <ArrowLeft size={14} /> Admin
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="brand-title text-3xl text-brand-navy">Annual Enrollment</h1>
        {right}
      </div>
      <nav aria-label="Annual Enrollment" className="mt-4 flex flex-wrap gap-1 border-b border-brand-sand/40">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end
            className={({ isActive }) =>
              `focus-ring -mb-px border-b-2 px-4 py-2.5 text-sm font-extrabold transition ${
                isActive ? "border-brand-navy text-brand-navy" : "border-transparent text-brand-taupe hover:text-brand-navy"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}

export function YearSelect({ years, value, onChange, enrollmentLabel = false }) {
  return (
    <label className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
      School year
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="focus-ring rounded-lg border border-brand-sand/60 bg-white px-3 py-1.5 text-sm font-bold normal-case tracking-normal text-brand-navy"
      >
        {years.map((y) => (
          <option key={y.id} value={y.id}>
            {y.name}
            {y.is_current ? " (current)" : ""}
            {enrollmentLabel && y.is_enrollment_year && !y.is_current ? " (enrolling)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}