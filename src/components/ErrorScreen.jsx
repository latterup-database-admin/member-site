import { Link } from "react-router-dom";
import { ArrowLeft, Home, RefreshCw } from "lucide-react";
import Logo from "./Logo";

// Who people should contact when they're stuck. Leave blank to just say "a Latter UP admin".
const SUPPORT_EMAIL = "erikacardon@latterup.org"; // temporary, for testing; change to the real support address

// Latter UP accounts are Google Workspace, so email links open a Gmail message (in a new tab) instead of
// whatever mail app the computer uses (e.g. Outlook).
export function gmailCompose(to, subject = "", body = "") {
  const q = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  return `https://mail.google.com/mail/?${q.toString()}`;
}

// Shared look for "page not found" and "something went wrong".
//   full: true → whole page with the Latter UP name (outside the side menu)
export default function ErrorScreen({ code, title, message, full = false, actions = null, children = null }) {
  const body = (
    <div className="mx-auto max-w-lg py-12 text-center">
      {code && <p className="brand-title text-6xl text-brand-sky/70">{code}</p>}
      <h1 className="brand-title mt-3 text-3xl text-brand-navy">{title}</h1>
      {message && <p className="mt-3 text-sm text-brand-taupe">{message}</p>}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {actions ?? (
          <>
            <button type="button" onClick={() => window.history.back()} className="btn-secondary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
              <ArrowLeft size={15} /> Go back
            </button>
            <Link to="/dashboard" className="btn-primary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
              <Home size={15} /> Dashboard
            </Link>
          </>
        )}
      </div>
      {children}
      <p className="mt-8 text-xs text-brand-taupe">
        Still stuck?{" "}
        {SUPPORT_EMAIL ? (
          <>
            Email{" "}
            <a href={gmailCompose(SUPPORT_EMAIL, "Latter UP portal problem")} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline">
              {SUPPORT_EMAIL}
            </a>{" "}
            and tell us what you were doing.{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="whitespace-nowrap underline">(use another email app)</a>
          </>
        ) : (
          "Let a Latter UP admin know what you were doing when it happened."
        )}
      </p>
    </div>
  );
  if (!full) return body;
  return (
    <div className="min-h-screen bg-[#f8f8f6] px-4 py-10">
      <div className="mx-auto max-w-lg">
        <Logo className="h-16 sm:h-20" />
      </div>
      {body}
    </div>
  );
}

export function ReloadButton() {
  return (
    <button type="button" onClick={() => window.location.reload()} className="btn-primary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
      <RefreshCw size={15} /> Reload the page
    </button>
  );
}