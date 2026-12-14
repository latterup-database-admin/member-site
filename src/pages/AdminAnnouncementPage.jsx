import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Check, ClipboardCopy, Code2, ImageUp, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";

import { usePermissions } from "../contexts/PermissionContext";
import AnnouncementCarousel from "../components/announcements/AnnouncementCarousel";
import {
  GRAPHIC_COLORS,
  GRAPHIC_THEMES,
  WEEKLY_PROMPT,
  deleteAnnouncementSlide,
  fixMojibake,
  importAnnouncementSlides,
  loadAdminAnnouncementSlides,
  parseSlidesFromAI,
  reorderAnnouncementSlides,
  saveAnnouncementSlide,
  setAnnouncementSlideActive,
  showUntilFromEndsAt,
  slideProblems,
  uploadAnnouncementImage,
} from "../data/announcements";

// Admin → Announcements. Each week: copy the prompt, paste it and the newsletter into the AI tool,
// paste the AI's answer here, check the preview, publish.

export default function AdminAnnouncementsPage() {
  const { hasPermission } = usePermissions();
  if (!hasPermission("admin.announcements.manage")) {
    return (
      <div className="rounded-2xl border border-brand-sand/40 bg-white p-6 shadow-sm">
        <h1 className="brand-title text-2xl text-brand-navy">Announcements</h1>
        <p className="mt-2 text-sm text-brand-taupe">You don't have permission to manage announcements.</p>
        <BackLink />
      </div>
    );
  }
  return <AnnouncementsAdmin />;
}

function AnnouncementsAdmin() {
  const [slides, setSlides] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // slide object, or {kind} for a new one

  async function refresh() {
    try {
      setSlides(await loadAdminAnnouncementSlides());
      setError("");
    } catch (err) {
      setError(err.message || "Slides could not be loaded.");
    }
  }
  useEffect(() => {
    refresh();
  }, []);

  const showing = (slides ?? []).filter((s) => s.showing_now);

  return (
    <div className="space-y-6">
      <header>
        <BackLink />
        <h1 className="brand-title mt-3 text-3xl text-brand-navy">Announcements</h1>
        <p className="mt-1 text-sm text-brand-taupe">The slides in the dashboard carousel. Each week, turn the newsletter into slides in three steps.</p>
      </header>

      <PromptStep />
      <PasteStep onPublished={refresh} />

      <section className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-brand-navy">Slides</h2>
            <p className="text-sm text-brand-taupe">{showing.length} showing on the dashboard now. Members see them in this order.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditing({ kind: "card" })} className="inline-flex items-center gap-1.5 rounded-xl border border-brand-sand/60 px-3 py-1.5 text-sm font-bold text-brand-navy hover:bg-brand-sand/10">
              <Plus size={15} /> Add a slide
            </button>
            <button type="button" onClick={() => setEditing({ kind: "html" })} className="inline-flex items-center gap-1.5 rounded-xl border border-brand-sand/60 px-3 py-1.5 text-sm font-bold text-brand-navy hover:bg-brand-sand/10">
              <Code2 size={15} /> Add custom HTML
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        {slides === null ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-brand-taupe"><Loader2 size={15} className="animate-spin" /> Loading…</p>
        ) : slides.length === 0 ? (
          <p className="mt-4 text-sm text-brand-taupe">No slides yet. Paste this week's AI answer above to add some.</p>
        ) : (
          <SlideList slides={slides} onChanged={refresh} onEdit={setEditing} />
        )}
        {showing.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">What members see now</p>
            <AnnouncementCarousel slides={showing} />
          </div>
        )}
      </section>

      {editing && <SlideEditor slide={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await refresh(); }} />}
    </div>
  );
}

// ---------- Step 1: the prompt ----------

function PromptStep() {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(WEEKLY_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setOpen(true); // fall back to selecting it by hand
    }
  }
  return (
    <Step n={1} title="Copy the weekly prompt" text="Paste it into your AI tool (ChatGPT, Claude…), then paste the whole newsletter right after it and send.">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className="btn-primary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
          {copied ? <Check size={15} /> : <ClipboardCopy size={15} />} {copied ? "Copied" : "Copy prompt"}
        </button>
        <button type="button" onClick={() => setOpen((v) => !v)} className="text-sm font-bold text-brand-navy underline">
          {open ? "Hide prompt" : "Show prompt"}
        </button>
      </div>
      {open && (
        <textarea readOnly value={WEEKLY_PROMPT} rows={14} onFocus={(e) => e.target.select()} className="mt-3 w-full rounded-xl border border-brand-sand/60 bg-stone-50 p-3 font-mono text-xs text-brand-navy" />
      )}
    </Step>
  );
}

// ---------- Steps 2–3: paste, preview, publish ----------

function PasteStep({ onPublished }) {
  const [raw, setRaw] = useState("");
  const [drafts, setDrafts] = useState(null);
  const [error, setError] = useState("");
  const [switchOff, setSwitchOff] = useState(true);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState("");

  function read() {
    setError("");
    setDone("");
    try {
      setDrafts(parseSlidesFromAI(raw));
    } catch (err) {
      setDrafts(null);
      setError(err.message);
    }
  }
  const problems = (drafts ?? []).map(slideProblems);
  const ok = drafts && problems.every((p) => p.length === 0);

  async function publish() {
    setSaving(true);
    setError("");
    try {
      const n = await importAnnouncementSlides(drafts.map(({ _key, ...s }) => s), switchOff); // eslint-disable-line no-unused-vars
      setDone(`${n} ${n === 1 ? "slide is" : "slides are"} now on the dashboard.`);
      setDrafts(null);
      setRaw("");
      await onPublished();
    } catch (err) {
      setError(err.message || "The slides could not be published.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Step n={2} title="Paste the AI's answer" text="Copy the code block the AI sends back and paste it here.">
        <textarea
          value={raw}
          onChange={(e) => { setRaw(e.target.value); setDrafts(null); setDone(""); }}
          rows={6}
          placeholder={'```json\n{ "slides": [ … ] }\n```'}
          className="w-full rounded-xl border border-brand-sand/60 p-3 font-mono text-xs text-brand-navy"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" onClick={read} disabled={!raw.trim()} className="btn-primary !px-4 !py-2 text-sm">Read slides</button>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {done && <p role="status" className="flex items-center gap-1 text-sm font-semibold text-emerald-700"><Check size={15} /> {done}</p>}
        </div>
      </Step>

      {drafts && (
        <Step n={3} title="Check the preview and publish" text="This is exactly how the slides will look. Fix anything marked in red in the AI's answer (or ask the AI to redo it), then read it again.">
          <AnnouncementCarousel slides={drafts} />
          <ul className="mt-3 space-y-1 text-sm">
            {drafts.map((d, i) => (
              <li key={d._key} className={problems[i].length ? "text-red-700" : "text-brand-navy"}>
                <strong>Slide {i + 1}:</strong> {d.headline || "(no headline)"}
                {d.show_until && <span className="text-brand-taupe"> · shows until {d.show_until}</span>}
                {problems[i].length > 0 && <span> · {problems[i].join("; ")}</span>}
              </li>
            ))}
          </ul>
          <label className="mt-3 flex items-start gap-2 text-sm text-brand-navy">
            <input type="checkbox" checked={switchOff} onChange={(e) => setSwitchOff(e.target.checked)} className="mt-0.5" />
            <span>
              Switch off last week's slides
              <span className="block text-xs text-brand-taupe">Custom HTML slides (like a fundraiser) stay on. Switched-off slides stay in the list below.</span>
            </span>
          </label>
          <button type="button" onClick={publish} disabled={!ok || saving} className="btn-primary mt-3 !px-5 !py-2 text-sm">
            {saving ? "Publishing…" : `Publish ${drafts.length} ${drafts.length === 1 ? "slide" : "slides"}`}
          </button>
        </Step>
      )}
    </>
  );
}

// ---------- Slide list ----------

function SlideList({ slides, onChanged, onEdit }) {
  const [busy, setBusy] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [error, setError] = useState("");

  async function run(key, fn) {
    setBusy(key);
    setError("");
    try {
      await fn();
      await onChanged();
    } catch (err) {
      setError(err.message || "That didn't work.");
    } finally {
      setBusy("");
    }
  }
  const move = (i, dir) => {
    const ids = slides.map((s) => s.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    run(`move-${i}`, () => reorderAnnouncementSlides(ids));
  };

  return (
    <>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <ul className="mt-4 divide-y divide-brand-sand/30 rounded-xl border border-brand-sand/40">
        {slides.map((s, i) => (
          <li key={s.id} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${s.showing_now ? "" : "bg-stone-50"}`}>
            <div className="flex flex-col">
              <button type="button" aria-label="Move up" disabled={i === 0 || !!busy} onClick={() => move(i, -1)} className="text-brand-taupe hover:text-brand-navy disabled:opacity-30"><ArrowUp size={15} /></button>
              <button type="button" aria-label="Move down" disabled={i === slides.length - 1 || !!busy} onClick={() => move(i, 1)} className="text-brand-taupe hover:text-brand-navy disabled:opacity-30"><ArrowDown size={15} /></button>
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <span className={`font-bold ${s.showing_now ? "text-brand-navy" : "text-brand-taupe"}`}>{s.kind === "html" ? s.title : s.headline}</span>
                {s.kind === "html" && <span className="rounded bg-brand-sky/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-brand-navy">HTML</span>}
                <SlideStatus slide={s} />
              </p>
              <p className="truncate text-xs text-brand-taupe">
                {[s.kind === "card" && s.label, s.ends_at && `until ${showUntilFromEndsAt(s.ends_at)}`, s.updated_by && `by ${s.updated_by}`].filter(Boolean).join(" · ")}
              </p>
            </div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-brand-navy">
              <input type="checkbox" checked={s.is_active} disabled={!!busy} onChange={(e) => run(`on-${s.id}`, () => setAnnouncementSlideActive(s.id, e.target.checked))} />
              On
            </label>
            <button type="button" onClick={() => onEdit(s)} className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy underline"><Pencil size={13} /> Edit</button>
            {confirmDelete === s.id ? (
              <span className="flex items-center gap-2 text-xs">
                <button type="button" onClick={() => run(`del-${s.id}`, () => deleteAnnouncementSlide(s.id))} className="font-bold text-[#9f3d39] underline">Delete for good</button>
                <button type="button" onClick={() => setConfirmDelete(null)} className="text-brand-taupe underline">Cancel</button>
              </span>
            ) : (
              <button type="button" aria-label="Delete slide" onClick={() => setConfirmDelete(s.id)} className="text-brand-taupe hover:text-[#9f3d39]"><Trash2 size={15} /></button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function SlideStatus({ slide: s }) {
  const now = Date.now();
  const [text, cls] = !s.is_active
    ? ["Off", "bg-stone-100 text-brand-taupe"]
    : s.ends_at && new Date(s.ends_at).getTime() <= now
      ? ["Ended", "bg-stone-100 text-brand-taupe"]
      : s.starts_at && new Date(s.starts_at).getTime() > now
        ? ["Scheduled", "bg-brand-gold/20 text-brand-navy"]
        : ["Showing", "bg-emerald-50 text-emerald-800"];
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${cls}`}>{text}</span>;
}

// ---------- Add / edit one slide ----------

function SlideEditor({ slide, onClose, onSaved }) {
  const isHtml = slide.kind === "html";
  const [form, setForm] = useState(() => ({
    kind: slide.kind,
    title: slide.title ?? "",
    label: slide.label ?? "",
    headline: slide.headline ?? "",
    summary: slide.summary ?? "",
    b1label: slide.buttons?.[0]?.label ?? "",
    b1url: slide.buttons?.[0]?.url ?? "",
    b2label: slide.buttons?.[1]?.label ?? "",
    b2url: slide.buttons?.[1]?.url ?? "",
    image_url: slide.image_url ?? "",
    image_alt: slide.image_alt ?? "",
    graphic_title: slide.graphic_title ?? "",
    graphic_theme: slide.graphic_theme ?? "announcement",
    graphic_colors: slide.graphic_colors ?? "navy",
    html: slide.html ?? "",
    show_until: showUntilFromEndsAt(slide.ends_at),
  }));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const payload = {
    kind: form.kind,
    title: isHtml ? form.title : form.headline,
    label: form.label,
    headline: form.headline,
    summary: form.summary,
    buttons: [
      { label: form.b1label, url: form.b1url },
      { label: form.b2label, url: form.b2url },
    ].filter((b) => b.label.trim() || b.url.trim()),
    image_url: form.image_url,
    image_alt: form.image_alt,
    graphic_title: form.graphic_title,
    graphic_theme: form.graphic_theme,
    graphic_colors: form.graphic_colors,
    html: isHtml ? fixMojibake(form.html) : null,
    show_until: form.show_until,
    starts_at: slide.starts_at ?? null,
    is_active: slide.is_active ?? true,
  };
  const problems = slideProblems(payload).concat(isHtml && !form.title.trim() ? ["needs a name"] : []);

  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const url = await uploadAnnouncementImage(file);
      setForm((f) => ({ ...f, image_url: url, image_alt: f.image_alt || f.graphic_title || f.headline }));
    } catch (err) {
      setError(err.message || "The picture could not be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      await saveAnnouncementSlide(slide.id ?? null, payload);
      await onSaved();
    } catch (err) {
      setError(err.message || "The slide could not be saved.");
      setSaving(false);
    }
  }

  const field = "mt-1 w-full rounded-lg border border-brand-sand/60 px-3 py-2 text-sm font-normal text-brand-navy";
  const lbl = "block text-xs font-bold text-brand-navy";

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" onClick={() => !saving && onClose()} className="absolute inset-0 bg-brand-navy/40" />
      <aside className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-brand-sand/30 px-6 py-4">
          <h2 className="brand-title text-2xl text-brand-navy">{slide.id ? "Edit slide" : isHtml ? "Add custom HTML" : "Add a slide"}</h2>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close"><X size={20} /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {isHtml ? (
            <>
              <label className={lbl}>Name (for this list only)<input className={field} value={form.title} onChange={set("title")} placeholder="Dollar-a-Month Club" /></label>
              <label className={lbl}>HTML<textarea className={`${field} font-mono text-xs`} rows={10} value={form.html} onChange={set("html")} placeholder="<!doctype html>…" /></label>
              <p className="text-xs text-brand-taupe">Shown in a sealed frame: it can't see the portal or anyone's information. Links open in a new tab.</p>
            </>
          ) : (
            <>
              <label className={lbl}>Label <span className="font-normal text-brand-taupe">(small text above the headline)</span><input className={field} value={form.label} onChange={set("label")} placeholder="Christmas Break" /></label>
              <label className={lbl}>Headline<input className={field} value={form.headline} onChange={set("headline")} maxLength={120} /></label>
              <label className={lbl}>Summary<textarea className={field} rows={3} value={form.summary} onChange={set("summary")} maxLength={600} /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={lbl}>Button 1 label<input className={field} value={form.b1label} onChange={set("b1label")} /></label>
                <label className={lbl}>Button 1 link<input className={field} value={form.b1url} onChange={set("b1url")} placeholder="https://…" /></label>
                <label className={lbl}>Button 2 label<input className={field} value={form.b2label} onChange={set("b2label")} /></label>
                <label className={lbl}>Button 2 link<input className={field} value={form.b2url} onChange={set("b2url")} placeholder="https://…" /></label>
              </div>

              <fieldset className="rounded-xl border border-brand-sand/50 p-4">
                <legend className="px-1 text-xs font-extrabold uppercase tracking-wider text-brand-taupe">Picture</legend>
                {form.image_url ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <img src={form.image_url} alt="" referrerPolicy="no-referrer" className="h-16 w-28 rounded-lg border border-brand-sand/50 object-cover" />
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold text-brand-navy underline">
                        <ImageUp size={15} /> {uploading ? "Uploading…" : "Replace"}
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={upload} disabled={uploading} />
                      </label>
                      <button type="button" onClick={() => setForm((f) => ({ ...f, image_url: "", image_alt: "" }))} className="text-sm font-bold text-brand-taupe underline">
                        Use the illustration instead
                      </button>
                    </div>
                    <label className={lbl}>Picture description <span className="font-normal text-brand-taupe">(for screen readers)</span><input className={field} value={form.image_alt} onChange={set("image_alt")} /></label>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className={lbl}>Graphic title<input className={field} value={form.graphic_title} onChange={set("graphic_title")} placeholder="Touch a Temple" /></label>
                      <label className={lbl}>Illustration
                        <select className={field} value={form.graphic_theme} onChange={set("graphic_theme")}>
                          {GRAPHIC_THEMES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                        </select>
                      </label>
                      <label className={lbl}>Colors
                        <select className={field} value={form.graphic_colors} onChange={set("graphic_colors")}>
                          {GRAPHIC_COLORS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                        </select>
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-brand-sand/60 px-3 py-1.5 font-bold text-brand-navy hover:bg-brand-sand/10">
                        {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImageUp size={15} />} {uploading ? "Uploading…" : "Upload a picture instead"}
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={upload} disabled={uploading} />
                      </label>
                      <span className="text-xs text-brand-taupe">JPG, PNG, WebP or GIF, up to 5 MB. Wide pictures fit best.</span>
                    </div>
                  </div>
                )}
              </fieldset>
            </>
          )}
          <label className={`${lbl} max-w-xs`}>Show until <span className="font-normal text-brand-taupe">(optional, last day)</span><input type="date" className={field} value={form.show_until} onChange={set("show_until")} /></label>

          <div>
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">Preview</p>
            <AnnouncementCarousel slides={[{ ...payload, _key: "preview" }]} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-brand-sand/30 bg-stone-50 px-6 py-4">
          <button type="button" onClick={save} disabled={saving || uploading || problems.length > 0} className="btn-primary !px-5 !py-2 text-sm">{saving ? "Saving…" : "Save slide"}</button>
          <button type="button" onClick={onClose} disabled={saving} className="text-sm font-bold text-brand-navy underline">Cancel</button>
          {problems.length > 0 && <p className="text-sm text-red-700">{problems.join("; ")}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      </aside>
    </div>
  );
}

// ---------- pieces ----------

function Step({ n, title, text, children }) {
  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-navy text-sm font-extrabold text-white">{n}</span>
        <div>
          <h2 className="text-lg font-extrabold text-brand-navy">{title}</h2>
          <p className="text-sm text-brand-taupe">{text}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function BackLink() {
  return (
    <Link to="/admin" className="focus-ring inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-taupe hover:text-brand-navy">
      <ArrowLeft size={14} /> Admin
    </Link>
  );
}