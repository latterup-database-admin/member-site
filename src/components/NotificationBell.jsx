import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, X } from "lucide-react";
import { dismissNotification, loadMyNotifications, markNotificationsRead } from "../data/notifications";

// Top-bar bell: unread count, and a list of the latest notifications.
// Checks for new ones every minute (and when the tab comes back into view).
// The × removes one notification; read ones also clear on their own after 30 days.

const POLL_MS = 60_000;

function timeAgo(value) {
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread: 0, items: [] });
  const [loaded, setLoaded] = useState(false);
  const boxRef = useRef(null);

  const refresh = useCallback(() => {
    loadMyNotifications(20)
      .then((d) => {
        setData(d);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => !document.hidden && refresh(), POLL_MS);
    const onVisible = () => !document.hidden && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Close when clicking elsewhere or pressing Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !boxRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function openItem(item) {
    setOpen(false);
    if (!item.read) {
      setData((d) => ({ unread: Math.max(0, d.unread - 1), items: d.items.map((x) => (x.id === item.id ? { ...x, read: true } : x)) }));
      markNotificationsRead([item.id]).catch(() => {});
    }
    if (item.link) navigate(item.link);
  }

  function dismiss(item) {
    setData((d) => ({ unread: item.read ? d.unread : Math.max(0, d.unread - 1), items: d.items.filter((x) => x.id !== item.id) }));
    dismissNotification(item.id).catch(() => refresh());
  }

  async function markAll() {
    setData((d) => ({ unread: 0, items: d.items.map((x) => ({ ...x, read: true })) }));
    markNotificationsRead(null).catch(() => refresh());
  }

  const count = data.unread;

  return (
    <div ref={boxRef} className="relative ml-auto md:ml-0">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) refresh();
        }}
        aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
        aria-expanded={open}
        className="focus-ring relative rounded-lg p-2 text-brand-navy hover:bg-brand-sand/15"
      >
        <Bell size={20} />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-brand-gold px-1 text-[10px] font-extrabold leading-[18px] text-brand-navy ring-2 ring-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-brand-sand/50 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-brand-sand/30 px-4 py-2.5">
            <p className="font-extrabold text-brand-navy">Notifications</p>
            {count > 0 && (
              <button type="button" onClick={markAll} className="inline-flex items-center gap-1 text-xs font-bold text-brand-navy underline-offset-2 hover:underline">
                <CheckCheck size={14} /> Mark all read
              </button>
            )}
          </div>
          {!loaded ? (
            <p className="px-4 py-6 text-sm text-brand-taupe">Loading…</p>
          ) : data.items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-brand-taupe">You're all caught up.</p>
          ) : (
            <ul className="max-h-[70vh] divide-y divide-brand-sand/25 overflow-y-auto">
              {data.items.map((item) => (
                <li key={item.id} className={`group relative ${item.read ? "" : "bg-brand-gold/5"}`}>
                  <button type="button" onClick={() => openItem(item)} className="flex w-full gap-2.5 py-2.5 pl-3.5 pr-9 text-left hover:bg-brand-sky/10">
                    <span className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-brand-gold"}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className={`text-sm leading-snug ${item.read ? "font-semibold text-brand-navy/80" : "font-extrabold text-brand-navy"}`}>{item.title}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-brand-taupe/80">{timeAgo(item.created_at)}</span>
                      </span>
                      {item.body && <span className="mt-0.5 line-clamp-3 block whitespace-pre-line text-xs leading-snug text-brand-taupe">{item.body}</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dismiss(item)}
                    aria-label={`Remove notification: ${item.title}`}
                    title="Remove"
                    className="focus-ring absolute right-1.5 top-2 rounded-md p-1 text-brand-taupe/70 opacity-60 hover:bg-brand-sand/20 hover:text-brand-navy hover:opacity-100 group-hover:opacity-100"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}