import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, Copy, Download, X } from "lucide-react";
import { loadAdminForm, loadAdminFormNonresponders, loadAdminFormResponses } from "../data/adminForms";

// Responses to one form, four ways:
//   People       — who answered; click someone to read their answers top to bottom
//   By question  — each question with its answers (counts and bars for choice questions)
//   Table        — the full grid, one column per question (best for short forms)
//   Haven't answered — member forms only: who in the audience has no response yet

const CHOICE_TYPES = ["single_choice", "multiple_choice", "dropdown", "yes_no"];
const VIEW_KEY = "lu.formResponses.view";

function formatDateTime(value) {
  return value
    ? new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
}

function displayValue(value) {
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(displayValue).join(", ");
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
  const [waiting, setWaiting] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [view, setViewState] = useState(null);
  const [openRow, setOpenRow] = useState(null);

  useEffect(() => {
    Promise.all([loadAdminForm(formId), loadAdminFormResponses(formId)])
      .then(([f, r]) => {
        setForm(f);
        setResponses(r);
        if (f.response_scope !== "public") loadAdminFormNonresponders(formId).then(setWaiting).catch(() => setWaiting([]));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [formId]);

  const isPublic = form?.response_scope === "public";

  // Current questions in order, then any keys only found in saved responses.
  const columns = useMemo(() => {
    if (!form) return [];
    const current = form.sections.flatMap((s) =>
      s.questions.map((q) => ({ key: q.question_key, label: q.prompt, type: q.question_type, options: q.options ?? [], section: s.title })),
    );
    const known = new Set(current.map((c) => c.key));
    const extra = [];
    responses.forEach((r) =>
      (r.answers ?? []).forEach((a) => {
        if (!known.has(a.question_key)) {
          known.add(a.question_key);
          extra.push({ key: a.question_key, label: `${a.prompt} (removed)`, type: a.question_type, options: [] });
        }
      }),
    );
    return [...current, ...extra];
  }, [form, responses]);

  // Default view: People for longer forms, Table for short ones; then whatever was picked last.
  useEffect(() => {
    if (!form || view) return;
    let saved = null;
    try {
      saved = localStorage.getItem(VIEW_KEY);
    } catch {
      /* ignore */
    }
    setViewState(saved && saved !== "waiting" ? saved : columns.length > 6 ? "people" : "table");
  }, [form, columns.length, view]);
  const setView = (v) => {
    setViewState(v);
    try {
      if (v !== "waiting") localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* ignore */
    }
  };

  const rows = useMemo(
    () =>
      responses.map((r) => ({
        id: r.id,
        who: isPublic ? r.public_name : r.person_name || r.family_name || "",
        family: isPublic ? r.public_email : r.family_name ? `${r.family_name} (${r.legacy_family_id})` : "",
        program: r.member_type ?? "",
        submittedBy: r.submitted_by ?? "",
        submittedAt: r.updated_at || r.submitted_at,
        answers: Object.fromEntries((r.answers ?? []).map((a) => [a.question_key, a.value])),
      })),
    [responses, isPublic],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      [row.who, row.family, row.submittedBy, ...Object.values(row.answers).map(displayValue)].join(" ").toLowerCase().includes(needle),
    );
  }, [rows, search]);

  function exportCsv() {
    const header = isPublic
      ? ["Name", "Email", "Submitted", ...columns.map((c) => c.label)]
      : ["Family", "Person or student", "Program", "Submitted by", "Submitted", ...columns.map((c) => c.label)];
    const lines = visible.map((row) =>
      (isPublic ? [row.who, row.family, formatDateTime(row.submittedAt)] : [row.family, row.who, row.program, row.submittedBy, formatDateTime(row.submittedAt)]).concat(
        columns.map((c) => row.answers[c.key]),
      ),
    );
    const csv = [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${form.slug}-responses.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <p className="text-brand-taupe">Loading…</p>;
  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;

  const views = [
    ["people", "People"],
    ["question", "By question"],
    ["table", "Table"],
    ...(isPublic ? [] : [["waiting", `Haven't answered${waiting ? ` (${waiting.length})` : ""}`]]),
  ];

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">
          <Link to="/admin/forms" className="focus-ring inline-flex items-center gap-1.5 hover:text-brand-navy">
            <ArrowLeft size={14} /> Forms
          </Link>
          <Link to={`/admin/forms/${formId}`} className="focus-ring hover:text-brand-navy">Edit this form</Link>
        </div>
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">{form.title}</h1>
        <p className="mt-1 text-sm text-brand-taupe">
          Responses · {responses.length} so far · {columns.length} {columns.length === 1 ? "question" : "questions"}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="inline-flex flex-wrap rounded-xl border border-brand-sand/50 bg-white p-1">
          {views.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`focus-ring rounded-lg px-3 py-1.5 text-sm font-bold transition ${view === key ? "bg-brand-navy text-white" : "text-brand-navy hover:bg-brand-sand/15"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {view !== "waiting" && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search names and answers"
              className="focus-ring w-full rounded-xl border border-brand-sand/50 bg-white px-3 py-2 text-sm text-brand-navy sm:w-64"
            />
            <button type="button" className="btn-secondary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm" disabled={visible.length === 0} onClick={exportCsv}>
              <Download size={14} /> Export CSV
            </button>
          </div>
        )}
      </div>
      {search && view !== "waiting" && <p className="-mt-2 text-sm text-brand-taupe">Showing {visible.length} of {rows.length}</p>}

      {view === "waiting" ? (
        <NotAnswered rows={waiting} scope={form.response_scope} />
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-brand-sand/60 bg-white p-6 text-center text-sm text-brand-taupe">
          {responses.length === 0 ? "No responses yet." : "No responses match your search."}
        </p>
      ) : view === "people" ? (
        <PeopleList rows={visible} isPublic={isPublic} onOpen={setOpenRow} />
      ) : view === "question" ? (
        <ByQuestion columns={columns} rows={visible} />
      ) : (
        <ResponseTable columns={columns} rows={visible} isPublic={isPublic} />
      )}

      {openRow && <ResponseDrawer row={openRow} columns={columns} isPublic={isPublic} onClose={() => setOpenRow(null)} />}
    </div>
  );
}

// ---------- People ----------

function PeopleList({ rows, isPublic, onOpen }) {
  return (
    <ul className="divide-y divide-brand-sand/30 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
      {rows.map((row) => (
        <li key={row.id}>
          <button type="button" onClick={() => onOpen(row)} className="group flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-brand-sky/5">
            <div className="min-w-0 flex-1">
              <p className="font-extrabold text-brand-navy group-hover:underline">{row.who || row.family || "—"}</p>
              <p className="truncate text-xs text-brand-taupe">
                {(isPublic
                  ? [row.family]
                  : [row.who !== row.family?.replace(/ \(.*\)$/, "") && row.family, row.program && row.program[0].toUpperCase() + row.program.slice(1), row.submittedBy && `by ${row.submittedBy}`]
                )
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <span className="hidden shrink-0 text-xs text-brand-taupe sm:block">{formatDateTime(row.submittedAt)}</span>
            <ChevronRight size={17} className="shrink-0 text-brand-sand group-hover:text-brand-sky" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function ResponseDrawer({ row, columns, isPublic, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  let lastSection = null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-brand-navy/35" />
      <aside role="dialog" aria-modal="true" className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-brand-sand/30 px-6 py-4">
          <div className="min-w-0">
            <h2 className="brand-title text-2xl leading-tight text-brand-navy">{row.who || row.family}</h2>
            <p className="mt-1 text-sm text-brand-taupe">
              {[row.family && !row.family.startsWith(row.who) && row.family, row.submittedBy && `submitted by ${row.submittedBy}`, formatDateTime(row.submittedAt)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button type="button" onClick={onClose} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <dl className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {columns.map((c) => {
            const showSection = c.section && c.section !== lastSection;
            lastSection = c.section ?? lastSection;
            const value = displayValue(row.answers[c.key]);
            return (
              <div key={c.key}>
                {showSection && <p className="mb-2 mt-2 text-xs font-extrabold uppercase tracking-wide text-brand-taupe">{c.section}</p>}
                <dt className="text-sm font-bold text-brand-navy">{c.label}</dt>
                <dd className={`mt-0.5 whitespace-pre-wrap text-sm ${value ? "text-brand-navy/85" : "text-brand-taupe"}`}>{value || "—"}</dd>
              </div>
            );
          })}
        </dl>
      </aside>
    </div>
  );
}

// ---------- By question ----------

function ByQuestion({ columns, rows }) {
  return (
    <div className="space-y-3">
      {columns.map((c, i) => {
        const answered = rows.map((r) => ({ r, value: r.answers[c.key] })).filter((x) => displayValue(x.value).trim() !== "");
        const isChoice = CHOICE_TYPES.includes(c.type);
        return (
          <details key={c.key} open={i < 3} className="rounded-2xl border border-brand-sand/40 bg-white p-4 shadow-sm">
            <summary className="cursor-pointer font-bold text-brand-navy">
              {i + 1}. {c.label}
              <span className="ml-2 text-sm font-semibold text-brand-taupe">
                ({answered.length} {answered.length === 1 ? "answer" : "answers"})
              </span>
            </summary>
            {answered.length === 0 ? (
              <p className="mt-3 text-sm text-brand-taupe">No answers.</p>
            ) : isChoice ? (
              <ChoiceBars column={c} answered={answered} />
            ) : (
              <ul className="mt-3 divide-y divide-brand-sand/25">
                {answered.map(({ r, value }) => (
                  <li key={r.id} className="py-2">
                    <p className="text-xs font-bold text-brand-taupe">{r.who || r.family}</p>
                    <p className="mt-0.5 whitespace-pre-wrap text-sm text-brand-navy">{displayValue(value)}</p>
                  </li>
                ))}
              </ul>
            )}
          </details>
        );
      })}
    </div>
  );
}

function ChoiceBars({ column, answered }) {
  const [showWho, setShowWho] = useState(null);
  const picks = answered.flatMap(({ r, value }) => (Array.isArray(value) ? value : [value]).map((v) => ({ r, v: displayValue(v) })));
  const options = [...new Set([...(column.type === "yes_no" ? ["Yes", "No"] : column.options.map(String)), ...picks.map((p) => p.v)])];
  return (
    <div className="mt-3 space-y-2">
      {options.map((option) => {
        const who = picks.filter((p) => p.v === option);
        const pct = answered.length ? Math.round((who.length / answered.length) * 100) : 0;
        return (
          <div key={option} className="text-sm text-brand-navy">
            <div className="flex justify-between gap-3">
              <span>{option}</span>
              <button type="button" className="font-semibold underline-offset-2 hover:underline disabled:no-underline" disabled={who.length === 0} onClick={() => setShowWho(showWho === option ? null : option)}>
                {who.length} ({pct}%)
              </button>
            </div>
            <div className="mt-1 h-2 rounded-full bg-brand-sand/25">
              <div className="h-2 rounded-full bg-brand-navy" style={{ width: `${pct}%` }} />
            </div>
            {showWho === option && <p className="mt-1 text-xs text-brand-taupe">{who.map((p) => p.r.who || p.r.family).join(", ")}</p>}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Table ----------

function ResponseTable({ columns, rows, isPublic }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-brand-sand/30 bg-stone-50 text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">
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
            {columns.map((c) => (
              <th key={c.key} className="min-w-[10rem] px-4 py-3 normal-case">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-sand/25 text-brand-navy">
          {rows.map((row) => (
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
  );
}

// ---------- Haven't answered ----------

function NotAnswered({ rows, scope }) {
  const [copied, setCopied] = useState(false);
  if (rows === null) return <p className="text-brand-taupe">Loading…</p>;
  if (rows.length === 0) {
    return (
      <p className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">
        <Check size={17} /> Everyone this form is for has answered.
      </p>
    );
  }
  const emails = [...new Set(rows.flatMap((r) => r.contacts.map((c) => c.email)).filter(Boolean))];
  const noun = scope === "student" ? "students" : scope === "person" ? "people" : "families";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-brand-taupe">
          {rows.length} {noun} in this form's audience haven't answered. Contacts are each family's account managers.
        </p>
        {emails.length > 0 && (
          <button
            type="button"
            className="btn-secondary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(emails.join(", "));
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                /* ignore */
              }
            }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : `Copy ${emails.length} emails`}
          </button>
        )}
      </div>
      <ul className="divide-y divide-brand-sand/30 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
        {rows.map((r) => (
          <li key={r.person_id ?? r.household_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
            <div className="min-w-0">
              <p className="font-bold text-brand-navy">{r.name}</p>
              <p className="text-xs text-brand-taupe">
                {[r.person_id && r.family_name, r.legacy_family_id && `Family ID ${r.legacy_family_id}`, r.member_type && r.member_type[0].toUpperCase() + r.member_type.slice(1)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <p className="text-xs text-brand-taupe">
              {r.contacts.length === 0
                ? "No account manager on file"
                : r.contacts.map((c, i) => (
                    <span key={c.email ?? c.name}>
                      {i > 0 && ", "}
                      {c.name}
                      {c.email && (
                        <>
                          {" "}
                          <a href={`mailto:${c.email}`} className="text-brand-navy underline-offset-2 hover:underline">{c.email}</a>
                        </>
                      )}
                    </span>
                  ))}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}