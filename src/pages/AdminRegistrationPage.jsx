import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";

import { usePermissions } from "../contexts/PermissionContext";
import {
  createAdminRegistrationWindow,
  deleteAdminRegistrationWindow,
  loadAdminRegistrationExceptions,
  loadAdminRegistrationOverview,
  loadAdminRegistrationWaitlists,
  reviewAdminRegistrationException,
  admitAdminWaitlistedStudent,
  updateAdminRegistrationWindow,
} from "../data/adminRegistration";
import SpringRegistrationClasses from "../components/admin/SpringRegistrationClasses";
import StateFundedStudents from "../components/admin/StateFundedStudents";

const EMPTY_WINDOW = {
  program: "junior",
  opens_at: "",
  closes_at: "",
  label: "",
  scope: "all",
};

export default function AdminRegistrationPage() {
  const { hasPermission } = usePermissions();
  const canView = hasPermission("admin.registration.view");
  const canManage = hasPermission("admin.registration.manage");
  const canApproveExceptions =
    hasPermission("admin.registration.approve") ||
    hasPermission("admin.classes.approve");
  const canManageWaitlist = canManage || hasPermission("admin.classes.approve");

  if (!canView) {
    return (
      <div className="rounded-2xl border border-brand-sand/40 bg-white p-6 shadow-sm">
        <h1 className="brand-title text-2xl text-brand-navy">Registration</h1>
        <p className="mt-2 text-sm text-brand-taupe">
          You do not have permission to view registration administration.
        </p>
      </div>
    );
  }

  return (
    <RegistrationWorkspace
      canManage={canManage}
      canApproveExceptions={canApproveExceptions}
      canManageWaitlist={canManageWaitlist}
    />
  );
}

function RegistrationWorkspace({
  canManage,
  canApproveExceptions,
  canManageWaitlist,
}) {
  const [overview, setOverview] = useState(null);
  const [exceptions, setExceptions] = useState([]);
  const [waitlists, setWaitlists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_WINDOW);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [exceptionActionId, setExceptionActionId] = useState(null);
  const [exceptionActionError, setExceptionActionError] = useState("");
  const [waitlistActionId, setWaitlistActionId] = useState(null);
  const [waitlistActionError, setWaitlistActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteSaving, setDeleteSaving] = useState(false);

  async function refresh() {
    setLoading(true);
    setError("");

    try {
      const [data, exceptionRows, waitlistRows] = await Promise.all([
        loadAdminRegistrationOverview(),
        loadAdminRegistrationExceptions(),
        loadAdminRegistrationWaitlists(),
      ]);
      setOverview(data);
      setExceptions(exceptionRows);
      setWaitlists(waitlistRows);
    } catch (err) {
      console.error("Failed to load registration admin overview", err);
      setError(
        err?.message || "Registration administration could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [data, exceptionRows, waitlistRows] = await Promise.all([
          loadAdminRegistrationOverview(),
          loadAdminRegistrationExceptions(),
          loadAdminRegistrationWaitlists(),
        ]);
        if (active) {
          setOverview(data);
          setExceptions(exceptionRows);
          setWaitlists(waitlistRows);
        }
      } catch (err) {
        console.error("Failed to load registration admin overview", err);
        if (active) {
          setError(
            err?.message || "Registration administration could not be loaded.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  const rulesByProgram = useMemo(() => {
    const map = new Map();
    for (const rule of overview?.program_rules ?? []) {
      map.set(rule.program, rule);
    }
    return map;
  }, [overview]);

  // One row per shared period (the Junior half stands in for the pair).
  const periods = useMemo(() => {
    const rows = overview?.registration_windows ?? [];
    const byGroup = new Map();
    for (const row of rows) {
      const key = row.period_group_id || row.id;
      if (!byGroup.has(key) || row.program === "junior") byGroup.set(key, row);
    }
    return [...byGroup.values()].sort((a, b) =>
      String(a.opens_at).localeCompare(String(b.opens_at)),
    );
  }, [overview]);

  function openNewWindow() {
    if (!canManage) return;

    setEditingId(null);
    setForm(EMPTY_WINDOW);
    setSaveError("");
    setDrawerOpen(true);
  }

  function openEditWindow(row) {
    if (!canManage || !row) return;

    setEditingId(row.id);
    setForm({
      program: "junior",
      opens_at: toDateTimeLocal(row.opens_at),
      closes_at: toDateTimeLocal(row.closes_at),
      label: row.label || "",
      scope: row.scope || "all",
    });
    setSaveError("");
    setDrawerOpen(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!canManage) return;

    if (!form.opens_at) {
      setSaveError("Opening date and time are required.");
      return;
    }

    if (form.closes_at) {
      const opens = new Date(form.opens_at);
      const closes = new Date(form.closes_at);

      if (closes <= opens) {
        setSaveError("Closing date and time must be after opening.");
        return;
      }
    }

    setSaving(true);
    setSaveError("");

    try {
      if (editingId) {
        await updateAdminRegistrationWindow(editingId, form);
      } else {
        await createAdminRegistrationWindow(form);
      }

      await refresh();
      setDrawerOpen(false);
      setEditingId(null);
      setForm(EMPTY_WINDOW);
    } catch (err) {
      console.error("Failed to save registration window", err);
      setSaveError(err?.message || "Registration window could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(row) {
    if (!canManage || !row) return;
    setDeleteTarget(row);
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteSaving) return;

    setDeleteSaving(true);
    try {
      await deleteAdminRegistrationWindow(deleteTarget.id);
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      console.error("Failed to delete registration window", err);
      setError(err?.message || "Registration window could not be deleted.");
    } finally {
      setDeleteSaving(false);
    }
  }

  async function handleExceptionReview(request, decision, reviewNotes) {
    if (!canApproveExceptions || request.status !== "pending") return;

    setExceptionActionId(request.id);
    setExceptionActionError("");

    try {
      await reviewAdminRegistrationException(request.id, decision, reviewNotes);

      const [data, exceptionRows, waitlistRows] = await Promise.all([
        loadAdminRegistrationOverview(),
        loadAdminRegistrationExceptions(),
        loadAdminRegistrationWaitlists(),
      ]);

      setOverview(data);
      setExceptions(exceptionRows);
      setWaitlists(waitlistRows);
    } catch (err) {
      console.error("Failed to review registration exception", err);
      setExceptionActionError(
        err?.message || "Exception request could not be reviewed.",
      );
    } finally {
      setExceptionActionId(null);
    }
  }

  async function handleWaitlistAdmission(row, allowOverCapacity, reason) {
    if (!canManageWaitlist) return;

    setWaitlistActionId(row.waitlist_entry_id);
    setWaitlistActionError("");

    try {
      await admitAdminWaitlistedStudent({
        waitlistEntryId: row.waitlist_entry_id,
        allowOverCapacity,
        reason,
      });

      const [data, exceptionRows, waitlistRows] = await Promise.all([
        loadAdminRegistrationOverview(),
        loadAdminRegistrationExceptions(),
        loadAdminRegistrationWaitlists(),
      ]);

      setOverview(data);
      setExceptions(exceptionRows);
      setWaitlists(waitlistRows);
    } catch (err) {
      console.error("Failed to admit waitlisted student", err);
      setWaitlistActionError(
        err?.message || "The waitlisted student could not be admitted.",
      );
    } finally {
      setWaitlistActionId(null);
    }
  }

  if (loading && !overview) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <div className="flex items-center gap-2 text-sm font-bold text-brand-taupe">
          <Loader2 size={18} className="animate-spin" />
          Loading registration administration…
        </div>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="space-y-4">
        <ReturnLink />
        <div className="rounded-2xl border border-brand-junior/30 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0 text-brand-junior"
            />
            <div>
              <h1 className="brand-title text-2xl text-brand-navy">
                Registration
              </h1>
              <p className="mt-2 text-sm text-brand-taupe">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <header>
          <ReturnLink />

          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-gold">
                <ClipboardCheck size={22} />
              </div>

              <div>
                <h1 className="brand-title text-3xl text-brand-navy">
                  Registration
                </h1>
                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-brand-taupe">
                  Review registration periods, eligibility exceptions, and
                  active class waitlists for{" "}
                  <span className="font-bold text-brand-navy">
                    {overview?.school_year?.name || "the current school year"}
                  </span>
                  .
                </p>
              </div>
            </div>

            {canManage && (
              <button
                type="button"
                onClick={openNewWindow}
                className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <Plus size={16} />
                Add Registration Period
              </button>
            )}
          </div>
        </header>

        {error && (
          <div className="rounded-xl border border-brand-junior/30 bg-white px-4 py-3 text-sm text-brand-navy">
            {error}
          </div>
        )}

        <section>
          <div className="mb-3">
            <h2 className="text-lg font-extrabold text-brand-navy">
              Registration periods
            </h2>
            <p className="mt-1 text-sm text-brand-taupe">
              Each period applies to both Junior and Youth.{" "}
              <strong>All classes</strong> opens every class for the year;{" "}
              <strong>Spring classes</strong> opens spring classes plus the
              year-long classes turned on below.
            </p>
          </div>

          {periods.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-brand-sand/60 bg-brand-sand/5 p-6">
              <div className="flex items-start gap-3">
                <CalendarClock
                  size={22}
                  className="mt-0.5 shrink-0 text-brand-gold"
                />
                <div>
                  <h3 className="font-extrabold text-brand-navy">
                    No registration periods yet
                  </h3>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-brand-taupe">
                    Add the late spring/summer period (All classes) and the
                    fall/winter period (Spring classes).
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-brand-sand/30 rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
              {periods.map((period) => {
                const now = Date.now();
                const opens = new Date(period.opens_at).getTime();
                const closes = period.closes_at
                  ? new Date(period.closes_at).getTime()
                  : null;
                const state =
                  now < opens
                    ? "Upcoming"
                    : closes && now > closes
                      ? "Closed"
                      : "Open now";
                return (
                  <div
                    key={period.id}
                    className="flex flex-wrap items-start justify-between gap-4 p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-brand-navy">
                          {period.label || "Registration"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            period.scope === "spring"
                              ? "bg-brand-sky/30 text-brand-navy"
                              : "bg-brand-sand/30 text-brand-navy"
                          }`}
                        >
                          {period.scope === "spring"
                            ? "Spring classes"
                            : "All classes"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            state === "Open now"
                              ? "bg-green-100 text-green-800"
                              : state === "Upcoming"
                                ? "bg-brand-gold/25 text-brand-navy"
                                : "bg-stone-100 text-brand-taupe"
                          }`}
                        >
                          {state}
                        </span>
                      </div>
                      <div className="mt-1 text-sm leading-relaxed text-brand-taupe">
                        Opens {formatDateTime(period.opens_at)} ·{" "}
                        {period.closes_at
                          ? `Closes ${formatDateTime(period.closes_at)}`
                          : "No automatic close"}
                      </div>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditWindow(period)}
                          className="btn-icon"
                          aria-label="Edit registration period"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(period)}
                          className="btn-icon-danger"
                          aria-label="Delete registration period"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <SpringRegistrationClasses canManage={canManage} />

        <EligibilityExceptions
          exceptions={exceptions}
          canApprove={canApproveExceptions}
          actionId={exceptionActionId}
          actionError={exceptionActionError}
          onReview={handleExceptionReview}
        />

        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-brand-navy">
                Waitlists
              </h2>
              <p className="mt-1 text-sm text-brand-taupe">
                Active waiting and offered entries for the current school year.
                Admin can admit a student on a teacher's behalf.
              </p>
            </div>
            <span className="rounded-full bg-brand-sand/10 px-3 py-1 text-xs font-extrabold text-brand-taupe">
              {waitlists.length} active
            </span>
          </div>

          {waitlistActionError && (
            <div className="mb-3 rounded-xl border border-brand-junior/30 bg-brand-junior/5 px-4 py-3 text-sm text-brand-navy">
              {waitlistActionError}
            </div>
          )}

          {waitlists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-brand-sand/60 bg-brand-sand/5 p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={19} className="mt-0.5 text-brand-gold" />
                <div>
                  <div className="font-extrabold text-brand-navy">
                    No active waitlist entries
                  </div>
                  <div className="mt-1 text-sm text-brand-taupe">
                    Students who join a class waitlist will appear here
                    automatically.
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {waitlists.map((row) => (
                <AdminWaitlistRow
                  key={row.waitlist_entry_id}
                  row={row}
                  canManage={canManageWaitlist}
                  loading={waitlistActionId === row.waitlist_entry_id}
                  onAdmit={handleWaitlistAdmission}
                />
              ))}
            </div>
          )}
        </section>
        <StateFundedStudents
          schoolYearId={overview?.school_year?.id}
          canManage={canManage}
        />
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/25 px-4 backdrop-blur-[1px]">
          <button
            type="button"
            aria-label="Cancel delete registration window"
            className="absolute inset-0"
            onClick={() => !deleteSaving && setDeleteTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-2xl">
            <div className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
              Confirm deletion
            </div>
            <h3 className="brand-title mt-1 text-xl text-brand-navy">
              Delete registration window?
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-brand-taupe">
              Delete{" "}
              <span className="font-bold text-brand-navy">
                {deleteTarget.label || "this registration window"}
              </span>
              ? This removes the configured window but does not change
              contribution eligibility or existing enrollments.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteSaving}
                className="focus-ring rounded-xl border border-brand-sand/45 bg-white px-4 py-2 text-sm font-extrabold text-brand-navy disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleteSaving}
                className="focus-ring inline-flex items-center gap-2 rounded-xl bg-[#9f3d39] px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
              >
                {deleteSaving && <Loader2 size={15} className="animate-spin" />}
                Delete window
              </button>
            </div>
          </div>
        </div>
      )}

      {drawerOpen && (
        <WindowDrawer
          editing={Boolean(editingId)}
          form={form}
          setForm={setForm}
          onClose={() => {
            if (!saving) setDrawerOpen(false);
          }}
          onSubmit={handleSave}
          saving={saving}
          error={saveError}
        />
      )}
    </>
  );
}

function WindowDrawer({
  editing,
  form,
  setForm,
  onClose,
  onSubmit,
  saving,
  error,
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-brand-navy/20 backdrop-blur-[1px]">
      <button
        type="button"
        aria-label="Close registration window editor"
        onClick={onClose}
        className="absolute inset-0"
      />

      <aside className="relative z-10 h-full w-full max-w-lg overflow-y-auto border-l border-brand-sand/40 bg-white shadow-2xl">
        <form onSubmit={onSubmit} className="flex min-h-full flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-brand-sand/30 px-6 py-5">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
                Registration Window
              </div>
              <h2 className="brand-title mt-1 text-2xl text-brand-navy">
                {editing ? "Edit Window" : "Add Window"}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="focus-ring rounded-lg p-2 text-brand-taupe hover:bg-brand-sand/10 hover:text-brand-navy"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 space-y-5 px-6 py-6">
            <Field label="Which classes">
              <select
                value={form.scope || "all"}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    scope: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-brand-sand/50 bg-white px-3 py-2.5 text-sm text-brand-navy"
              >
                <option value="all">All classes (late spring / summer)</option>
                <option value="spring">
                  Spring classes (late fall / winter)
                </option>
              </select>
            </Field>
            <Field label="Label" hint="Optional">
              <input
                type="text"
                value={form.label}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    label: event.target.value,
                  }))
                }
                placeholder="Example: Fall Registration"
                className="focus-ring w-full rounded-xl border border-brand-sand/50 px-3 py-2.5 text-sm text-brand-navy"
              />
            </Field>

            <Field label="Opens" hint="Required · Eastern Time (ET)">
              <input
                type="datetime-local"
                required
                value={form.opens_at}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    opens_at: event.target.value,
                  }))
                }
                className="focus-ring w-full rounded-xl border border-brand-sand/50 px-3 py-2.5 text-sm text-brand-navy"
              />
            </Field>

            <Field label="Closes" hint="Optional · Eastern Time (ET)">
              <input
                type="datetime-local"
                value={form.closes_at}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    closes_at: event.target.value,
                  }))
                }
                className="focus-ring w-full rounded-xl border border-brand-sand/50 px-3 py-2.5 text-sm text-brand-navy"
              />
            </Field>

            {error && (
              <div className="rounded-xl border border-brand-junior/30 bg-brand-junior/5 px-4 py-3 text-sm text-brand-navy">
                {error}
              </div>
            )}

            <div className="rounded-xl border border-brand-sand/30 bg-brand-sand/5 p-4 text-xs leading-relaxed text-brand-taupe">
              This window applies to both Junior and Youth registration. Saving
              it does not change contribution eligibility or program rules.
            </div>
          </div>

          <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-brand-sand/30 bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="focus-ring rounded-xl border border-brand-sand/50 bg-white px-4 py-2.5 text-sm font-extrabold text-brand-navy disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2.5 text-sm font-extrabold text-white shadow-sm disabled:opacity-50"
            >
              {saving && <Loader2 size={15} className="animate-spin" />}
              {editing ? "Save Changes" : "Add Window"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-xs font-extrabold uppercase tracking-wide text-brand-navy">
          {label}
        </span>
        {hint && <span className="text-[11px] text-brand-taupe">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

function ReturnLink() {
  return (
    <Link
      to="/admin"
      className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy"
    >
      <ArrowLeft size={14} />
      Return to Admin Overview
    </Link>
  );
}

function AdminWaitlistRow({ row, canManage, loading, onAdmit }) {
  const [expanded, setExpanded] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const isFull = Boolean(row.is_full);

  function prepareAdmission() {
    if (!canManage) return;
    if (isFull && !reason.trim()) return;
    setConfirmOpen(true);
  }

  async function confirmAdmission() {
    await onAdmit(row, isFull, reason.trim());
    setConfirmOpen(false);
    setExpanded(false);
    setReason("");
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-brand-sand/35 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-brand-navy">
              {row.student_name}
            </span>
            <span className="text-xs text-brand-taupe">#{row.position}</span>
            {isFull && (
              <span className="rounded-full bg-brand-gold/12 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-navy">
                Class full
              </span>
            )}
          </div>
          <div className="mt-0.5 text-xs text-brand-taupe">
            {row.course_title} · {formatPeriod(row.offering_period)} ·{" "}
            {row.enrolled_count}
            {row.max_enrollment != null ? `/${row.max_enrollment}` : ""}{" "}
            enrolled
          </div>
          <div className="mt-0.5 text-[11px] text-brand-taupe">
            {row.household_name || "Household unavailable"}
            {row.teacher_names ? ` · Teacher: ${row.teacher_names}` : ""}
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            disabled={loading}
            className="focus-ring shrink-0 rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-xs font-extrabold text-brand-navy hover:bg-brand-sand/5 disabled:opacity-50"
          >
            {expanded ? "Cancel" : isFull ? "Override & admit" : "Admit"}
          </button>
        )}
      </div>

      {expanded && canManage && (
        <div className="border-t border-brand-sand/20 bg-brand-sand/5 px-4 py-4">
          {isFull ? (
            <>
              <div className="rounded-xl border border-brand-gold/35 bg-white px-3 py-2.5 text-xs leading-relaxed text-brand-navy">
                This offering currently has {row.enrolled_count} enrolled
                students with a maximum of {row.max_enrollment}. The override
                will not change the class maximum.
              </div>
              <label className="mt-3 block">
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">
                  Override reason · required
                </div>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={loading}
                  placeholder="Why are you admitting this student over capacity?"
                  className="focus-ring mt-1.5 w-full rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-sm text-brand-navy disabled:bg-brand-sand/10"
                />
              </label>
            </>
          ) : (
            <p className="text-sm text-brand-navy">
              Admitting this student will create the enrollment, generate the
              normal class charge if applicable, and mark the waitlist entry
              promoted.
            </p>
          )}

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={prepareAdmission}
              disabled={loading || (isFull && !reason.trim())}
              className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <UserPlus size={15} />
              )}
              {isFull ? "Admit over capacity" : "Admit student"}
            </button>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-navy/25 px-4 backdrop-blur-[1px]">
          <button
            type="button"
            aria-label="Cancel waitlist admission"
            className="absolute inset-0"
            onClick={() => !loading && setConfirmOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-2xl">
            <div className="text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
              Confirm admission
            </div>
            <h3 className="brand-title mt-1 text-xl text-brand-navy">
              Admit {row.student_name}
              {isFull ? " over capacity" : " from the waitlist"}?
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-brand-taupe">
              {isFull
                ? `${row.course_title} currently has ${row.enrolled_count} enrolled students with a maximum of ${row.max_enrollment}. The class maximum will remain ${row.max_enrollment}.`
                : `${row.student_name} will be moved from the waitlist into the enrolled roster for ${row.course_title}.`}
            </p>
            {isFull && reason.trim() && (
              <div className="mt-3 rounded-xl border border-brand-sand/30 bg-brand-sand/5 px-3 py-2.5 text-xs text-brand-navy">
                <span className="font-extrabold">Override reason:</span>{" "}
                {reason.trim()}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={loading}
                className="focus-ring rounded-xl border border-brand-sand/45 bg-white px-4 py-2 text-sm font-extrabold text-brand-navy disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAdmission}
                disabled={loading}
                className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
              >
                {loading && <Loader2 size={15} className="animate-spin" />}
                Confirm admission
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Eligibility exceptions ----------
// One request covers every session of the class. Teachers usually decide; admins can step in any time.

const EXCEPTION_FILTERS = [
  { value: "pending", label: "Pending", match: (r) => r.status === "pending" },
  { value: "approved", label: "Approved", match: (r) => r.status === "approved" },
  { value: "denied", label: "Denied", match: (r) => r.status === "denied" },
  { value: "all", label: "All", match: () => true },
];

function EligibilityExceptions({ exceptions, canApprove, actionId, actionError, onReview }) {
  const [filter, setFilter] = useState("pending");
  const [openId, setOpenId] = useState(null);

  const counts = useMemo(
    () => Object.fromEntries(EXCEPTION_FILTERS.map((f) => [f.value, exceptions.filter(f.match).length])),
    [exceptions],
  );
  const shown = useMemo(() => {
    const f = EXCEPTION_FILTERS.find((x) => x.value === filter) ?? EXCEPTION_FILTERS[0];
    const dir = filter === "pending" ? 1 : -1; // pending: oldest first; others: newest first
    return exceptions
      .filter(f.match)
      .sort((a, b) => dir * String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
  }, [exceptions, filter]);
  const open = exceptions.find((r) => r.id === openId) ?? null;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-navy">
            Eligibility exceptions
            {counts.pending > 0 && (
              <span className="rounded-full bg-brand-gold/20 px-2.5 py-0.5 text-xs font-extrabold">{counts.pending} pending</span>
            )}
          </h2>
          <p className="mt-1 text-sm text-brand-taupe">
            Requests to take a class outside a student's age group or program. Teachers usually decide; admins can step in.
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-brand-sand/15 p-1">
          {EXCEPTION_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className={`focus-ring rounded-lg px-3 py-1.5 text-sm font-semibold ${
                filter === f.value ? "bg-white text-brand-navy shadow-sm" : "text-brand-taupe hover:text-brand-navy"
              }`}
            >
              {f.label}
              <span className="ml-1.5 text-xs opacity-70">{counts[f.value]}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brand-sand/60 bg-brand-sand/5 px-5 py-4 text-sm text-brand-taupe">
          <CheckCircle2 size={17} className="mr-1.5 inline -translate-y-px text-brand-gold" />
          {filter === "pending" ? "No requests are waiting." : "No requests match this filter."}
        </div>
      ) : (
        <ul className="divide-y divide-brand-sand/25 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
          {shown.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setOpenId(r.id)}
                className="focus-ring group flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-brand-sand/5"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-brand-navy">{r.student_name || "Student"}</span>
                    <span className="text-sm text-brand-navy">→ {r.course_title || "Class"}</span>
                    <ProgramTag program={r.program} />
                  </p>
                  <p className="mt-0.5 text-xs text-brand-taupe">
                    {[r.household_name, r.requested_by_name && `asked by ${r.requested_by_name}`, r.created_at && formatDate(r.created_at)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <ExceptionStatus status={r.status} />
                <ChevronRight size={18} className="shrink-0 text-brand-sand group-hover:text-brand-sky" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <ExceptionDrawer
          request={open}
          canApprove={canApprove}
          loading={actionId === open.id}
          error={actionError}
          onClose={() => setOpenId(null)}
          onReview={async (decision, notes) => {
            await onReview(open, decision, notes);
          }}
        />
      )}
    </section>
  );
}

function ExceptionDrawer({ request: r, canApprove, loading, error, onClose, onReview }) {
  const [notes, setNotes] = useState("");
  const pending = r.status === "pending";
  const teacherNames = (r.teachers ?? []).map((t) => t.name).filter(Boolean);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !loading && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [loading, onClose]);

  const facts = [
    ["Family", r.household_name],
    ["Asked by", r.requested_by_name],
    ["Requested", formatDate(r.created_at)],
    [teacherNames.length > 1 ? "Teachers" : "Teacher", teacherNames.join(", ") || "Not assigned"],
    ["Class", [titleCase(r.program), "all sessions"].filter(Boolean).join(" · ")],
    ["Normal age range", formatAgeRange(r.minimum_age, r.maximum_age)],
  ].filter(([, v]) => v);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={() => !loading && onClose()} className="absolute inset-0 bg-brand-navy/40" />

      <aside className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className={`h-1.5 shrink-0 ${r.program === "junior" ? "bg-brand-junior" : "bg-brand-sky"}`} />
        <div className="flex items-start justify-between gap-3 border-b border-brand-sand/30 px-6 py-4">
          <div className="min-w-0">
            <h2 className="brand-title text-2xl leading-tight text-brand-navy">{r.student_name || "Student"}</h2>
            <p className="mt-0.5 font-bold text-brand-navy">{r.course_title || "Class"}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <ProgramTag program={r.program} />
              <ExceptionStatus status={r.status} />
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={loading} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-brand-sand/40 bg-stone-50 p-4 text-sm sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{label}</dt>
                <dd className="mt-0.5 font-semibold text-brand-navy">{value}</dd>
              </div>
            ))}
          </dl>

          <section>
            <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">Why they're asking</h3>
            <p className="whitespace-pre-wrap text-sm leading-6 text-brand-navy/80">{r.reason || "No reason given."}</p>
          </section>

          {r.age_exception_notes && (
            <section>
              <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">Class note</h3>
              <p className="whitespace-pre-wrap text-sm leading-6 text-brand-navy/80">{r.age_exception_notes}</p>
            </section>
          )}

          {!pending && (
            <section>
              <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">Decision</h3>
              <p className="text-sm text-brand-navy">
                {titleCase(r.status)}
                {r.reviewed_by_name ? ` by ${r.reviewed_by_name}` : ""}
                {r.reviewed_at ? ` on ${formatDate(r.reviewed_at)}` : ""}
              </p>
              {r.review_notes && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-stone-50 p-3 text-sm text-brand-navy/80">{r.review_notes}</p>}
              {r.status === "approved" && (
                <p className="mt-2 text-xs text-brand-taupe">
                  The student can register for any session. During an open registration period they're held in line and added after it closes, if there's room.
                </p>
              )}
            </section>
          )}
        </div>

        {pending && (
          <div className="shrink-0 space-y-3 border-t border-brand-sand/30 bg-stone-50 px-6 py-4">
            {canApprove ? (
              <>
                <label className="block text-xs font-extrabold text-brand-navy">
                  Note <span className="font-normal text-brand-taupe">(optional; the family sees it)</span>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={loading}
                    className="focus-ring mt-1.5 w-full rounded-xl border border-brand-sand/45 bg-white px-3 py-2 text-sm font-normal text-brand-navy"
                  />
                </label>
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onReview("approved", notes)}
                    disabled={loading}
                    className="focus-ring inline-flex items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => onReview("denied", notes)}
                    disabled={loading}
                    className="focus-ring rounded-xl border border-brand-junior/35 bg-white px-4 py-2 text-sm font-extrabold text-[#9f3d39] hover:bg-brand-junior/5 disabled:opacity-50"
                  >
                    Deny
                  </button>
                </div>
                <p className="text-xs text-brand-taupe">Applies to every session of this class this school year.</p>
              </>
            ) : (
              <p className="text-xs text-brand-taupe">You can view requests. The class's teacher, or an admin with approval permission, decides.</p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function ProgramTag({ program }) {
  const junior = program === "junior";
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
        junior ? "bg-brand-junior/15 text-[#9f3d39]" : "bg-brand-sky/20 text-brand-navy"
      }`}
    >
      {junior ? "Junior class" : "Youth class"}
    </span>
  );
}

function ExceptionStatus({ status }) {
  const style =
    status === "pending"
      ? "bg-brand-gold/20 text-brand-navy"
      : status === "approved"
        ? "bg-emerald-50 text-emerald-800"
        : status === "denied"
          ? "bg-brand-junior/10 text-[#9f3d39]"
          : "bg-stone-100 text-brand-taupe";
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${style}`}>{titleCase(status || "pending")}</span>;
}

function formatAgeRange(minimumAge, maximumAge) {
  if (minimumAge == null && maximumAge == null) return "No age limit";
  if (minimumAge != null && maximumAge != null) {
    return `${minimumAge}–${maximumAge}`;
  }
  if (minimumAge != null) return `${minimumAge}+`;
  return `Up to ${maximumAge}`;
}

function formatPeriod(value) {
  const labels = {
    fall: "Fall",
    spring: "Spring",
    year_long: "Year Long",
    fall_session_1: "Fall Session 1",
    fall_session_2: "Fall Session 2",
    spring_session_1: "Spring Session 1",
    spring_session_2: "Spring Session 2",
  };

  return labels[value] || titleCase(value);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function titleCase(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDateTime(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

function toDateTimeLocal(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}