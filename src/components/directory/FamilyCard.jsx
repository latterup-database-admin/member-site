import { ChevronRight, MapPin } from "lucide-react";

import { householdAudience, locationLabel } from "../../data/directory";

// Compact family card: name and place, the adults with their roles, then the students as chips.
export default function FamilyCard({ household, onOpen }) {
  const audience = householdAudience(household);
  const location = locationLabel(household.location);
  const students = [...household.youth, ...household.juniors];

  return (
    <button
      type="button"
      onClick={() => onOpen(household)}
      className={`focus-ring group flex flex-col rounded-2xl border border-l-4 border-brand-sand/45 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${familyEdge(audience)}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-extrabold leading-tight text-brand-navy">{household.familyName}</h2>
          {location && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-taupe">
              <MapPin size={12} /> {location}
            </p>
          )}
        </div>
        <ChevronRight size={18} className="mt-0.5 shrink-0 text-brand-sand transition group-hover:translate-x-0.5 group-hover:text-brand-navy" />
      </div>

      {household.adults.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {household.adults.map((adult) => (
            <li key={adult.id} className="flex items-center gap-2.5">
              <MemberAvatar member={adult} size="small" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-brand-navy">{adult.displayName}</p>
                {roleLine(adult) && <p className="truncate text-xs text-brand-taupe">{roleLine(adult)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {students.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {students.map((student) => (
            <StudentChip key={student.id} member={student} />
          ))}
        </div>
      )}
    </button>
  );
}

// "Board Secretary · Teaches 2 classes"
function roleLine(member) {
  return [
    member.servicePositions?.[0]?.title,
    member.teaching?.length ? `Teaches ${member.teaching.length} ${member.teaching.length === 1 ? "class" : "classes"}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function StudentChip({ member }) {
  const isJunior = member.memberType === "junior";
  return (
    <span
      title={`${member.displayName} · ${isJunior ? "Junior" : "Youth"}${member.age != null ? ` · age ${member.age}` : ""}${member.isBringAFriend ? " · Bring A Friend" : ""}`}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
        isJunior ? "bg-brand-junior/15 text-[#9f3d39]" : "bg-brand-sky/20 text-brand-navy"
      }`}
    >
      {member.preferredName || member.firstName || member.displayName}
      {member.age != null && <span className="font-semibold opacity-70">· {member.age}</span>}
      {member.isBringAFriend && <span className="text-brand-gold">★</span>}
    </span>
  );
}

export function MemberAvatar({ member, size = "medium" }) {
  const sizeClass = size === "small" ? "h-8 w-8 text-[11px]" : "h-11 w-11 text-sm";
  if (member.profilePhotoUrl) {
    return (
      <img
        src={member.profilePhotoUrl}
        alt=""
        className={`${sizeClass} shrink-0 rounded-full border border-brand-sand/40 object-cover`}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <div className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-brand-sky/20 font-extrabold text-brand-navy`}>
      {getInitials(member)}
    </div>
  );
}

function getInitials(member) {
  const first = member.preferredName || member.firstName || "";
  const last = member.lastName || "";
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

// Left edge color: Junior, Youth, both, or adults only.
function familyEdge(audience) {
  if (audience === "junior") return "border-l-brand-junior";
  if (audience === "youth") return "border-l-brand-sky";
  if (audience === "both") return "border-l-brand-navy";
  return "border-l-brand-sand";
}