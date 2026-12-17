import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, Loader2, Pencil, Plus, Send, Trash2, X } from "lucide-react";
import { usePermissions } from "../contexts/PermissionContext";
import HelpText from "../components/help/HelpText";
import { gmailCompose } from "../components/ErrorScreen";
import {
  HELP_CATEGORIES,
  deleteFaq,
  loadAdminFaqs,
  loadAdminSupportRequests,
  moveFaq,
  replySupportRequest,
  saveFaq,
  setSupportRequestStatus,
} from "../data/help";

// Admin → Support: members' questions from the Help page, and the Help page's FAQ answers.
// New questions also email support@latterup.org; replies here are emailed to the member and kept with the question.

const field = "mt-1 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2 text-sm font-normal text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20 disabled:bg-stone-100";
const STATUS = {
  open: ["Waiting", "bg-brand-gold/15 text-brand-navy"],
  answered: ["Answered", "bg-emerald-50 text-emerald-800"],
  closed: ["Closed", "bg-stone-100 text-brand-taupe"],
};
const when = (d) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function AdminSupportPage() {
  const [params, setParams] = useSearchParams();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("admin.support.manage");
  const tab = params.get("tab") === "faqs" && canManage ? "faqs" : "questions";
  return (
    <div className="space-y-5">
      <header>
        <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Admin
        </Link>
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">Support</h1>
        <p className="mt-1 text-sm text-brand-taupe">
          Questions members send from the <Link to="/help" className="font-bold text-brand-navy underline decoration-brand-sky underline-offset-2">Help page</Link>, and the answers on it. New questions also go to support@latterup.org.
        </p>
      </header>
      {canManage && (
        <nav role="tablist" aria-label="Support sections" className="flex gap-1 border-b border-brand-sand/40">
          {[["questions", "Questions"], ["faqs", "FAQs"]].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key}
              onClick={() => setParams(key === "questions" ? {} : { tab: key }, { replace: true })}
              className={`focus-ring -mb-px rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-extrabold transition ${tab === key ? "border-brand-navy text-brand-navy" : "border-transparent text-brand-taupe hover:text-brand-navy"}`}>
              {label}
            </button>
          ))}
        </nav>
      )}
      {tab === "faqs" ? <FaqsTab /> : <QuestionsTab canManage={canManage} />}
    </div>
  );
}

// ---------- Questions ----------

function QuestionsTab({ canManage }) {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState("open");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const selectedId = params.get("request");

  // Load everything once and filter here, so a question stays open on screen after you answer it.
  const reload = () => loadAdminSupportRequests("all").then(setRows).catch((e) => setError(e.message));
  useEffect(() => {
    reload();
  }, []);

  const selected = rows?.find((r) => r.id === selectedId) ?? null;
  const select = (id) => {
    const next = new URLSearchParams(params);
    if (id) next.set("request", id);
    else next.delete("request");
    setParams(next, { replace: true });
  };
  const shown = (rows ?? []).filter((r) => view === "all" || r.status === view || r.id === selectedId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[["open", "Waiting"], ["answered", "Answered"], ["closed", "Closed"], ["all", "All"]].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setView(key)} aria-pressed={view === key}
            className={`focus-ring rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${view === key ? "border-brand-navy bg-brand-navy text-white" : "border-brand-sand/60 bg-white text-brand-navy hover:border-brand-sky"}`}>
            {label}{rows && key !== "all" ? ` (${rows.filter((r) => r.status === key).length})` : ""}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {!rows ? (
        !error && <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <ul className="space-y-2">
            {shown.length === 0 && (
              <li className="rounded-2xl border border-brand-sand/40 bg-white p-5 text-sm text-brand-taupe">
                {view === "open" ? "Nothing waiting. 🎉" : "No questions here."}
              </li>
            )}
            {shown.map((r) => {
              const [label, tone] = STATUS[r.status] ?? STATUS.open;
              const last = r.messages[r.messages.length - 1];
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => select(r.id)}
                    className={`focus-ring w-full rounded-2xl border bg-white p-3.5 text-left transition ${r.id === selectedId ? "border-brand-navy shadow-sm" : "border-brand-sand/40 hover:border-brand-sky/60"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-extrabold text-brand-navy">{r.subject}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${tone}`}>{label}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-brand-taupe">{r.name}{r.family ? ` · ${r.family}` : ""} · {when(r.last_message_at)}</p>
                    {last && <p className="mt-1.5 line-clamp-2 text-xs text-brand-taupe">{last.from_support ? "You: " : ""}{last.body}</p>}
                  </button>
                </li>
              );
            })}
          </ul>
          {selected ? (
            <RequestPanel key={selected.id} request={selected} canManage={canManage} onClose={() => select(null)} onChanged={reload} />
          ) : (
            <div className="hidden rounded-2xl border border-dashed border-brand-sand/50 p-6 text-sm text-brand-taupe lg:block">Pick a question to read it and reply.</div>
          )}
        </div>
      )}
    </div>
  );
}

function RequestPanel({ request, canManage, onClose, onChanged }) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [label, tone] = STATUS[request.status] ?? STATUS.open;

  async function act(kind) {
    setBusy(kind);
    setError("");
    try {
      if (kind === "reply" || kind === "reply_close") {
        await replySupportRequest(request.id, reply, kind === "reply_close");
        setReply("");
      } else {
        await setSupportRequestStatus(request.id, kind);
      }
      await onChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-brand-sand/40 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold text-brand-navy">{request.subject}</h2>
          <p className="mt-0.5 text-xs text-brand-taupe">
            {request.name}{request.family ? ` · ${request.family}` : ""}
            {request.email && (
              <> · <a href={gmailCompose(request.email, `Re: ${request.subject}`)} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline decoration-brand-sky underline-offset-2">{request.email}</a></>
            )}
          </p>
          <p className="mt-0.5 text-xs text-brand-taupe">
            {request.topic}
            {request.page_path && <> · asked from <Link to={request.page_path} className="font-semibold text-brand-navy underline decoration-brand-sky underline-offset-2">{request.page_path}</Link></>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${tone}`}>{label}</span>
          <button type="button" onClick={onClose} aria-label="Close" className="btn-icon"><X size={16} /></button>
        </div>
      </div>

      <div className="space-y-2.5">
        {request.messages.map((m) => (
          <div key={m.id} className={`rounded-xl p-3 ${m.from_support ? "border border-brand-sky/40 bg-brand-sky/10" : "bg-stone-50"}`}>
            <p className="mb-1 text-xs font-bold text-brand-navy">
              {m.author}{m.from_support && " (support)"} <span className="font-normal text-brand-taupe">· {when(m.created_at)}</span>
            </p>
            <HelpText text={m.body} />
          </div>
        ))}
      </div>

      {canManage ? (
        <div className="space-y-2">
          <label className="block text-xs font-bold text-brand-navy">
            Reply
            <textarea rows={4} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={5000} className={field} disabled={Boolean(busy)}
              placeholder="They'll get this by email and see it on their Help page." />
          </label>
          {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary !py-2" disabled={Boolean(busy) || !reply.trim()} onClick={() => act("reply")}>
              {busy === "reply" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send reply
            </button>
            <button type="button" className="btn-secondary !py-1.5" disabled={Boolean(busy) || !reply.trim()} onClick={() => act("reply_close")}>
              Send & close
            </button>
            <span className="flex-1" />
            {request.status === "closed" ? (
              <button type="button" className="text-xs font-bold text-brand-navy underline" disabled={Boolean(busy)} onClick={() => act("open")}>Reopen</button>
            ) : (
              <button type="button" className="text-xs font-bold text-brand-navy underline" disabled={Boolean(busy)} onClick={() => act("closed")}>Close without replying</button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-brand-taupe">You can read support questions; replying needs Manage Support.</p>
      )}
    </section>
  );
}

// ---------- FAQs ----------

const BLANK = { id: null, category: HELP_CATEGORIES[0], question: "", answer: "", keywords: "", link_path: "", link_label: "", audience: "everyone", is_published: true };

function FaqsTab() {
  const [faqs, setFaqs] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const reload = () => loadAdminFaqs().then(setFaqs).catch((e) => setError(e.message));
  useEffect(() => {
    reload();
  }, []);

  const groups = useMemo(() => {
    const cats = [...HELP_CATEGORIES, ...new Set((faqs ?? []).map((f) => f.category).filter((c) => !HELP_CATEGORIES.includes(c)))];
    return cats.map((c) => [c, (faqs ?? []).filter((f) => f.category === c)]).filter(([, items]) => items.length);
  }, [faqs]);

  async function run(fn) {
    setError("");
    try {
      await fn();
      await reload();
    } catch (e) {
      setError(e.message);
    }
  }

  if (!faqs) return error ? <p role="alert" className="text-sm font-semibold text-red-700">{error}</p> : <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-brand-taupe">{faqs.length} answers. Members search these on the Help page; hidden ones aren't shown.</p>
        <button type="button" className="btn-primary" onClick={() => setEditing({ ...BLANK })}><Plus size={16} /> Add a question</button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {groups.map(([cat, items]) => (
        <section key={cat} className="space-y-2">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-brand-taupe">{cat}</h2>
          <ul className="divide-y divide-brand-sand/30 overflow-hidden rounded-2xl border border-brand-sand/40 bg-white">
            {items.map((f, i) => (
              <li key={f.id} className={`flex items-center gap-2 px-3 py-2.5 ${f.is_published ? "" : "bg-stone-50"}`}>
                <div className="flex flex-col">
                  <button type="button" className="rounded p-0.5 text-brand-taupe hover:text-brand-navy disabled:opacity-25" disabled={i === 0} onClick={() => run(() => moveFaq(f.id, -1))} aria-label="Move up"><ArrowUp size={14} /></button>
                  <button type="button" className="rounded p-0.5 text-brand-taupe hover:text-brand-navy disabled:opacity-25" disabled={i === items.length - 1} onClick={() => run(() => moveFaq(f.id, 1))} aria-label="Move down"><ArrowDown size={14} /></button>
                </div>
                <button type="button" onClick={() => setEditing({ ...BLANK, ...f, keywords: f.keywords ?? "", link_path: f.link_path ?? "", link_label: f.link_label ?? "" })}
                  className="min-w-0 flex-1 text-left">
                  <span className={`block truncate text-sm font-bold ${f.is_published ? "text-brand-navy" : "text-brand-taupe line-through"}`}>{f.question}</span>
                  <span className="block truncate text-xs text-brand-taupe">
                    {f.audience === "admins" && <span className="mr-1.5 rounded bg-brand-navy/10 px-1.5 py-px text-[10px] font-extrabold uppercase text-brand-navy">Admins only</span>}
                    {f.link_path && <span className="mr-1.5">→ {f.link_path}</span>}
                    {f.updated_by && `Edited by ${f.updated_by}`}
                  </span>
                </button>
                <button type="button" className="btn-icon" title={f.is_published ? "Hide" : "Show"} aria-label={f.is_published ? "Hide" : "Show"}
                  onClick={() => run(() => saveFaq({ ...f, is_published: !f.is_published }))}>
                  {f.is_published ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
                <button type="button" className="btn-icon" aria-label="Edit" onClick={() => setEditing({ ...BLANK, ...f, keywords: f.keywords ?? "", link_path: f.link_path ?? "", link_label: f.link_label ?? "" })}>
                  <Pencil size={15} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {editing && (
        <FaqEditor faq={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await reload(); }}
          onDelete={async () => { await deleteFaq(editing.id); setEditing(null); await reload(); }} />
      )}
    </div>
  );
}

function FaqEditor({ faq, onClose, onSaved, onDelete }) {
  const [f, setF] = useState(faq);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveFaq(f);
      await onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="absolute inset-0 bg-brand-navy/40" aria-label="Close" onClick={onClose} />
      <form onSubmit={save} className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-brand-sand/40 px-5 py-4">
          <h2 className="text-lg font-extrabold text-brand-navy">{f.id ? "Edit answer" : "New question"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="btn-icon"><X size={16} /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-bold text-brand-navy">
              Topic
              <select value={f.category} onChange={set("category")} className={field}>
                {[...new Set([...HELP_CATEGORIES, f.category])].map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="block text-xs font-bold text-brand-navy">
              Who sees it
              <select value={f.audience} onChange={set("audience")} className={field}>
                <option value="everyone">Everyone</option>
                <option value="admins">Admins only</option>
              </select>
            </label>
          </div>
          <label className="block text-xs font-bold text-brand-navy">
            Question
            <input value={f.question} onChange={set("question")} maxLength={300} className={field} placeholder="How do I…?" />
          </label>
          <label className="block text-xs font-bold text-brand-navy">
            Answer
            <textarea rows={9} value={f.answer} onChange={set("answer")} maxLength={6000} className={`${field} font-mono text-[13px]`} />
            <span className="mt-1 block font-normal text-brand-taupe">
              Blank line = new paragraph · start a line with "- " for bullets or "1. " for steps · **bold** · email addresses become links.
            </span>
          </label>
          {f.answer.trim() && (
            <div className="rounded-xl border border-brand-sand/40 bg-stone-50 p-4">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">Preview</p>
              <p className="mb-2 font-extrabold text-brand-navy">{f.question || "Your question"}</p>
              <HelpText text={f.answer} />
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-bold text-brand-navy">
              Button to a page (optional)
              <input value={f.link_path} onChange={set("link_path")} className={field} placeholder="/registration" />
            </label>
            <label className="block text-xs font-bold text-brand-navy">
              Button label
              <input value={f.link_label} onChange={set("link_label")} maxLength={60} className={field} placeholder="Go to Registration" />
            </label>
          </div>
          <label className="block text-xs font-bold text-brand-navy">
            Extra search words (optional)
            <input value={f.keywords} onChange={set("keywords")} maxLength={500} className={field} placeholder="Other words people might type, e.g. drop cancel unenroll" />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
            <input type="checkbox" checked={f.is_published} onChange={set("is_published")} /> Show on the Help page
          </label>
          {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        </div>
        <div className="flex items-center gap-2 border-t border-brand-sand/40 px-5 py-3">
          <button type="submit" className="btn-primary" disabled={busy || !f.question.trim() || !f.answer.trim()}>
            {busy && <Loader2 size={15} className="animate-spin" />} Save
          </button>
          <button type="button" className="btn-secondary !py-2" onClick={onClose}>Cancel</button>
          <span className="flex-1" />
          {f.id && (confirmDelete ? (
            <span className="flex items-center gap-2 text-sm">
              <span className="text-brand-taupe">Delete this answer?</span>
              <button type="button" className="font-bold text-red-700 underline" onClick={onDelete}>Delete</button>
              <button type="button" className="font-bold text-brand-navy underline" onClick={() => setConfirmDelete(false)}>Keep</button>
            </span>
          ) : (
            <button type="button" className="btn-icon-danger" aria-label="Delete" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /></button>
          ))}
        </div>
      </form>
    </div>
  );
}