import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import ScrollToTop from "./ScrollToTop";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CreditCard,
  HandHeart,
  LifeBuoy,
  Home,
  GraduationCap,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { usePermissions } from "../contexts/PermissionContext";
import { loadMyTeacherClasses } from "../data/teacherClasses";
import { loadMyClassProposals } from "../data/classProposals";
import TopBarUser from "./TopBarUser";
import NotificationBell from "./NotificationBell";
import { PageErrorBoundary } from "./ErrorBoundary";
import Logo from "./Logo";

// "Need help?" box: opens the Help page, remembering which page they came from
// (it's sent along if they ask a person, so support can see where they were).
function HelpBox({ onClick }) {
  const location = useLocation();
  const from = location.pathname === "/help" ? null : location.pathname + location.search;
  return (
    <Link
      to={from ? `/help?from=${encodeURIComponent(from)}` : "/help"}
      onClick={onClick}
      className="focus-ring group mt-8 block rounded-xl border border-brand-sand/45 bg-brand-sand/10 p-4 transition hover:border-brand-sky/60 hover:bg-brand-sky/10"
    >
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-junior">
        <LifeBuoy size={14} /> Need help?
      </p>
      <p className="mt-1 text-sm font-semibold text-brand-navy">Help & Support</p>
      <p className="mt-1 text-xs leading-relaxed text-brand-taupe">
        Search answers to common questions, or ask a person.
      </p>
    </Link>
  );
}

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: Home },
  { to: "/classes", label: "Class Catalog", icon: BookOpen },
  { to: "/registration", label: "Registration", icon: CalendarDays },
  { to: "/contributions", label: "Contributions", icon: HandHeart },
  // { to: "/forms", label: "Forms", icon: FileText },
  { to: "/payments", label: "Payments", icon: CreditCard },
  // { to: "/directory", label: "Directory", icon: Users },
  { to: "/account", label: "Account", icon: Settings },
];

function NavItems({ closeMenu, isAdmin, hasTeacherClasses }) {
  const memberItems = hasTeacherClasses
    ? [
        ...navItems.slice(0, 2),
        { to: "/my-classes", label: "Teaching", icon: GraduationCap },
        ...navItems.slice(2),
      ]
    : navItems;

  const items = isAdmin
    ? [...memberItems, { to: "/admin", label: "Admin", icon: ShieldCheck }]
    : memberItems;

  return items.map(({ to, label, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      onClick={closeMenu}
      className={({ isActive }) =>
        [
          "focus-ring flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold transition",
          isActive
            ? "bg-brand-navy text-white shadow-sm"
            : "text-brand-navy hover:bg-brand-sky/20",
        ].join(" ")
      }
    >
      <Icon size={18} aria-hidden="true" />
      {label}
    </NavLink>
  ));
}

export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const [hasTeacherClasses, setHasTeacherClasses] = useState(false);
  const { portalContext, signOut } = useAuth();
  const { isAdmin } = usePermissions();
  const person = portalContext?.person;
  const name = person?.preferred_name || person?.first_name || "Member";

  useEffect(() => {
    let active = true;

    async function checkTeacherClasses() {
      try {
        const [rows, proposals] = await Promise.all([
          loadMyTeacherClasses(),
          loadMyClassProposals(person?.id).catch(() => []),
        ]);
        if (active)
          setHasTeacherClasses(rows.length > 0 || proposals.length > 0);
      } catch (error) {
        console.error("Failed to check teacher classes for navigation", error);
        if (active) setHasTeacherClasses(false);
      }
    }

    checkTeacherClasses();

    return () => {
      active = false;
    };
  }, [person?.id]);

  return (
    <div className="min-h-screen bg-stone-50 text-brand-taupe">
      <header className="sticky top-0 z-30 border-b border-brand-sand/40 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-4 px-4 sm:px-6">
          <button
            className="focus-ring rounded-lg p-2 text-brand-navy lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu />
          </button>

          <NavLink to="/dashboard" aria-label="Latter UP home">
            <Logo className="h-10 sm:h-12" />
          </NavLink>

          {/* Searches the Help page's answers */}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = search.trim();
              navigate(q ? `/help?q=${encodeURIComponent(q)}` : "/help");
              setSearch("");
            }}
            className="ml-auto hidden max-w-md flex-1 items-center rounded-lg border border-brand-sand/50 bg-stone-50 px-3 focus-within:border-brand-sky md:flex"
          >
            <Search size={17} className="text-brand-taupe/70" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search help (e.g. how do I drop a class)"
              aria-label="Search help"
              className="w-full bg-transparent px-3 py-2 text-sm text-brand-navy outline-none placeholder:text-brand-taupe/60"
            />
          </form>

          <NotificationBell />

          <TopBarUser />
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-r border-brand-sand/35 bg-white p-4 lg:block">
          <nav className="space-y-1">
            <NavItems isAdmin={isAdmin} hasTeacherClasses={hasTeacherClasses} />
          </nav>
          <HelpBox />
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <ScrollToTop />
          <PageErrorBoundary>
            <Outlet />
          </PageErrorBoundary>
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            className="absolute inset-0 bg-brand-navy/40"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
          <aside className="relative h-full w-[min(86vw,320px)] bg-white p-4 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <Logo className="h-10" />
              <button
                className="focus-ring rounded-lg p-2 text-brand-navy"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X />
              </button>
            </div>
            <nav className="space-y-1">
              <NavItems
                closeMenu={() => setMobileOpen(false)}
                isAdmin={isAdmin}
                hasTeacherClasses={hasTeacherClasses}
              />
            </nav>
            <HelpBox onClick={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
    </div>
  );
}