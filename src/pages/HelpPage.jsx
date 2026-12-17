import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, ChevronDown, LifeBuoy, Loader2, MessageCircle, Search, Send, X } from "lucide-react";
import HelpText from "../components/help/HelpText";
import {
  HELP_CATEGORIES,
  SUPPORT_TOPICS,
  loadHelpFaqs,
  loadMySupportRequests,
  replyMySupportRequest,
  searchHelp,
  submitSupportRequest,
} from "../data/help";

// /help: search the FAQ answers, browse by topic, ask a person, and see replies to your questions.
// ?q=… starts a search (the top-bar search box sends people here); ?request=… opens one of your questions;
// ?from=… is the page they came from (sent along with a question so support can see where they were).

const field = "mt-1 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2.5 text-sm text-brand-navy outline-none focus:border-brand-sky focus:ring-2 focus:ring-brand-sky/20 disabled:bg-stone-100";
const STATUS = {
  open: ["Waiting for a reply", "bg-brand-gold/15 text-brand-navy"],
  answered: ["Answered", "bg-emerald-50 text-emerald-800"],
  closed: ["Closed", "bg-stone-100 text-brand-taupe"],
};
const when = (d) =>
  new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function HelpPage() {
  const [params, setParams] = useSearchParams();
  const [faqs, setFaqs] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [mine, setMine] = useState([]);
  const askRef = useRef(null);
  const from = params.get("from");
  const openRequest = params.get("request");

  useEffect(() => {
    loadHelpFaqs().then(setFaqs).catch((e) => setError(e.message));
    loadMySupportRequests().then(setMine).catch(() => {});
  }, []);

  // Search as they type (database text search: "teaching" finds "teach", the last word can be half-typed).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      return undefined;
    }
    let live = true;
    setSearching(true);
    const t = setTimeout(() => {
      searchHelp(q)
        .then((r) => live && setResults(r))
        .catch(() => live && setResults(localSearch(faqs ?? [], q)))
        .finally(() => live && setSearching(false));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query, faqs]);

  const byCategory = useMemo(() => {
    const map = new Map();
    for (const f of faqs ?? []) {
      if (!map.has(f.category)) map.set(f.category, []);
      map.get(f.category).push(f);
    }
    const order = (c) => (HELP_CATEGORIES.indexOf(c) === -1 ? 99 : HELP_CATEGORIES.indexOf(c));
    return [...map.entries()].sort((a, b) => order(a[0]) - order(b[0]));
  }, [faqs]);

  function setQ(value) {
    setQuery(value);
    const next = new URLSearchParams(params);
    if (value.trim()) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <header className="flex items-start gap-4">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-sky/20 text-brand-navy">
          <LifeBuoy size={22} />
        </div>
        <div>
          <h1 className="brand-title text-3xl text-brand-navy">Help & Support</h1>
          <p className="mt-1 text-sm text-brand-taupe">
            Search for an answer, or{" "}
            <button type="button" onClick={() => askRef.current?.scrollIntoView({ behavior: "smooth" })} className="font-bold text-brand-navy underline decoration-brand-sky underline-offset-2">
              ask a person
            </button>
            .
          </p>
        </div>
      </header>

      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-taupe/70" />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQ(e.target.value)}
          autoFocus={Boolean(params.get("q"))}
          placeholder='Ask a question, like "how do I add a bring a friend"'
          aria-label="Search help"
          className="w-full rounded-2xl border-2 border-brand-sand/50 bg-white py-3.5 pl-11 pr-11 text-base text-brand-navy shadow-sm outline-none placeholder:text-brand-taupe/60 focus:border-brand-sky focus:ring-4 focus:ring-brand-sky/15"
        />
        {searching ? (
          <Loader2 size={18} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-brand-taupe" />
        ) : query ? (
          <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="focus-ring absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-brand-taupe hover:text-brand-navy">
            <X size={18} />
          </button>
        ) : null}
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}

      {results ? (
        <section aria-live="polite" className="space-y-2.5">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-brand-taupe">
            {results.length ? "Best matches" : "No matches"}
          </h2>
          {results.length ? (
            results.map((f, i) => <FaqItem key={f.id} faq={f} startOpen={i === 0} showCategory />)
          ) : (
            <div className="rounded-2xl border border-brand-sand/40 bg-white p-5 text-sm text-brand-taupe">
              We couldn't find an answer for that. Try other words, browse the topics below, or{" "}
              <button type="button" onClick={() => askRef.current?.scrollIntoView({ behavior: "smooth" })} className="font-bold text-brand-navy underline decoration-brand-sky underline-offset-2">
                ask a person
              </button>
              .
            </div>
          )}
        </section>
      ) : !faqs ? (
        !error && <p className="flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={16} className="animate-spin" /> Loading…</p>
      ) : (
        <>
          <nav aria-label="Help topics" className="flex flex-wrap gap-2">
            {byCategory.map(([cat]) => (
              <a key={cat} href={`#help-${slug(cat)}`} className="focus-ring rounded-full border border-brand-sand/60 bg-white px-3 py-1.5 text-xs font-bold text-brand-navy hover:border-brand-sky hover:bg-brand-sky/10">
                {cat}
              </a>
            ))}
          </nav>
          {byCategory.map(([cat, items]) => (
            <section key={cat} id={`help-${slug(cat)}`} className="scroll-mt-24 space-y-2.5">
              <h2 className="brand-title text-xl text-brand-navy">{cat}</h2>
              {items.map((f) => <FaqItem key={f.id} faq={f} />)}
            </section>
          ))}
        </>
      )}

      {mine.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="brand-title text-xl text-brand-navy">Your questions</h2>
          {mine.map((r) => (
            <MyRequest key={r.id} request={r} startOpen={r.id === openRequest} onChanged={() => loadMySupportRequests().then(setMine)} />
          ))}
        </section>
      )}

      <div ref={askRef} className="scroll-mt-24">
        <AskForm from={from} onSent={() => loadMySupportRequests().then(setMine)} />
      </div>
    </div>
  );
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

// If the search call fails, fall back to a simple word match in the browser.
function localSearch(faqs, q) {
  const words = q.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  return faqs
    .map((f) => {
      const hay = `${f.question} ${f.answer}`.toLowerCase();
      return { f, score: words.reduce((n, w) => n + (hay.includes(w) ? (f.question.toLowerCase().includes(w) ? 3 : 1) : 0), 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.f);
}

function FaqItem({ faq, startOpen = false, showCategory = false }) {
  const [open, setOpen] = useState(startOpen);
  useEffect(() => setOpen(startOpen), [faq.id, startOpen]);
  return (
    <div className={`rounded-2xl border bg-white transition ${open ? "border-brand-sky/60 shadow-sm" : "border-brand-sand/40 hover:border-brand-sky/50"}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="focus-ring flex w-full items-start justify-between gap-3 rounded-2xl px-4 py-3.5 text-left">
        <span>
          {showCategory && <span className="mb-0.5 block text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">{faq.category}</span>}
          <span className="font-extrabold text-brand-navy">{faq.question}</span>
        </span>
        <ChevronDown size={18} className={`mt-0.5 shrink-0 text-brand-taupe transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          <HelpText text={faq.answer} />
          {faq.link_path && (
            <Link to={faq.link_path} className="btn-secondary !py-1.5 text-xs">
              {faq.link_label || "Take me there"} <ArrowRight size={14} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function AskForm({ from, onSent }) {
  const [topic, setTopic] = useState(SUPPORT_TOPICS[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await submitSupportRequest({ topic, subject, message, pagePath: from });
      setSent(true);
      setSubject("");
      setMessage("");
      onSent?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-brand-sand/10 p-5">
      <div className="flex items-center gap-2">
        <MessageCircle size={18} className="text-brand-navy" />
        <h2 className="brand-title text-xl text-brand-navy">Still need help? Ask a person</h2>
      </div>
      <p className="mt-1 text-sm text-brand-taupe">Our support team will reply by email and here on this page, usually within a few days.</p>

      {sent ? (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">Thanks! We got your question.</p>
            <p className="mt-0.5">You'll get a reply by email, and it will show under "Your questions" on this page.</p>
            <button type="button" onClick={() => setSent(false)} className="mt-2 font-bold underline">Ask something else</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
            <label className="block text-xs font-bold text-brand-navy">
              Topic
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className={field} disabled={busy}>
                {SUPPORT_TOPICS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="block text-xs font-bold text-brand-navy">
              Subject
              <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} placeholder="A few words about your question" className={field} disabled={busy} />
            </label>
          </div>
          <label className="block text-xs font-bold text-brand-navy">
            Your question
            <textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={5000}
              placeholder="What were you trying to do, and what happened?" className={field} disabled={busy} />
          </label>
          {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
          <button type="submit" className="btn-primary" disabled={busy || !subject.trim() || !message.trim()}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send question
          </button>
        </form>
      )}
    </section>
  );
}

function MyRequest({ request, startOpen, onChanged }) {
  const [open, setOpen] = useState(startOpen);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef(null);
  const [label, tone] = STATUS[request.status] ?? STATUS.open;

  useEffect(() => {
    if (startOpen) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [startOpen]);

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await replyMySupportRequest(request.id, reply);
      setReply("");
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} className={`rounded-2xl border bg-white ${open ? "border-brand-sky/60 shadow-sm" : "border-brand-sand/40"}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="focus-ring flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left">
        <span className="min-w-0">
          <span className="block font-extrabold text-brand-navy">{request.subject}</span>
          <span className="text-xs text-brand-taupe">{request.topic} · {when(request.created_at)}</span>
        </span>
        <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${tone}`}>{label}</span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-brand-sand/30 px-4 py-4">
          {request.messages.map((m) => (
            <div key={m.id} className={`rounded-xl p-3 ${m.from_support ? "border border-brand-sky/40 bg-brand-sky/10" : "bg-stone-50"}`}>
              <p className="mb-1 text-xs font-bold text-brand-navy">
                {m.author} <span className="font-normal text-brand-taupe">· {when(m.created_at)}</span>
              </p>
              <HelpText text={m.body} />
            </div>
          ))}
          <form onSubmit={send} className="space-y-2">
            <textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={5000}
              placeholder={request.status === "closed" ? "Write to reopen this question…" : "Add more details or reply…"} className={field} disabled={busy} />
            {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
            <button type="submit" className="btn-secondary !py-1.5 text-xs" disabled={busy || !reply.trim()}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}