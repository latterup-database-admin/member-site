import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bell, ChevronDown, Loader2, Mail, RotateCcw, Search, Send } from "lucide-react";
import { usePermissions } from "../contexts/PermissionContext";
import {
  loadEmailLog,
  loadEmailTemplates,
  loadNotificationMessages,
  previewEmail,
  retryEmail,
  saveEmailTemplate,
  saveNotificationMessage,
  sendSampleEmail,
} from "../data/adminEmails";

// Admin → Emails: see and change the wording of the site's automatic emails, and check what was sent.

const EMAILS = [
  { key: "notification", name: "Notifications", when: "Each bell notification, emailed right away (most people).",
    fields: ["button_label", "footer"], vars: [], note: "The heading and message come from each notification itself." },
  { key: "digest", name: "Daily summary", when: "Each morning, for people who chose a once-a-day summary.",
    fields: ["subject", "heading", "button_label", "footer"], vars: ["count"] },
  { key: "form_receipt", name: "Public form receipt", when: "When someone fills in a public form (not signed in).",
    fields: ["subject", "heading", "message", "footer"], vars: ["first_name", "name", "form_title"], note: "The form's own confirmation message is added below." },
  { key: "pay_link", name: "Bring-a-friend pay link", when: "When a family emails the pay link to their friend's parent.",
    fields: ["subject", "heading", "message", "note", "button_label", "footer"], vars: ["parent_first", "parent_name", "student_name", "family_name", "total", "hold_until"] },
  { key: "pay_receipt", name: "Bring-a-friend receipt", when: "When the friend's parent pays.",
    fields: ["subject", "heading", "message", "footer"], vars: ["student_name", "family_name", "total", "paid_at"] },
];
const LABEL = { subject: "Subject", heading: "Heading", message: "Message", note: "Note under the list", button_label: "Button", footer: "Small print" };
const MULTI = new Set(["message", "note", "footer"]);
const field = "mt-1 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2 text-sm font-normal text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20 disabled:bg-stone-100";

export default function AdminEmailsPage() {
  const [params, setParams] = useSearchParams();
  const tab = ["log", "messages"].includes(params.get("tab")) ? params.get("tab") : "emails";
  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">Emails</h1>
        <p className="mt-1 text-sm text-brand-taupe">What the site's automatic emails say, and what's been sent. Emails come from portal@latterup.org.</p>
      </header>
      <nav role="tablist" aria-label="Email sections" className="flex gap-1 border-b border-brand-sand/40">
        {[["emails", "Emails"], ["messages", "Notification messages"], ["log", "Sent log"]].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
            onClick={() => setParams(key === "emails" ? {} : { tab: key }, { replace: true })}
            className={`focus-ring -mb-px rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-extrabold transition ${tab === key ? "border-brand-navy text-brand-navy" : "border-transparent text-brand-taupe hover:text-brand-navy"}`}>
            {label}
          </button>
        ))}
      </nav>
      {tab === "emails" ? <EmailsTab /> : tab === "messages" ? <MessagesTab /> : <LogTab />}
    </div>
  );
}

// ---------- Emails: wording + live preview ----------

function EmailsTab() {
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("admin.settings.manage");
  const [saved, setSaved] = useState(null);
  const [current, setCurrent] = useState("notification");
  const [error, setError] = useState("");

  useEffect(() => {
    loadEmailTemplates().then(setSaved).catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;
  if (!saved) return <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>;
  const email = EMAILS.find((e) => e.key === current);

  return (
    <div className="grid gap-5 lg:grid-cols-[15rem_1fr]">
      <ul className="space-y-1">
        {EMAILS.map((e) => (
          <li key={e.key}>
            <button type="button" onClick={() => setCurrent(e.key)}
              className={`w-full rounded-xl px-3 py-2.5 text-left transition ${current === e.key ? "bg-brand-navy text-white" : "bg-white text-brand-navy ring-1 ring-brand-sand/40 hover:bg-brand-sand/10"}`}>
              <span className="block text-sm font-extrabold">{e.name}</span>
              {saved[e.key] && <span className={`block text-[11px] ${current === e.key ? "text-white/80" : "text-brand-taupe"}`}>Custom wording</span>}
            </button>
          </li>
        ))}
      </ul>
      <Editor key={current} email={email} saved={saved[current] ?? null} canEdit={canEdit}
        onSaved={(fields) => setSaved((s) => ({ ...s, [current]: fields }))} />
    </div>
  );
}

function Editor({ email, saved, canEdit, onSaved }) {
  const [defaults, setDefaults] = useState(null);
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);

  // First load: built-in wording comes back with the preview.
  useEffect(() => {
    previewEmail(email.key, saved ?? undefined)
      .then((p) => {
        setDefaults(p.defaults ?? {});
        setDraft(Object.fromEntries(email.fields.map((f) => [f, saved?.[f] ?? p.defaults?.[f] ?? ""])));
        setPreview(p);
      })
      .catch((e) => setMsg({ type: "error", text: e.message }));
  }, [email.key]); // eslint-disable-line react-hooks/exhaustive-deps

  function change(f, v) {
    const next = { ...draft, [f]: v };
    setDraft(next);
    setMsg(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => previewEmail(email.key, next).then(setPreview).catch(() => {}), 500);
  }

  const cleaned = (d) => Object.fromEntries(email.fields.map((f) => [f, (d[f] ?? "") === (defaults?.[f] ?? "") ? "" : d[f]]));

  async function save(fields) {
    setBusy("save");
    try {
      await saveEmailTemplate(email.key, fields);
      onSaved(Object.values(fields).some((v) => v) ? fields : null);
      setMsg({ type: "ok", text: "Saved. Emails from now on use this wording." });
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setBusy("");
    }
  }

  async function reset() {
    const d = Object.fromEntries(email.fields.map((f) => [f, defaults?.[f] ?? ""]));
    setDraft(d);
    previewEmail(email.key, d).then(setPreview).catch(() => {});
    await save(Object.fromEntries(email.fields.map((f) => [f, ""])));
  }

  async function sample() {
    setBusy("sample");
    try {
      const to = await sendSampleEmail(email.key);
      setMsg({ type: "ok", text: `A sample (saved wording) is on its way to ${to}.` });
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setBusy("");
    }
  }

  const dirty = draft && defaults && JSON.stringify(cleaned(draft)) !== JSON.stringify(Object.fromEntries(email.fields.map((f) => [f, saved?.[f] ?? ""])));

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,22rem)_1fr]">
      <section className="space-y-3 rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">{email.name}</h2>
          <p className="text-sm text-brand-taupe">{email.when}</p>
          {email.note && <p className="mt-1 text-xs text-brand-taupe">{email.note}</p>}
        </div>
        {!draft ? (
          <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={15} className="animate-spin" /> Loading…</p>
        ) : (
          <>
            {email.fields.map((f) => (
              <label key={f} className="block text-xs font-bold text-brand-navy">
                {LABEL[f]}
                {MULTI.has(f) ? (
                  <textarea rows={3} className={field} value={draft[f]} disabled={!canEdit} onChange={(e) => change(f, e.target.value)} />
                ) : (
                  <input className={field} value={draft[f]} disabled={!canEdit} onChange={(e) => change(f, e.target.value)} />
                )}
              </label>
            ))}
            {email.vars.length > 0 && (
              <p className="text-xs text-brand-taupe">
                Fill-ins you can use:{" "}
                {email.vars.map((v) => <code key={v} className="mr-1 rounded bg-stone-100 px-1 py-0.5 text-[11px] text-brand-navy">{`{${v}}`}</code>)}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {canEdit && (
                <button type="button" className="btn-primary !px-4 !py-2 text-sm" disabled={!dirty || busy} onClick={() => save(cleaned(draft))}>
                  {busy === "save" ? "Saving…" : "Save wording"}
                </button>
              )}
              {canEdit && saved && (
                <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-navy underline" disabled={busy} onClick={reset}>
                  <RotateCcw size={14} /> Back to the original
                </button>
              )}
              <button type="button" className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-brand-navy underline" disabled={busy} onClick={sample}>
                <Send size={14} /> Send me a sample
              </button>
            </div>
            {msg && <p role={msg.type === "error" ? "alert" : "status"} className={`text-sm ${msg.type === "error" ? "font-semibold text-red-700" : "text-emerald-700"}`}>{msg.text}</p>}
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-brand-sand/45 bg-white shadow-sm">
        <div className="border-b border-brand-sand/30 bg-stone-50 px-4 py-2.5 text-sm">
          <span className="text-brand-taupe">Subject: </span>
          <span className="font-semibold text-brand-navy">{preview?.subject ?? "…"}</span>
          <span className="float-right text-xs text-brand-taupe">Preview with sample details</span>
        </div>
        {preview ? (
          <iframe title={`${email.name} preview`} srcDoc={preview.html} sandbox="" className="h-[560px] w-full border-0" />
        ) : (
          <p className="p-6 text-sm text-brand-taupe">Drawing the preview…</p>
        )}
      </section>
    </div>
  );
}

// ---------- Notification messages (bell + email) ----------

const SAMPLE = {
  student: "Lily", class: "Modern Manners (Spring 1)", status: "denied", name: "Jane Smith", google_email: "janesmith@latterup.org",
  form: "Spring Field Trip Permission", due: "Due Jan 15", amount: "$25.00", late_amount: "$5.00", method: "check",
  charge: "Earth Science class fee", reason: "Covered by a scholarship", what: "Earth Science (Lily)",
  contribution: "Teaching: Earth Science", family: "Cardon Family", teacher: "Erika Cardon",
  classes: "Abby: Story Time (Spring 1)\nLily: Modern Manners (Spring 1), Earth Science (Spring)", count: "3",
  deadline: "Thursday, Jan 8 at 9:00 PM Central", parent: "Pat Lee", due_date: "January 15", students: "Lily, Abby",
  subject: "Can't find the waitlist", message: "It's on the Registration page, under Waitlists.",
};
const fillSample = (t) => String(t ?? "").replace(/\{(\w+)\}/g, (m, k) => SAMPLE[k] ?? m);

function MessagesTab() {
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("admin.settings.manage");
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadNotificationMessages().then(setRows).catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>;
  if (!rows) return <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>;

  const audiences = [...new Set(rows.map((r) => r.audience))];
  return (
    <div className="space-y-5">
      <p className="max-w-3xl text-sm text-brand-taupe">
        These show in the bell and are the heading and message of the matching email. Words in {"{curly brackets}"} are filled in for each person
        (like the student's name or the class).
      </p>
      {audiences.map((a) => (
        <section key={a}>
          <h2 className="mb-2 text-xs font-extrabold uppercase tracking-[0.14em] text-brand-taupe">To {a.toLowerCase()}</h2>
          <ul className="divide-y divide-brand-sand/25 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
            {rows.filter((r) => r.audience === a).map((r) => (
              <MessageRow key={r.key} row={r} open={open === r.key} canEdit={canEdit}
                onToggle={() => setOpen(open === r.key ? null : r.key)}
                onSaved={(title, body) => setRows((cur) => cur.map((x) => (x.key === r.key ? { ...x, title, body } : x)))} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function MessageRow({ row, open, canEdit, onToggle, onSaved }) {
  const current = { title: row.title || row.title_default, body: row.body || row.body_default };
  const [title, setTitle] = useState(current.title);
  const [body, setBody] = useState(current.body);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const custom = Boolean(row.title || row.body);
  const dirty = title !== current.title || body !== current.body;
  const unknown = [...`${title} ${body}`.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((v) => !(row.vars ?? []).includes(v));

  async function save(t, b) {
    setBusy(true);
    setMsg(null);
    try {
      const keepT = t === row.title_default ? "" : t;
      const keepB = b === row.body_default ? "" : b;
      await saveNotificationMessage(row.key, keepT, keepB);
      onSaved(keepT || null, keepB || null);
      setMsg({ type: "ok", text: "Saved. New notifications use this wording." });
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-brand-sand/10">
        <Bell size={15} className="shrink-0 text-brand-taupe" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-brand-navy">{row.label}</span>
          <span className="block truncate text-xs text-brand-taupe">{fillSample(current.title)} · {fillSample(current.body)}</span>
        </span>
        {custom && <span className="shrink-0 rounded-full bg-brand-sky/25 px-2 py-0.5 text-[10px] font-extrabold uppercase text-brand-navy">Custom</span>}
        <ChevronDown size={16} className={`shrink-0 text-brand-taupe transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="grid gap-4 border-t border-brand-sand/25 bg-stone-50/60 px-4 py-4 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-3">
            <label className="block text-xs font-bold text-brand-navy">
              Title
              <input className={field} value={title} disabled={!canEdit} maxLength={200} onChange={(e) => { setTitle(e.target.value); setMsg(null); }} />
            </label>
            <label className="block text-xs font-bold text-brand-navy">
              Message
              <textarea rows={2} className={field} value={body} disabled={!canEdit} maxLength={600} onChange={(e) => { setBody(e.target.value); setMsg(null); }} />
            </label>
            {(row.vars ?? []).length > 0 && (
              <p className="text-xs text-brand-taupe">
                Fill-ins: {(row.vars ?? []).map((v) => <code key={v} className="mr-1 rounded bg-white px-1 py-0.5 text-[11px] text-brand-navy ring-1 ring-brand-sand/40">{`{${v}}`}</code>)}
              </p>
            )}
            {unknown.length > 0 && (
              <p className="text-xs font-semibold text-red-700">
                {unknown.map((v) => `{${v}}`).join(", ")} can't be filled in here and would show as typed.
              </p>
            )}
            {canEdit && (
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="btn-primary !px-4 !py-2 text-sm" disabled={!dirty || busy || !title.trim()} onClick={() => save(title.trim(), body.trim())}>
                  {busy ? "Saving…" : "Save"}
                </button>
                {custom && (
                  <button type="button" disabled={busy} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-navy underline"
                    onClick={() => { setTitle(row.title_default); setBody(row.body_default); save(row.title_default, row.body_default); }}>
                    <RotateCcw size={14} /> Back to the original
                  </button>
                )}
              </div>
            )}
            {msg && <p role={msg.type === "error" ? "alert" : "status"} className={`text-sm ${msg.type === "error" ? "font-semibold text-red-700" : "text-emerald-700"}`}>{msg.text}</p>}
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">In the bell (sample)</p>
            <div className="rounded-xl border border-brand-sand/50 bg-white p-3 shadow-sm">
              <p className="text-sm font-bold text-brand-navy">{fillSample(title)}</p>
              {body && <p className="mt-0.5 whitespace-pre-line text-sm text-brand-taupe">{fillSample(body)}</p>}
            </div>
            <p className="mt-2 text-xs text-brand-taupe">The email uses the same title as its heading and subject, with the message underneath.</p>
          </div>
        </div>
      )}
    </li>
  );
}

// ---------- Sent log ----------

const STATUS = {
  sent: ["Sent", "bg-emerald-50 text-emerald-800 ring-emerald-200"],
  queued: ["Waiting", "bg-brand-gold/15 text-[#7a5410] ring-brand-gold/40"],
  sending: ["Sending", "bg-brand-sky/25 text-brand-navy ring-brand-sky"],
  failed: ["Failed", "bg-red-50 text-red-800 ring-red-200"],
};
const TEMPLATE_NAME = { notification: "Notification", digest: "Daily summary", form_receipt: "Form receipt", pay_link: "Pay link", pay_receipt: "Receipt", test: "Test" };
const stamp = (v) => (v ? new Date(v).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");

function LogTab() {
  const { hasPermission } = usePermissions();
  const canRetry = hasPermission("admin.settings.manage");
  const [rows, setRows] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");

  async function refresh() {
    try {
      setRows(await loadEmailLog({ search, status }));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    const t = setTimeout(refresh, 300);
    return () => clearTimeout(t);
  }, [search, status]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[16rem] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-taupe" />
          <input type="search" placeholder="Search by email address or subject" value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-brand-sand/60 bg-white py-2 pl-9 pr-3 text-sm text-brand-navy" />
        </label>
        {[[null, "All"], ["sent", "Sent"], ["queued", "Waiting"], ["failed", "Failed"]].map(([key, label]) => (
          <button key={label} type="button" onClick={() => setStatus(key)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${status === key ? "bg-brand-navy text-white" : "bg-white text-brand-navy ring-1 ring-brand-sand"}`}>
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-brand-taupe">The newest 200. Kept for 6 months.</p>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {!rows ? (
        <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-brand-sand/60 bg-white p-6 text-center text-sm text-brand-taupe">No emails here.</p>
      ) : (
        <ul className="divide-y divide-brand-sand/25 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white shadow-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-3 px-4 py-3 text-sm">
              <Mail size={16} className="mt-0.5 shrink-0 text-brand-taupe" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-brand-navy">{r.subject}</p>
                <p className="text-xs text-brand-taupe">
                  {r.person ? `${r.person} · ` : ""}{r.to} · {TEMPLATE_NAME[r.template] ?? r.template} · {stamp(r.sent_at ?? r.created_at)}
                </p>
                {r.status === "failed" && r.error && <p className="mt-1 break-words text-xs text-red-700">{r.error}</p>}
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${STATUS[r.status]?.[1]}`}>{STATUS[r.status]?.[0] ?? r.status}</span>
              {r.status === "failed" && canRetry && (
                <button type="button" onClick={() => retryEmail(r.id).then(refresh)} className="shrink-0 text-xs font-bold text-brand-navy underline">Try again</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}