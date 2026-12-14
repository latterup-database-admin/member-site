import ClassesPage from "./ClassesPage";

// The class catalog for latterup.org: no sign-in, no member buttons.
// Open it directly (/public/catalog) or embed it in the public website.
export default function PublicCatalogPage() {
  return (
    <div className="min-h-screen bg-stone-50">
      <div className="mx-auto max-w-[1400px] p-3 sm:p-6">
        <ClassesPage publicMode />
      </div>
    </div>
  );
}