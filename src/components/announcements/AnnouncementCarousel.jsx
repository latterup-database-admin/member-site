import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { loadAnnouncementSlides } from "../../data/announcements";

// Dashboard announcements carousel. The controls are built in; each week only the slides change.
// Pass `slides` to preview (admin page); otherwise it loads what's showing now.
// "card" slides are drawn here from plain text (no HTML is ever inserted).
// "html" slides run in a sealed frame: their scripts can't see the portal, members' data or sign-ins.

const ROTATE_MS = 8500;

export default function AnnouncementCarousel({ slides: given, title = "Announcements & News" }) {
  const [loaded, setLoaded] = useState(null);
  const slides = given ?? loaded ?? [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const [holding, setHolding] = useState(false); // hover or keyboard focus inside
  const touchX = useRef(null);

  useEffect(() => {
    if (given) return undefined;
    let active = true;
    loadAnnouncementSlides()
      .then((rows) => active && setLoaded(rows))
      .catch(() => active && setLoaded([]));
    return () => {
      active = false;
    };
  }, [given]);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  const go = useCallback((n) => setIndex((i) => (slides.length ? (n === "next" ? i + 1 : n === "prev" ? i - 1 + slides.length : n) % slides.length : 0)), [slides.length]);

  useEffect(() => {
    if (paused || holding || slides.length < 2) return undefined;
    const t = setInterval(() => {
      if (!document.hidden) go("next");
    }, ROTATE_MS);
    return () => clearInterval(t);
  }, [paused, holding, slides.length, go]);

  if (!given && loaded === null) return null;
  if (slides.length === 0) return null;

  const current = slides[Math.min(index, slides.length - 1)];
  const topic = (s) => s.graphic_title || s.label || s.headline || s.title || "Slide";

  return (
    <section
      aria-roledescription="carousel"
      aria-label={title}
      className="rounded-2xl border border-brand-sand/45 bg-white p-4 shadow-sm sm:p-5"
      onMouseEnter={() => setHolding(true)}
      onMouseLeave={() => setHolding(false)}
      onFocus={() => setHolding(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHolding(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go("next");
        if (e.key === "ArrowLeft") go("prev");
      }}
    >
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-brand-sand/30 pb-2">
        <h2 className="brand-title text-xl text-brand-navy">{title}</h2>
        {slides.length > 1 && (
          <span className="text-xs font-semibold text-brand-taupe">
            {Math.min(index, slides.length - 1) + 1} of {slides.length}
          </span>
        )}
      </div>

      <div
        aria-live={paused || holding ? "polite" : "off"}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? "next" : "prev");
          touchX.current = null;
        }}
      >
        {current.kind === "html" ? <HtmlSlide key={current.id ?? current._key} html={current.html} /> : <CardSlide key={current.id ?? current._key} slide={current} />}
      </div>

      {slides.length > 1 && (
        <>
          <div className="mt-3 flex items-center justify-center gap-2">
            <ControlButton label="Previous announcement" onClick={() => go("prev")}><ChevronLeft size={18} /></ControlButton>
            <div className="flex flex-wrap justify-center">
              {slides.map((s, i) => (
                <button
                  key={s.id ?? s._key ?? i}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={topic(s)}
                  aria-current={i === index}
                  className="focus-ring grid h-8 w-8 place-items-center rounded-full"
                >
                  <span className={`block h-2 rounded-full transition-all ${i === index ? "w-6 bg-brand-navy" : "w-2 bg-brand-sand"}`} />
                </button>
              ))}
            </div>
            <ControlButton label="Next announcement" onClick={() => go("next")}><ChevronRight size={18} /></ControlButton>
            <ControlButton label={paused ? "Resume automatic rotation" : "Pause automatic rotation"} onClick={() => setPaused((p) => !p)}>
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </ControlButton>
          </div>
        </>
      )}
    </section>
  );
}

function ControlButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="focus-ring grid h-9 w-9 place-items-center rounded-lg border border-brand-sand/60 bg-white text-brand-navy hover:bg-brand-sky/10"
    >
      {children}
    </button>
  );
}

function CardSlide({ slide }) {
  const [broken, setBroken] = useState(false);
  const showImage = slide.image_url && !broken;
  return (
    <article className="grid overflow-hidden rounded-2xl border border-brand-gold/30 bg-white md:grid-cols-[2fr_3fr]">
      <div className="flex min-h-[180px] items-center justify-center bg-brand-navy md:min-h-[240px]">
        {showImage ? (
          <img
            src={slide.image_url}
            alt={slide.image_alt || ""}
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="h-full max-h-[300px] w-full object-cover"
          />
        ) : (
          <SlideGraphic title={slide.graphic_title || slide.label || slide.headline} theme={slide.graphic_theme} colors={slide.graphic_colors} />
        )}
      </div>
      <div className="flex flex-col justify-center gap-2 p-5 sm:p-6">
        {slide.label && <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#80601e]">{slide.label}</p>}
        <h3 className="text-2xl font-extrabold leading-tight text-brand-navy">{slide.headline}</h3>
        {slide.summary && <p className="whitespace-pre-line text-[15px] leading-relaxed text-brand-taupe">{slide.summary}</p>}
        {slide.buttons?.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-2">
            {slide.buttons.map((b) => (
              <a
                key={`${b.label}-${b.url}`}
                href={b.url}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex min-h-[42px] items-center rounded-lg bg-brand-navy px-4 text-sm font-bold text-white hover:bg-brand-navy/90"
              >
                {b.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

// Drawn picture used when a slide has no photo: a themed illustration in one of five color schemes.
const SCHEMES = {
  navy: { from: "#001f55", to: "#123f80", icon: "#e1a730", ring: "rgba(255,255,255,.10)", text: "#ffffff", sub: "#9dc4cb", mark: "#ffffff" },
  gold: { from: "#e1a730", to: "#f2c867", icon: "#001f55", ring: "rgba(255,255,255,.35)", text: "#001f55", sub: "#5a4210", mark: "#001f55" },
  sky: { from: "#8fbcc4", to: "#c7e0e4", icon: "#001f55", ring: "rgba(255,255,255,.45)", text: "#001f55", sub: "#1f4a52", mark: "#001f55" },
  sand: { from: "#ead9bd", to: "#f6eddf", icon: "#80601e", ring: "rgba(255,255,255,.6)", text: "#001f55", sub: "#80601e", mark: "#80601e" },
  holiday: { from: "#7d1d23", to: "#a8323a", icon: "#f2c867", ring: "rgba(255,255,255,.12)", text: "#ffffff", sub: "#cfe6c8", mark: "#2f6b3a" },
};

// Line icons on a 64×64 grid.
const ICONS = {
  announcement: ["M10 26v12h8l18 10V16L18 26z", "M44 24c3 3 3 13 0 16", "M50 19c6 6 6 20 0 26", "M19 38l3 12h6l-3-12"],
  celebration: ["M12 54l10-30 20 20z", "M22 24c2-4 6-6 10-4", "M36 10l2 6", "M48 16l-5 4", "M54 30l-7 1", "M44 34c4-2 8 0 10 4", "M28 8v4"],
  christmas: ["M32 10l14 17h-8l12 15H14l12-15h-8z", "M28 42v10h8V42", "M32 4v4", "M30 6h4"],
  temple: ["M32 4v10", "M27 14h10l2 10H25z", "M18 24h28v28H18z", "M12 52h40", "M28 52v-9a4 4 0 0 1 8 0v9", "M24 30v6", "M40 30v6"],
  podcast: ["M26 10a6 6 0 0 1 12 0v18a6 6 0 0 1-12 0z", "M18 26a14 14 0 0 0 28 0", "M32 40v10", "M24 52h16"],
  books: ["M10 14h16a6 6 0 0 1 6 6v32a5 5 0 0 0-5-5H10z", "M54 14H38a6 6 0 0 0-6 6v32a5 5 0 0 1 5-5h17z"],
  classes: ["M32 22c-10-7-21 0-19 13 2 12 11 21 19 16 8 5 17-4 19-16 2-13-9-20-19-13z", "M32 22c0-6 3-10 8-13", "M34 15c4-1 8 0 10 3"],
  calendar: ["M12 16h40v36H12z", "M12 26h40", "M22 10v10", "M42 10v10", "M21 34h4", "M30 34h4", "M39 34h4", "M21 43h4", "M30 43h4"],
  field_trip: ["M12 14h40v32H12z", "M12 28h40", "M24 14v14", "M40 14v14", "M18 46v6", "M46 46v6", "M17 38h4", "M43 38h4"],
  music: ["M24 44V14l24-6v30", "M24 22l24-6", "M19 49a5 5 0 1 0 0-.1", "M43 43a5 5 0 1 0 0-.1"],
  science: ["M26 8h12", "M28 8v16L14 50a4 4 0 0 0 4 6h28a4 4 0 0 0 4-6L36 24V8", "M20 42h24", "M28 48h.1", "M36 46h.1"],
  sports: ["M32 12a20 20 0 1 0 .1 0", "M12 32h40", "M32 12c-9 9-9 31 0 40", "M32 12c9 9 9 31 0 40"],
  art: ["M32 10C18 10 10 20 10 31s9 21 20 21c4 0 5-4 3-7s0-7 4-7h6c6 0 11-4 11-11 0-10-10-17-22-17z", "M22 28h.1", "M28 20h.1", "M38 20h.1", "M44 28h.1"],
  service: ["M32 52S12 40 12 25a10 10 0 0 1 20-5 10 10 0 0 1 20 5c0 15-20 27-20 27z"],
  money: ["M32 12a20 20 0 1 0 .1 0", "M39 25c-2-3-4-4-7-4-4 0-7 2-7 5s3 5 7 6 8 2 8 6-3 6-8 6c-3 0-6-1-8-4", "M32 16v32"],
  community: ["M22 16a6 6 0 1 0 .1 0", "M42 16a6 6 0 1 0 .1 0", "M10 50c0-8 5-14 12-14s12 6 12 14", "M30 50c0-8 5-14 12-14s12 6 12 14"],
  nature: ["M14 50C14 26 30 12 52 12c0 22-14 38-38 38z", "M14 50L38 26"],
  graduation: ["M4 26L32 14l28 12-28 12z", "M16 32v12c0 4 8 8 16 8s16-4 16-8V32", "M58 26v14"],
};

export function SlideGraphic({ title, theme, colors }) {
  const c = SCHEMES[colors] ?? SCHEMES.navy;
  const icon = ICONS[theme] ?? ICONS.announcement;
  const id = `g${String(title ?? "").length}${theme ?? ""}${colors ?? ""}`.replace(/\W/g, "");
  const lines = (paths, extra) => paths.map((d) => <path key={d} d={d} {...extra} />);
  return (
    <svg viewBox="0 0 400 230" className="h-full w-full" role="img" aria-label={title || "Latter UP"} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.from} />
          <stop offset="1" stopColor={c.to} />
        </linearGradient>
      </defs>
      <rect width="400" height="230" fill={`url(#${id})`} />
      {/* big faint icon in the corner */}
      <g transform="translate(262 92) scale(2.6)" fill="none" stroke={c.mark} strokeOpacity=".09" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {lines(icon)}
      </g>
      <g fill={c.icon} opacity=".55">
        <circle cx="36" cy="34" r="3" />
        <circle cx="62" cy="58" r="1.8" />
        <circle cx="352" cy="30" r="2.4" />
        <circle cx="30" cy="190" r="2" />
      </g>
      {/* icon in a ring */}
      <circle cx="200" cy="72" r="42" fill={c.ring} />
      <g transform="translate(172 44) scale(.875)" fill="none" stroke={c.icon} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        {lines(icon)}
      </g>
      <text x="200" y="152" textAnchor="middle" fill={c.text} fontSize={fitSize(title)} fontWeight="800" fontFamily="inherit">
        {title || "Latter UP"}
      </text>
      <text x="200" y="182" textAnchor="middle" fill={c.sub} fontSize="12" letterSpacing="3.5" fontWeight="700" fontFamily="inherit">
        LATTER UP
      </text>
    </svg>
  );
}

function fitSize(title = "") {
  const n = String(title ?? "").length;
  return n <= 14 ? 30 : n <= 20 ? 25 : n <= 28 ? 20 : 16;
}

// Custom HTML in a sealed frame. Its height follows the content; links open in a new tab.
function HtmlSlide({ html }) {
  const frame = useRef(null);
  const [height, setHeight] = useState(320);
  const token = useMemo(() => Math.random().toString(36).slice(2), []);
  const doc = useMemo(() => {
    const extra = `<base target="_blank"><style>html,body{margin:0;overflow:hidden}</style>
<script>(function(){function s(){parent.postMessage({luSlide:"${token}",h:Math.ceil(document.documentElement.scrollHeight)},"*")}
addEventListener("load",s);addEventListener("resize",s);if(window.ResizeObserver)new ResizeObserver(s).observe(document.documentElement);setTimeout(s,300)})();</script>`;
    return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + extra) : extra + html;
  }, [html, token]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source === frame.current?.contentWindow && e.data?.luSlide === token && e.data.h > 0) {
        setHeight(Math.min(Math.max(e.data.h, 120), 1400));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [token]);

  return (
    <iframe
      ref={frame}
      title="Announcement"
      srcDoc={doc}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      style={{ height }}
      className="w-full rounded-2xl border-0"
    />
  );
}