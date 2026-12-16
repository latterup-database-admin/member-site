import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

// A branded pop-up calendar (and time list) for every date/time field on the site.
// It's added once in main.jsx and works with the existing <input type="date|time|datetime-local">
// fields: no page needs to change. Typing in the field still works. On phones and tablets the
// phone's own picker is kept, since it's easier to use with a thumb.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const TYPES = new Set(["date", "datetime-local", "time"]);

const pad = (n) => String(n).padStart(2, "0");
const toISO = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}
function todayISO() {
  const t = new Date();
  return toISO(t.getFullYear(), t.getMonth(), t.getDate());
}
function timeLabel(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

// Set an input's value the way React notices (so the page's onChange runs).
function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

const finePointer = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: fine)").matches;

export default function DatePickerEnhancer() {
  const [open, setOpen] = useState(null); // { input, n } for the field being edited
  const counter = useRef(0);
  const setTarget = useCallback((el) => {
    setOpen((cur) => (cur?.input === el ? cur : el ? { input: el, n: (counter.current += 1) } : null));
  }, []);
  const [enabled] = useState(finePointer);

  // Tell the stylesheet the custom picker is on (it hides the browser's own picker button).
  useEffect(() => {
    if (!enabled) return undefined;
    document.documentElement.classList.add("custom-date-pickers");
    return () => document.documentElement.classList.remove("custom-date-pickers");
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const isField = (el) => el instanceof HTMLInputElement && TYPES.has(el.type) && !el.disabled && !el.readOnly;
    function onPointerDown(e) {
      if (!isField(e.target) || e.button !== 0) return;
      // Stop the browser's own pop-up (Safari and Firefox open it on click), but keep typing working.
      e.preventDefault();
      e.target.focus({ preventScroll: true });
      setTarget(e.target);
    }
    function onClick(e) {
      if (isField(e.target)) e.preventDefault();
    }
    function onFocusIn(e) {
      const el = e.target;
      if (isField(el) && e.relatedTarget) {
        // Opened by Tab: show the picker too.
        setTarget(el);
      }
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("focusin", onFocusIn, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("focusin", onFocusIn, true);
    };
  }, [enabled, setTarget]);

  const close = useCallback(() => setOpen(null), []);
  if (!enabled || !open) return null;
  return <Popover key={open.n} input={open.input} onClose={close} />;
}

function Popover({ input, onClose }) {
  const type = input.type;
  const boxRef = useRef(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999 });
  const [value, setValue] = useState(input.value);

  // Keep in step if the person types in the field.
  useEffect(() => {
    const sync = () => setValue(input.value);
    input.addEventListener("input", sync);
    input.addEventListener("change", sync);
    return () => {
      input.removeEventListener("input", sync);
      input.removeEventListener("change", sync);
    };
  }, [input]);

  const place = useCallback(() => {
    if (!input.isConnected) return onClose();
    const r = input.getBoundingClientRect();
    const box = boxRef.current;
    const w = box?.offsetWidth ?? 300;
    const h = box?.offsetHeight ?? 340;
    const below = r.bottom + 6 + h <= window.innerHeight || r.top - 6 - h < 0;
    const top = below ? r.bottom + 6 : r.top - 6 - h;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    setPos({ top, left });
  }, [input, onClose]);

  useLayoutEffect(place, [place, value]);
  useEffect(() => {
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [place]);

  // Close on a click elsewhere, or Escape (without also closing a dialog behind it).
  useEffect(() => {
    function onDown(e) {
      if (boxRef.current?.contains(e.target) || e.target === input) return;
      onClose();
    }
    function onKey(e) {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab" && document.activeElement === input) {
        onClose();
      }
    }
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [input, onClose]);

  const datePart = type === "time" ? "" : (value || "").slice(0, 10);
  const timePart = type === "date" ? "" : type === "time" ? (value || "").slice(0, 5) : (value || "").slice(11, 16);

  function commit(nextDate, nextTime, close) {
    let v;
    if (type === "date") v = nextDate;
    else if (type === "time") v = nextTime;
    else v = nextDate ? `${nextDate}T${nextTime || "09:00"}` : "";
    setInputValue(input, v);
    setValue(v);
    if (close) onClose();
  }

  return createPortal(
    <div
      ref={boxRef}
      role="dialog"
      aria-label={type === "time" ? "Choose a time" : "Choose a date"}
      onPointerDown={(e) => e.preventDefault()} // keep focus in the field so typing still works
      className="fixed z-[200] flex overflow-hidden rounded-2xl border border-brand-sand/50 bg-white shadow-2xl ring-1 ring-black/5"
      style={{ top: pos.top, left: pos.left }}
    >
      {type !== "time" && (
        <Calendar
          value={datePart}
          min={input.min ? input.min.slice(0, 10) : ""}
          max={input.max ? input.max.slice(0, 10) : ""}
          onPick={(d) => commit(d, timePart, type === "date")}
          onClear={input.required ? null : () => commit("", "", true)}
        />
      )}
      {type !== "date" && (
        <TimeList
          value={timePart}
          divider={type === "datetime-local"}
          onPick={(t) => commit(datePart || todayISO(), t, true)}
        />
      )}
    </div>,
    document.body,
  );
}

function Calendar({ value, min, max, onPick, onClear }) {
  const selected = parseISO(value);
  const start = selected ?? parseISO(min && todayISO() < min ? min : max && todayISO() > max ? max : todayISO());
  const [view, setView] = useState({ y: start.y, m: start.m });
  const [picking, setPicking] = useState(null); // "month" | "year" | null
  const today = todayISO();

  const days = useMemo(() => {
    const first = new Date(view.y, view.m, 1).getDay();
    const count = new Date(view.y, view.m + 1, 0).getDate();
    const cells = Array(first).fill(null);
    for (let d = 1; d <= count; d += 1) cells.push(d);
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [view]);

  const move = (delta) =>
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const outOfRange = (iso) => (min && iso < min) || (max && iso > max);
  const years = useMemo(() => {
    const lo = min ? +min.slice(0, 4) : new Date().getFullYear() - 100;
    const hi = max ? +max.slice(0, 4) : new Date().getFullYear() + 10;
    const list = [];
    for (let y = hi; y >= lo; y -= 1) list.push(y);
    return list;
  }, [min, max]);

  return (
    <div className="w-[17.5rem] p-3">
      <div className="mb-2 flex items-center justify-between gap-1">
        <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/20">
          <ChevronLeft size={18} />
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setPicking(picking === "month" ? null : "month")} className="rounded-lg px-2 py-1 text-sm font-extrabold text-brand-navy hover:bg-brand-sand/20">
            {MONTHS[view.m]}
          </button>
          <button type="button" onClick={() => setPicking(picking === "year" ? null : "year")} className="rounded-lg px-2 py-1 text-sm font-extrabold text-brand-navy hover:bg-brand-sand/20">
            {view.y}
          </button>
        </div>
        <button type="button" onClick={() => move(1)} aria-label="Next month" className="rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/20">
          <ChevronRight size={18} />
        </button>
      </div>

      {picking === "month" && (
        <div className="grid grid-cols-3 gap-1">
          {MONTHS.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setView((v) => ({ ...v, m: i }));
                setPicking(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold ${i === view.m ? "bg-brand-navy text-white" : "text-brand-navy hover:bg-brand-sky/25"}`}
            >
              {name.slice(0, 3)}
            </button>
          ))}
        </div>
      )}

      {picking === "year" && (
        <div className="grid max-h-56 grid-cols-4 gap-1 overflow-y-auto overscroll-contain pr-1">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              ref={(el) => y === view.y && el?.scrollIntoView({ block: "center" })}
              onClick={() => {
                setView((v) => ({ ...v, y }));
                setPicking(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold ${y === view.y ? "bg-brand-navy text-white" : "text-brand-navy hover:bg-brand-sky/25"}`}
            >
              {y}
            </button>
          ))}
        </div>
      )}

      {!picking && (
        <>
          <div className="grid grid-cols-7 text-center text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">
            {WEEKDAYS.map((w) => (
              <span key={w} className="py-1">{w}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {days.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const iso = toISO(view.y, view.m, d);
              const isSel = value && iso === value.slice(0, 10);
              const isToday = iso === today;
              const off = outOfRange(iso);
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={off}
                  onClick={() => onPick(iso)}
                  aria-label={iso}
                  aria-pressed={isSel || undefined}
                  className={`h-9 rounded-lg text-sm tabular-nums transition ${
                    isSel
                      ? "bg-brand-navy font-extrabold text-white"
                      : off
                        ? "cursor-not-allowed text-brand-sand/70"
                        : `font-semibold text-brand-navy hover:bg-brand-sky/30 ${isToday ? "ring-2 ring-inset ring-brand-gold" : ""}`
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-brand-sand/30 pt-2">
        <button
          type="button"
          disabled={outOfRange(today)}
          onClick={() => onPick(today)}
          className="rounded-lg px-2 py-1 text-sm font-extrabold text-brand-navy hover:bg-brand-sand/20 disabled:opacity-40"
        >
          Today
        </button>
        {onClear && value && (
          <button type="button" onClick={onClear} className="rounded-lg px-2 py-1 text-sm font-semibold text-brand-taupe hover:bg-brand-sand/20">
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

const TIMES = (() => {
  const list = [];
  for (let h = 6; h < 22; h += 1) for (const m of [0, 15, 30, 45]) list.push(`${pad(h)}:${pad(m)}`);
  return list;
})();

function TimeList({ value, divider, onPick }) {
  const listRef = useRef(null);
  const times = value && !TIMES.includes(value) ? [...TIMES, value].sort() : TIMES;
  useLayoutEffect(() => {
    const el = listRef.current?.querySelector("[data-selected='true']") || listRef.current?.querySelector("[data-anchor='true']");
    el?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div className={`flex w-32 flex-col ${divider ? "border-l border-brand-sand/30" : ""}`}>
      <p className="px-3 pb-1 pt-3 text-[11px] font-extrabold uppercase tracking-wide text-brand-taupe">Time</p>
      <div ref={listRef} className="max-h-72 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {times.map((t) => {
          const sel = t === value;
          return (
            <button
              key={t}
              type="button"
              data-selected={sel ? "true" : undefined}
              data-anchor={t === "09:00" ? "true" : undefined}
              onClick={() => onPick(t)}
              className={`block w-full rounded-lg px-2 py-1.5 text-left text-sm tabular-nums ${
                sel ? "bg-brand-navy font-extrabold text-white" : "font-semibold text-brand-navy hover:bg-brand-sky/30"
              }`}
            >
              {timeLabel(t)}
            </button>
          );
        })}
      </div>
    </div>
  );
}