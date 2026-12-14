import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ClipboardCopy, ExternalLink } from "lucide-react";
import { usePermissions } from "../contexts/PermissionContext";

// Admin → Public Catalog: preview what latterup.org visitors see, and copy the code to put it on the public website.
// Nothing to manage here: the public catalog always shows the same year and classes as the member catalog.

export default function AdminPublicCatalogPage() {
  const { hasPermission } = usePermissions();
  const pageUrl = `${window.location.origin}/public/catalog`;

  if (!hasPermission("admin.classes.view")) {
    return (
      <div className="rounded-2xl border border-brand-sand/40 bg-white p-6 shadow-sm">
        <h1 className="brand-title text-2xl text-brand-navy">Public Catalog</h1>
        <p className="mt-2 text-sm text-brand-taupe">You don't have permission to view this page.</p>
      </div>
    );
  }

  const embedCode = `<iframe
  src="${pageUrl}"
  title="Latter UP class catalog"
  style="display:block; width:100%; height:85vh; min-height:700px; border:0; border-radius:16px;"
  loading="lazy">
</iframe>`;

  return (
    <div className="space-y-6">
      <header>
        <Link to="/admin/classes/proposals" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
          <ArrowLeft size={14} /> Class Proposals
        </Link>
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">Public Catalog</h1>
        <p className="mt-1 max-w-3xl text-sm text-brand-taupe">
          The class catalog for latterup.org. It updates on its own: it shows the same year and classes as the member catalog, without seats,
          waitlists, member buttons or Classroom links. Anyone can open it without signing in.
        </p>
      </header>

      <section className="grid gap-4 lg:grid-cols-2">
        <CopyCard
          title="Link to the page"
          text="Use this for a button or link on the website, or in Google Sites: Insert → Embed → By URL."
          value={pageUrl}
          extra={
            <a href={pageUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-navy underline">
              Open it <ExternalLink size={13} />
            </a>
          }
        />
        <CopyCard
          title="Embed code"
          text="For the new custom website: paste this HTML where the catalog should appear."
          value={embedCode}
          code
        />
      </section>

      <section className="rounded-2xl border border-brand-sand/45 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-extrabold text-brand-navy">Preview</h2>
        <p className="mb-3 text-sm text-brand-taupe">This is exactly what the embed shows on the public website.</p>
        <iframe src={pageUrl} title="Public catalog preview" className="block h-[80vh] min-h-[640px] w-full rounded-2xl border border-brand-sand/40" />
      </section>
    </div>
  );
}

function CopyCard({ title, text, value, code = false, extra }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* the text box below can be selected by hand */
    }
  }
  return (
    <div className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-extrabold text-brand-navy">{title}</h2>
      <p className="text-sm text-brand-taupe">{text}</p>
      {code ? (
        <textarea readOnly value={value} rows={6} onFocus={(e) => e.target.select()} className="mt-3 w-full rounded-xl border border-brand-sand/60 bg-stone-50 p-3 font-mono text-xs text-brand-navy" />
      ) : (
        <input readOnly value={value} onFocus={(e) => e.target.select()} className="mt-3 w-full rounded-xl border border-brand-sand/60 bg-stone-50 px-3 py-2 font-mono text-xs text-brand-navy" />
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" onClick={copy} className="btn-primary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
          {copied ? <Check size={15} /> : <ClipboardCopy size={15} />} {copied ? "Copied" : "Copy"}
        </button>
        {extra}
      </div>
    </div>
  );
}