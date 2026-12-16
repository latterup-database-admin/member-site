import { useState } from "react";
import { Check, Copy, Loader2, Mail } from "lucide-react";
import { emailPayLink, payLinkEmail } from "../../data/payLinks";

// The link, plus: the site emails it to the friend's parent, or copy it / a ready message to send yourself.
export default function PayLinkShare({ link }) {
  const [copied, setCopied] = useState("");
  const [email, setEmail] = useState(link.parent_email ?? "");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const { url, subject, body, gmail } = payLinkEmail({ ...link, parent_email: email });
  const first = link.parent_name ? link.parent_name.split(" ")[0] : "their parent";

  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt("Copy this:", text);
    }
  }

  async function send() {
    setSending(true);
    setError("");
    try {
      setSent(await emailPayLink(link.payment_id, email.trim() || null));
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[14rem] flex-1 text-xs font-bold text-brand-navy">
          {link.parent_name ? `${link.parent_name}'s email` : "Their parent's email"}
          <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setSent(""); }}
            className="mt-1 w-full rounded-xl border border-brand-sand/60 bg-white px-3 py-2 text-sm font-normal text-brand-navy" />
        </label>
        <button type="button" onClick={send} disabled={sending || !email.trim()} className="btn-primary inline-flex items-center gap-1.5 !px-3 !py-2 text-sm disabled:opacity-50">
          {sending ? <Loader2 size={15} className="animate-spin" /> : sent ? <Check size={15} /> : <Mail size={15} />} {sent ? "Sent" : `Email ${first}`}
        </button>
      </div>
      {sent && <p className="text-xs text-emerald-700">Emailed to {sent}. It should arrive within a minute or two.</p>}
      {error && <p role="alert" className="text-xs font-semibold text-red-700">{error}</p>}

      <div className="flex items-center gap-2 rounded-xl border border-brand-sand/60 bg-stone-50 px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-brand-navy">{url}</span>
        <button type="button" onClick={() => copy(url, "link")} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-navy underline">
          {copied === "link" ? <Check size={13} /> : <Copy size={13} />} {copied === "link" ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="text-xs text-brand-taupe">
        Or send it yourself:{" "}
        <button type="button" onClick={() => copy(`${subject}\n\n${body}`, "message")} className="font-semibold text-brand-navy underline">
          {copied === "message" ? "message copied" : "copy a message to text"}
        </button>{" "}
        ·{" "}
        <a href={gmail} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline">write my own email in Gmail</a>
      </p>
    </div>
  );
}