import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download } from "lucide-react";
import { loadAdminForm, loadAdminFormResponses } from "../data/adminForms";

function formatDateTime(value) {
  return value
    ? new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
}

function displayValue(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function csvCell(value) {
  const text = displayValue(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export default function AdminFormResponsesPage() {
  const { formId } = useParams();
  const [form, setForm] = useState(null);
  const [responses, setResponses] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    Promise.all([loadAdminForm(formId), loadAdminFormResponses(formId)])
      .then(([f, r]) => {
        setForm(f);
        setResponses(r);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [formId]);

  const isPublic = form?.response_scope === "public";

  // Current questions in order, then any keys only found in saved responses.
  const columns = useMemo(() => {
    if (!form) return [];
    const current = form.sections.flatMap((s) => s.questions.map((q) => ({ key: q.question_key, label: q.prompt })));
    const known = new Set(current.map((c) => c.key));
    const extra = [];
    responses.forEach((r) =>
      (r.answers ?? []).forEach((a) => {
        if (!known.has(a.question_key)) {
          known.add(a.question_key);
          extra.push({ key: a.question_key, label: `${a.prompt} (removed)` });
        }
      }),
    );
    return [...current, ...extra];
  }, [form, responses]);

  const rows = useMemo(
    () =>
      responses.map((r) => {
        const answers = Object.fromEntries((r.answers ?? []).map((a) => [a.question_key, a.value]));
        return {
          id: r.id,
          who: isPublic ? r.public_name : r.person_name || r.family_name || "",
          family: isPublic ? r.public_email : r.family_name ? `${r.family_name} (${r.legacy_family_id})` : "",
          program: r.member_type ?? "",
          submittedBy: r.submitted_by ?? "",
          submittedAt: r.updated_at || r.submitted_at,
          answers,
        };
      }),
    [responses, isPublic],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      [row.who, row.family, row.submittedBy, ...Object.values(row.answers).map(displayValue)]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [rows, search]);

  function exportCsv() {
    const header = isPublic
      ? ["Name", "Email", "Submitted", ...columns.map((c) => c.label)]
      : ["Family", "Person or student", "Program", "Submitted by", "Submitted", ...columns.map((c) => c.label)];
    const lines = visible.map((row) =>
      (isPublic
        ? [row.who, row.family, formatDateTime(row.submittedAt)]
        : [row.family, row.who, row.program, row.submittedBy, formatDateTime(row.submittedAt)]
      ).concat(columns.map((c) => row.answers[c.key])),
    );
    const csv = [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${form.slug}-responses.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <p className="text-brand-taupe">Loading…</p>;
  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link to={`/admin/forms/${formId}`} className="text-sm font-semibold text-brand-navy underline">← Back to form</Link>
        <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-brand-junior">Responses</p>
        <h1 className="brand-title mt-2 text-3xl text-brand-navy">{form.title}</h1>
        <p className="mt-1 text-sm text-brand-taupe">{responses.length} {responses.length === 1 ? "response" : "responses"}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search names and answers"
          className="w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2.5 text-sm text-brand-navy sm:max-w-sm" />
        <button type="button" className="btn-secondary" disabled={visible.length === 0} onClick={exportCsv}>
          <Download size={14} /> Export CSV
        </button>
        {search && <span className="text-sm text-brand-taupe">Showing {visible.length} of {rows.length}</span>}
      </div>

      {visible.length === 0 ? (
        <p className="text-brand-taupe">{responses.length === 0 ? "No responses yet." : "No responses match your search."}</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-brand-sand/40 text-xs uppercase tracking-wide text-brand-taupe">
              <tr>
                {isPublic ? (
                  <>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3">Family</th>
                    <th className="px-4 py-3">Person / student</th>
                    <th className="px-4 py-3">Program</th>
                    <th className="px-4 py-3">Submitted by</th>
                  </>
                )}
                <th className="px-4 py-3">Submitted</th>
                {columns.map((c) => <th key={c.key} className="min-w-[10rem] px-4 py-3 normal-case">{c.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-sand/25 text-brand-navy">
              {visible.map((row) => (
                <tr key={row.id} className="align-top">
                  {isPublic ? (
                    <>
                      <td className="px-4 py-3 font-semibold">{row.who}</td>
                      <td className="px-4 py-3 text-brand-taupe">{row.family}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3 font-semibold">{row.family}</td>
                      <td className="px-4 py-3">{row.who}</td>
                      <td className="px-4 py-3 capitalize text-brand-taupe">{row.program}</td>
                      <td className="px-4 py-3 text-brand-taupe">{row.submittedBy}</td>
                    </>
                  )}
                  <td className="px-4 py-3 text-xs text-brand-taupe">{formatDateTime(row.submittedAt)}</td>
                  {columns.map((c) => (
                    <td key={c.key} className="whitespace-pre-wrap px-4 py-3">{displayValue(row.answers[c.key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}