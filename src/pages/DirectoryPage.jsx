import { useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import DirectoryFilters from "../components/directory/DirectoryFilters";
import FamilyCard from "../components/directory/FamilyCard";
import FamilyDetailDrawer from "../components/directory/FamilyDetailDrawer";
import { householdAudience, loadMemberDirectory } from "../data/directory";

export default function DirectoryPage() {
  const [households, setHouseholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [params] = useSearchParams();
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
      <header>
        <h1 className="brand-title text-3xl text-brand-navy">Member Directory</h1>
        <p className="mt-1 text-sm text-brand-taupe">
          {loading || loadError
            ? "Find Latter UP families and connect with members of our community."
            : filtered
              ? `${filteredHouseholds.length} of ${households.length} families`
              : `${households.length} Latter UP families`}
        </p>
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

      {!loading && !loadError && filteredHouseholds.length > 0 && (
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