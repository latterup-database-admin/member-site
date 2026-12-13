import { audience } from "../../lib/classAudience";

// "Junior · Ages 9–11", "Middle School", "All Youth"… as a small colored pill.
export default function AudienceBadge({ offering, size = "sm" }) {
  const a = audience(offering);
  const pad = size === "xs" ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]";
  return (
    <span className={`whitespace-nowrap rounded-full ${pad} font-extrabold uppercase tracking-wider ${a.badge}`}>
      {a.label}
    </span>
  );
}