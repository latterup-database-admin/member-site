import { NavLink } from "react-router-dom";

const TABS = [
  { to: "/admin/membership-enrollment", label: "Enrollment Status" },
  { to: "/admin/annual-meeting", label: "Annual Meeting" },
  { to: "/admin/annual-feedback", label: "Annual Feedback" },
];

export default function EnrollmentAdminNav() {
  return (
    <nav aria-label="Annual Enrollment" className="flex flex-wrap gap-2">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end
          className={({ isActive }) => (isActive ? "btn-primary" : "btn-secondary")}
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}