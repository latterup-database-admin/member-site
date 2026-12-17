import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  HandHeart,
  BarChart3,
  KeyRound,
  LifeBuoy,
  ListChecks,
  Mail,
  Megaphone,
  Settings,
  UserPlus,
  Users,
  Workflow,
} from "lucide-react";

import { usePermissions } from "../contexts/PermissionContext";
import { loadAdminClassProposals } from "../data/adminClassProposals";
import { loadAdminContributionApplications } from "../data/adminContributionApplications";
import { loadAdminRegistrationOverview } from "../data/adminRegistration";
import { loadAdminRefunds } from "../data/adminFinance";
import { loadAdmissionCases } from "../data/adminAdmissions";
import { loadHouseholdMemberRequests } from "../data/adminMembershipEnrollment";
import { loadSupportOpenCount } from "../data/help";
import KeyNumbers from "../components/admin/KeyNumbers";

// Admin home: every card opens a page. Cards with something waiting show a gold count.
// "Coming soon" cards are areas not built yet; they aren't clickable.
const GROUPS = [
  {
    title: "People & membership",
    cards: [
      { key: "admissions", title: "Admissions", description: "Prospective families, applications, board decisions and onboarding.", permission: "admin.admissions.view", icon: UserPlus, to: "/admin/admissions", count: "admissions", countLabel: "in progress" },
      { key: "members", title: "Members & Families", description: "Households, people and member requests.", permission: "admin.members.view", icon: Users, to: "/admin/households", count: "members", countLabel: "to approve", countTo: "/admin/households?tab=requests" },
      { key: "enrollment", title: "Annual Enrollment", description: "Re-enrollment progress, annual meeting attendance and annual feedback.", permission: "admin.members.view", icon: ClipboardCheck, to: "/admin/membership-enrollment" },
    ],
  },
  {
    title: "Classes & registration",
    cards: [
      { key: "classes", title: "Classes", description: "Class proposals and the public catalog for latterup.org.", permission: "admin.classes.view", icon: GraduationCap, to: "/admin/classes/proposals", count: "classes", countLabel: "to review" },
      { key: "registration", title: "Registration", description: "Registration periods (and which year-long classes open in spring), eligibility exceptions, waitlists and state-funded students.", permission: "admin.registration.view", icon: ClipboardList, to: "/admin/registration", count: "exceptions", countLabel: "waiting", countTo: "/admin/registration?tab=exceptions" },
      { key: "class-fill", title: "Class fill", description: "How full every class is: open seats, full classes, waitlists and Youth classes under 10 students.", permission: "admin.registration.view", icon: BarChart3, to: "/admin/class-fill" },
    ],
  },
  {
    title: "Contributions",
    cards: [
      { key: "contribution-approvals", title: "Contribution Approvals", description: "Review members' contribution claims and applications.", permission: "admin.contributions.view", icon: ListChecks, to: "/admin/contributions/applications", count: "contributions", countLabel: "to review" },
      { key: "contribution-opportunities", title: "Contribution Opportunities", description: "Opportunities, spots, who's assigned, and contribution settings.", permission: "admin.contributions.manage", icon: HandHeart, to: "/admin/contributions/opportunities" },
    ],
  },
  {
    title: "Communication",
    cards: [
      { key: "announcements", title: "Announcements", description: "The dashboard carousel: this week's slides, the AI prompt and custom slides.", permission: "admin.announcements.manage", icon: Megaphone, to: "/admin/announcements" },
      { key: "forms", title: "Forms", description: "Build forms for members, families and students, and see responses.", permission: "admin.forms.build", icon: FileText, to: "/admin/forms" },
      { key: "emails", title: "Emails", description: "What the site's automatic emails say, and a log of what's been sent.", permission: "admin.settings.view", icon: Mail, to: "/admin/emails" },
      { key: "support", title: "Support", description: "Members' questions from the Help page, and the Help page's answers.", permission: "admin.support.view", icon: LifeBuoy, to: "/admin/support", count: "support", countLabel: "waiting" },
    ],
  },
  {
    title: "Finance",
    cards: [
      { key: "finance", title: "Finance", description: "Refunds to approve, family balances, waiving charges, recording cash and check payments, and the payments list.", permission: "admin.finance.view", icon: CreditCard, to: "/admin/finance", count: "refunds", countLabel: "to refund" },
    ],
  },
  {
    title: "Settings",
    cards: [
      { key: "settings", title: "School Year & Settings", description: "Dates, deadlines, sessions and system settings.", permission: "admin.settings.view", icon: Settings, to: "/admin/school-year-settings" },
      { key: "access", title: "Admin Access", description: "Who can do what in admin: roles from contributions, and roles given by hand.", permission: "admin.access.view", icon: KeyRound, to: "/admin/access" },
    ],
  },
  {
    title: "Coming soon",
    soon: true,
    cards: [
      { key: "google", title: "Google & Provisioning", description: "Workspace accounts, Classroom setup and roster sync.", permission: "admin.google.view", icon: Workflow },
      { key: "audit", title: "Audit & Exceptions", description: "Failed syncs, data issues and the change history.", permission: "admin.audit.view", icon: Activity },
    ],
  },
];

const WAITING = ["submitted", "under_review"];
// Admissions families still moving through the steps (everything but finished cases).
const ADMISSIONS_CLOSED = ["denied", "withdrawn", "converted"];

export default function AdminPage() {
  const { hasPermission } = usePermissions();
  const counts = useWaitingCounts(hasPermission);

  const groups = GROUPS.map((g) => ({ ...g, cards: g.cards.filter((c) => hasPermission(c.permission)) })).filter((g) => g.cards.length);

  return (
    <div className="space-y-7">
      <header>
        <h1 className="brand-title text-3xl text-brand-navy">Admin</h1>
      </header>

      {hasPermission("admin.overview.view") && <KeyNumbers />}

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-brand-sand/40 bg-white p-6 text-sm text-brand-taupe shadow-sm">You don't have access to any admin areas.</p>
      ) : (
        groups.map((group) => (
          <section key={group.title}>
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-brand-taupe">{group.title}</h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {group.cards.map((card) => (
                <AdminCard key={card.key} card={card} count={card.count ? counts[card.count] : null} soon={group.soon} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function AdminCard({ card, count, soon }) {
  const Icon = card.icon;
  const waiting = typeof count === "number" && count > 0;
  const to = waiting && card.countTo ? card.countTo : card.to;

  const body = (
    <div
      className={`group flex h-full items-start gap-3.5 rounded-2xl border p-4 transition ${
        soon
          ? "border-dashed border-brand-sand/50 bg-stone-50"
          : "border-brand-sand/40 bg-white shadow-sm hover:-translate-y-0.5 hover:border-brand-sky/60 hover:shadow-md"
      }`}
    >
      <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${soon ? "bg-stone-100 text-brand-taupe" : "bg-brand-sky/15 text-brand-navy"}`}>
        <Icon size={19} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className={`font-extrabold ${soon ? "text-brand-taupe" : "text-brand-navy"}`}>{card.title}</h3>
          {soon ? (
            <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-taupe">Coming soon</span>
          ) : waiting ? (
            <span className="shrink-0 rounded-full bg-brand-gold/25 px-2.5 py-0.5 text-xs font-extrabold text-brand-navy">
              {count} {card.countLabel}
            </span>
          ) : (
            <ChevronRight size={17} className="shrink-0 text-brand-sand group-hover:text-brand-sky" />
          )}
        </div>
        <p className="mt-0.5 text-sm leading-snug text-brand-taupe">{card.description}</p>
      </div>
    </div>
  );

  if (soon || !to) return <div aria-disabled="true">{body}</div>;
  return (
    <Link to={to} className="focus-ring block rounded-2xl">
      {body}
    </Link>
  );
}

// Counts for the cards; a count that fails to load just doesn't show.
function useWaitingCounts(hasPermission) {
  const canClasses = hasPermission("admin.classes.view");
  const canContributions = hasPermission("admin.contributions.view");
  const canRegistration = hasPermission("admin.registration.view");
  const canFinance = hasPermission("admin.finance.view");
  const canAdmissions = hasPermission("admin.admissions.view");
  const canMembers = hasPermission("admin.members.view");
  const canSupport = hasPermission("admin.support.view");
  const [counts, setCounts] = useState({});

  useEffect(() => {
    let active = true;
    const set = (key, value) => active && setCounts((c) => ({ ...c, [key]: value }));
    if (canClasses)
      loadAdminClassProposals()
        .then((rows) => set("classes", rows.filter((r) => WAITING.includes(r.status)).length))
        .catch(() => {});
    if (canContributions)
      loadAdminContributionApplications()
        .then((rows) => set("contributions", rows.filter((r) => WAITING.includes(r.status)).length))
        .catch(() => {});
    if (canRegistration)
      loadAdminRegistrationOverview()
        .then((data) => set("exceptions", data?.exception_counts?.pending ?? 0))
        .catch(() => {});
    if (canFinance)
      loadAdminRefunds("open")
        .then((rows) => set("refunds", rows?.length ?? 0))
        .catch(() => {});
    if (canAdmissions)
      loadAdmissionCases()
        .then((rows) => set("admissions", (rows ?? []).filter((c) => !ADMISSIONS_CLOSED.includes(c.status)).length))
        .catch(() => {});
    if (canMembers)
      loadHouseholdMemberRequests("pending")
        .then((rows) => set("members", rows?.length ?? 0))
        .catch(() => {});
    if (canSupport)
      loadSupportOpenCount()
        .then((n) => set("support", n ?? 0))
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [canClasses, canContributions, canRegistration, canFinance, canAdmissions, canMembers, canSupport]);

  return counts;
}