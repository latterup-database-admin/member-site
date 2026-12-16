import { useEffect, useState } from "react";
import { AlertTriangle, Ban, CheckCircle2, Loader2 } from "lucide-react";
import { loadScheduleLoad, setProposalAgeGroup } from "../../data/classSchedule";
import { AGE_GROUPS, meetingCheck } from "../../lib/scheduleBalance";
import { formatClassMeetingRow } from "../../lib/classTime";

// In the proposal review drawer: the age group, and for each meeting time whether it's
// blocked, busy for that age group (another class at the same time), or open.

export default function ProposalScheduleCheck({ proposal, canEdit, onChanged }) {
  const [load, setLoad] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const responses = proposal.responses || {};
  const ageGroup = responses.age_group || "";
  const periods = Array.isArray(responses.offering_periods) ? responses.offering_periods : [];
  const meetings = Array.isArray(responses.meetings) ? responses.meetings : [];

  useEffect(() => {
    let active = true;
    loadScheduleLoad(proposal.school_year_id)
      .then((d) => active && setLoad(d))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [proposal.school_year_id, proposal.id]);

  async function changeGroup(value) {
    setSaving(true);
    setError("");
    try {
      await setProposalAgeGroup(proposal.id, value || null);
      await onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const checks = load ? meetings.map((m) => ({ m, ...meetingCheck(m, { ageGroup, periods }, load, { excludeProposalId: proposal.id }) })) : [];
  const anyBlocked = checks.some((c) => c.blocked.length);
  const anyBusy = checks.some((c) => c.busy.length);

  return (
    <div className="space-y-2 rounded-2xl border border-brand-sand/40 bg-stone-50 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-brand-navy">Age group</span>
        {canEdit ? (
          <select
            value={ageGroup}
            disabled={saving}
            onChange={(e) => changeGroup(e.target.value)}
            className="rounded-lg border border-brand-sand/60 bg-white px-2 py-1 text-sm text-brand-navy"
          >
            <option value="">Not chosen</option>
            {(AGE_GROUPS[proposal.program] ?? []).map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        ) : (
          <span className="text-brand-navy">{ageGroup || "Not chosen"}</span>
        )}
        {saving && <Loader2 size={14} className="animate-spin text-brand-taupe" />}
      </div>

      {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
      {!load && !error && <p className="text-xs text-brand-taupe">Checking the schedule…</p>}
      {load && !ageGroup && <p className="text-xs text-brand-taupe">Choose an age group to check whether its times are busy. It's also put on the class when approved.</p>}

      {load && checks.map(({ m, blocked, busy }, i) => (
        <div key={i} className="flex items-start gap-2">
          {blocked.length ? (
            <Ban size={15} className="mt-0.5 shrink-0 text-red-700" />
          ) : busy.length ? (
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#a77412]" />
          ) : (
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-700" />
          )}
          <div>
            <p className="font-semibold text-brand-navy">{formatClassMeetingRow({ timezone: "America/New_York", ...m })}</p>
            {blocked.length > 0 && <p className="text-xs text-red-800">{blocked.join("; ")}</p>}
            {busy.length > 0 && (
              <p className="text-xs text-brand-navy">
                Busy for {ageGroup}: {busy.map((b) => `${b.title}${b.kind === "proposal" ? " (proposed)" : ""}`).join(", ")}
              </p>
            )}
            {!blocked.length && !busy.length && ageGroup && <p className="text-xs text-emerald-800">Open for {ageGroup}</p>}
          </div>
        </div>
      ))}
      {load && ageGroup && (anyBlocked || anyBusy) && (
        <p className="text-xs text-brand-taupe">
          {anyBlocked ? "A meeting is in a no-classes time. " : ""}
          You can still approve, send it back to ask for another time, or approve and move the class later.
        </p>
      )}
    </div>
  );
}