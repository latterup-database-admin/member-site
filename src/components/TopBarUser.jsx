import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

// Top bar: the member's Google profile picture (or initials, like the directory) and name.
// Clicking it opens the Account page, where Sign out lives.
export default function TopBarUser() {
  const { user, portalContext } = useAuth();
  const person = portalContext?.person;
  const name = person?.preferred_name || person?.first_name || "Member";
  const photo = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null;
  const [broken, setBroken] = useState(false);
  const initials = `${(person?.preferred_name || person?.first_name || "").charAt(0)}${(person?.last_name || "").charAt(0)}`.toUpperCase();

  return (
    <Link
      to="/account"
      className="focus-ring hidden items-center gap-2 rounded-full py-1 pl-1 pr-3 transition hover:bg-brand-sky/10 sm:flex"
      title="Account & Family"
    >
      {photo && !broken ? (
        <img
          src={photo}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="h-9 w-9 rounded-full border border-brand-sand/40 object-cover"
        />
      ) : (
        <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-sky/25 text-xs font-extrabold text-brand-navy">
          {initials || "?"}
        </span>
      )}
      <span className="text-sm font-bold text-brand-navy">{name}</span>
    </Link>
  );
}