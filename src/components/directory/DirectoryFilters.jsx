import { Search, X } from "lucide-react";

export default function DirectoryFilters({
  search,
  onSearchChange,
  audience,
  onAudienceChange,
  state,
  onStateChange,
  stateOptions,
  onClear,
}) {
  const select =
    "focus-ring rounded-xl border border-brand-sand/60 bg-white px-3 py-2 text-sm font-semibold text-brand-navy shadow-sm";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative min-w-[220px] flex-1">
        <span className="sr-only">Search the directory</span>
        <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-taupe" />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search names, places, classes…"
          className="focus-ring w-full rounded-xl border border-brand-sand/60 bg-white py-2 pl-9 pr-3 text-sm text-brand-navy shadow-sm placeholder:text-brand-taupe/60"
        />
      </label>

      <select value={audience} onChange={(event) => onAudienceChange(event.target.value)} className={select} aria-label="Family type">
        <option value="all">All families</option>
        <option value="junior">Junior families</option>
        <option value="youth">Youth families</option>
        <option value="both">Junior + Youth families</option>
      </select>

      <select value={state} onChange={(event) => onStateChange(event.target.value)} className={select} aria-label="State">
        <option value="all">All states</option>
        {stateOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      {onClear && (
        <button type="button" onClick={onClear} className="inline-flex items-center gap-1 px-1 text-sm font-bold text-brand-navy underline">
          <X size={14} /> Clear
        </button>
      )}
    </div>
  );
}
