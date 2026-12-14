import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { LayoutGrid, Map as MapIcon, Users } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import DirectoryFilters from "../components/directory/DirectoryFilters";
import FamilyCard from "../components/directory/FamilyCard";
import FamilyDetailDrawer from "../components/directory/FamilyDetailDrawer";
import { householdAudience, loadMemberDirectory } from "../data/directory";

// The map (and its library) only loads when someone opens the Map view.
const DirectoryMap = lazy(() => import("../components/directory/DirectoryMap"));

export default function DirectoryPage() {
  const [households, setHouseholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "map" ? "map" : "cards";
  const setView = (v) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (v === "map") next.set("view", "map");
        else next.delete("view");
        return next;
      },
      { replace: true },
    );
  const [search, setSearch] = useState(() => params.get("search") ?? ""); // e.g. /directory?search=Cardon
  const [audience, setAudience] = useState("all");
  const [state, setState] = useState("all");
  const [selectedHousehold, setSelectedHousehold] = useState(null);

  useEffect(() => {
    let active = true;
    loadMemberDirectory()
      .then((result) => active && setHouseholds(result.households ?? []))
      .catch((error) => {
        if (!active) return;
        console.error("Member directory failed to load:", error);
        setLoadError(error.message || "The member directory could not be loaded.");
        setHouseholds([]);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const stateOptions = useMemo(
    () => [...new Set(households.map((h) => h.location?.state).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [households],
  );

  const filteredHouseholds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return households
      .filter((h) => {
        if (audience !== "all" && householdAudience(h) !== audience) return false;
        if (state !== "all" && h.location?.state !== state) return false;
        if (!q) return true;
        const searchable = [
          h.familyName,
          h.location?.city,
          h.location?.state,
          ...h.members.flatMap((m) => [
            m.displayName,
            m.firstName,
            m.preferredName,
            m.lastName,
            m.workspaceEmail,
            ...(m.teaching ?? []).map((t) => t.title),
            ...(m.servicePositions ?? []).map((p) => p.title),
          ]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return searchable.includes(q);
      })
      .sort((a, b) => a.familyName.localeCompare(b.familyName));
  }, [households, search, audience, state]);

  const filtered = search.trim() || audience !== "all" || state !== "all";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
        <h1 className="brand-title text-3xl text-brand-navy">Member Directory</h1>
        <p className="mt-1 text-sm text-brand-taupe">
          {loading || loadError
            ? "Find Latter UP families and connect with members of our community."
            : filtered
              ? `${filteredHouseholds.length} of ${households.length} families`
              : `${households.length} Latter UP families`}
        </p>
        </div>
        <div role="tablist" aria-label="Directory view" className="inline-flex rounded-xl border border-brand-sand/50 bg-white p-1">
          {[
            ["cards", "Cards", LayoutGrid],
            ["map", "Map", MapIcon],
          ].map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`focus-ring inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                view === key ? "bg-brand-navy text-white" : "text-brand-navy hover:bg-brand-sand/15"
              }`}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
      </header>

      <DirectoryFilters
        search={search}
        onSearchChange={setSearch}
        audience={audience}
        onAudienceChange={setAudience}
        state={state}
        onStateChange={setState}
        stateOptions={stateOptions}
        onClear={filtered ? () => { setSearch(""); setAudience("all"); setState("all"); } : null}
      />

      {loading && <p className="text-sm font-semibold text-brand-taupe">Loading member directory…</p>}

      {loadError && !loading && (
        <div className="rounded-2xl border border-brand-junior/35 bg-brand-junior/10 px-5 py-4 text-sm font-semibold text-brand-navy">
          We couldn't load the member directory.
          <div className="mt-1 font-normal text-brand-taupe">{loadError}</div>
        </div>
      )}

      {!loading && !loadError && filteredHouseholds.length === 0 && (
        <div className="rounded-2xl border border-dashed border-brand-sand/60 bg-brand-sand/5 px-6 py-10 text-center">
          <Users size={26} className="mx-auto text-brand-sky" />
          <p className="mt-2 font-extrabold text-brand-navy">No families found</p>
          <p className="mt-1 text-sm text-brand-taupe">Try a different name or clear the filters.</p>
        </div>
      )}

      {!loading && !loadError && filteredHouseholds.length > 0 && view === "map" && (
        <div className="space-y-2">
          <Suspense fallback={<div className="h-[65vh] min-h-[420px] animate-pulse rounded-2xl bg-brand-sand/15" />}>
            <DirectoryMap households={filteredHouseholds} onOpen={setSelectedHousehold} />
          </Suspense>
          <p className="text-xs text-brand-taupe">
            Pins sit on a family's address when they share it in the directory, otherwise on their ZIP area.
            {(() => {
              const missing = filteredHouseholds.filter((h) => !h.map).length;
              return missing > 0 ? ` ${missing} ${missing === 1 ? "family isn't" : "families aren't"} on the map (no ZIP code on file).` : "";
            })()}
          </p>
        </div>
      )}

      {!loading && !loadError && filteredHouseholds.length > 0 && view === "cards" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredHouseholds.map((household) => (
            <FamilyCard key={household.id} household={household} onOpen={setSelectedHousehold} />
          ))}
        </div>
      )}

      <FamilyDetailDrawer
        household={selectedHousehold}
        open={Boolean(selectedHousehold)}
        onClose={() => setSelectedHousehold(null)}
      />
    </div>
  );
}