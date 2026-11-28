import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  loadHouseholdMemberRequests,
  reviewHouseholdMember,
} from "../data/adminMembershipEnrollment";

function formatDate(value) {
  return value
    ? new Date(`${value}T12:00:00`).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "—";
}

export default function AdminMemberRequestsPage() {
  const [status, setStatus] = useState("pending");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    loadHouseholdMemberRequests(status === "all" ? null : status)
      .then(setRequests)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [status, reloadKey]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/households"
          className="text-sm font-semibold text-brand-navy underline"
        >
          ← Back to Households
        </Link>
        <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-brand-junior">
          Members &amp; Families
        </p>
        <h1 className="brand-title mt-2 text-3xl text-brand-navy">
          New Family Members
        </h1>
        <p className="mt-2 text-sm text-brand-taupe">
          People families added during enrollment. Before approving, create
          their Latter UP account in Google Admin using the address shown.
          Approving makes them active and lets them sign in.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ["pending", "Waiting for review"],
          ["approved", "Approved"],
          ["rejected", "Not approved"],
          ["all", "All"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatus(key)}
            className={status === key ? "btn-primary" : "btn-secondary"}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-brand-taupe">Loading…</p>
      ) : requests.length === 0 ? (
        <p className="text-brand-taupe">No requests here.</p>
      ) : (
        <ul className="space-y-4">
          {requests.map((r) => (
            <RequestCard
              key={r.id}
              request={r}
              onDone={() => setReloadKey((k) => k + 1)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RequestCard({ request: r, onDone }) {
  const [googleEmail, setGoogleEmail] = useState(r.requested_google_email);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function decide(decision) {
    setBusy(true);
    setError("");
    try {
      await reviewHouseholdMember({
        requestId: r.id,
        decision,
        googleEmail,
        notes: notes || null,
      });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <li className="space-y-3 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-extrabold text-brand-navy">
            {r.name}
            {r.preferred_name ? ` (${r.preferred_name})` : ""}
          </p>
          <p className="text-sm text-brand-taupe">
            {r.household} · Family ID {r.legacy_family_id} · Profile{" "}
            {r.legacy_profile_id}
          </p>
        </div>
        <span className="rounded-full bg-brand-sand/20 px-2 py-0.5 text-xs font-bold capitalize text-brand-navy">
          {r.status}
        </span>
      </div>

      <p className="text-sm text-brand-navy">
        {r.relationship === "child"
          ? `Child · ${r.member_type} · born ${formatDate(r.birth_date)}`
          : `Parent/guardian · adult · household manager${
              r.birthday_month
                ? ` · birthday ${new Date(2000, r.birthday_month - 1, r.birthday_day).toLocaleDateString("en-US", { month: "long", day: "numeric" })}`
                : ""
            }`}
        {r.personal_email && ` · ${r.personal_email}`}
      </p>
      <p className="text-xs text-brand-taupe">Added by {r.requested_by}</p>

      {r.status === "pending" ? (
        <>
          <label className="block text-sm font-semibold text-brand-navy">
            Latter UP Google account
            <input
              type="email"
              value={googleEmail}
              onChange={(e) => setGoogleEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-brand-navy">
            Note (optional)
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 font-normal"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm font-semibold text-red-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <p className="text-xs font-semibold text-brand-navy">
              Create {googleEmail} in Google Admin before approving.
            </p>
            <button
              type="button"
              className="btn-primary"
              disabled={busy || !googleEmail.trim()}
              onClick={() => decide("approved")}
            >
              Approve
            </button>
            <button
              type="button"
              className="btn-danger"
              disabled={busy}
              onClick={() => decide("rejected")}
            >
              Don't Approve
            </button>
          </div>
        </>
      ) : (
        <p className="text-sm text-brand-navy">
          Google account: {r.requested_google_email}
          {r.review_notes && (
            <span className="text-brand-taupe"> · {r.review_notes}</span>
          )}
        </p>
      )}
    </li>
  );
}
