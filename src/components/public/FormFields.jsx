export const ORIENTATION_URL = "https://www.youtube.com/watch?v=tFb0fUmAtxM";
export const INFOGRAPHIC_URL =
  "https://www.canva.com/design/DAFi7JATeXY/ZO957UWFqeA89NH7tAyvjg/view";
export const CONTRIBUTIONS_URL =
  "https://sites.google.com/latterup.org/copy-of-members-only-portal/contributions";

const inputClass =
  "mt-2 w-full rounded-lg border border-brand-sand/60 bg-white px-3 py-2 text-brand-navy";

export function PublicShell({ eyebrow, title, intro, children }) {
  return (
    <div className="min-h-screen bg-[#f8f8f6] px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <p className="brand-title text-2xl text-brand-navy">
          LATTER <span className="text-brand-sky">UP</span>
        </p>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-brand-junior">{eyebrow}</p>
          <h1 className="brand-title mt-2 text-3xl text-brand-navy">{title}</h1>
          {intro && <div className="mt-3 space-y-2 text-sm text-brand-taupe">{intro}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Section({ title, description, children }) {
  return (
    <section className="space-y-4 rounded-2xl border border-brand-sand/45 bg-white p-6 shadow-sm">
      {title && <h2 className="text-lg font-extrabold text-brand-navy">{title}</h2>}
      {description && <p className="text-sm text-brand-taupe">{description}</p>}
      {children}
    </section>
  );
}

export function Field({ id, label, required, help, children }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-brand-navy">
        {label}
        {required && <span className="ml-1 text-brand-junior" aria-hidden="true">*</span>}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {help && <div className="mt-1 text-xs text-brand-taupe">{help}</div>}
      {children}
    </div>
  );
}

export function TextInput({ id, value, onChange, type = "text", ...rest }) {
  return (
    <input id={id} type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)}
      className={inputClass} {...rest} />
  );
}

export function TextArea({ id, value, onChange, rows = 5 }) {
  return (
    <textarea id={id} rows={rows} value={value ?? ""} maxLength={5000}
      onChange={(e) => onChange(e.target.value)} className={inputClass} />
  );
}

export function HelpList({ items }) {
  return (
    <ol className="mt-1 list-decimal space-y-0.5 pl-5">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ol>
  );
}

