// Who a class is for, shown the same way everywhere in the catalog.
// Junior classes show their age group; Youth classes show Middle School / High School / All Youth.

export function audienceKey(offering) {
  const group = offering?.catalogGroup || "";
  if (offering?.program === "junior") {
    if (/8/.test(group) && /under/i.test(group)) return "junior_8";
    if (/9/.test(group) && /11/.test(group)) return "junior_9_11";
    return "junior_all";
  }
  if (group === "Middle School") return "middle";
  if (group === "High School") return "high";
  return "youth_all";
}

export const AUDIENCES = {
  junior_8: { label: "Junior · 8 & Under", short: "8 & Under", badge: "bg-brand-junior/15 text-[#9f3d39] ring-1 ring-brand-junior/35", border: "border-brand-junior", accent: "bg-brand-junior" },
  junior_9_11: { label: "Junior · Ages 9–11", short: "Ages 9–11", badge: "bg-brand-junior/15 text-[#9f3d39] ring-1 ring-brand-junior/35", border: "border-brand-junior", accent: "bg-brand-junior" },
  junior_all: { label: "Junior · All Ages", short: "All Juniors", badge: "bg-brand-junior/15 text-[#9f3d39] ring-1 ring-brand-junior/35", border: "border-brand-junior", accent: "bg-brand-junior" },
  middle: { label: "Middle School", short: "Middle School", badge: "bg-brand-sky/20 text-brand-navy ring-1 ring-brand-sky/45", border: "border-brand-sky", accent: "bg-brand-sky" },
  high: { label: "High School", short: "High School", badge: "bg-brand-gold/15 text-brand-navy ring-1 ring-brand-gold/45", border: "border-brand-gold", accent: "bg-brand-gold" },
  youth_all: { label: "All Youth", short: "All Youth", badge: "bg-brand-sand/20 text-brand-navy ring-1 ring-brand-sand/50", border: "border-brand-sand", accent: "bg-brand-sand" },
};

export const audience = (offering) => AUDIENCES[audienceKey(offering)];