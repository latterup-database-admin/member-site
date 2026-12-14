import { useEffect } from "react";
import { Cake, Mail, MapPin, Phone, X } from "lucide-react";

import { MemberAvatar } from "./FamilyCard";
import { formatPhone } from "../../data/directory";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function FamilyDetailDrawer({ household, open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !household) return null;

  const a = household.address;
  const location = [household.location?.city, household.location?.state].filter(Boolean).join(", ");
  const students = [...household.youth, ...household.juniors];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close family details" onClick={onClose} className="absolute inset-0 bg-brand-navy/40" />

      <aside className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-brand-sand/30 px-6 py-4">
          <div className="min-w-0">
            <h2 className="brand-title text-2xl leading-tight text-brand-navy">{household.familyName}</h2>
            {a ? (
              <p className="mt-1 flex items-start gap-1.5 text-sm text-brand-taupe">
                <MapPin size={14} className="mt-0.5 shrink-0" />
                <span>
                  {[a.streetAddress, a.addressLine2].filter(Boolean).join(", ")}
                  {(a.streetAddress || a.addressLine2) && <br />}
                  {[a.city, a.state].filter(Boolean).join(", ")}
                  {a.postalCode ? ` ${a.postalCode}` : ""}
                </span>
              </p>
            ) : (
              location && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-taupe">
                  <MapPin size={14} /> {location}
                </p>
              )
            )}
          </div>
          <button type="button" onClick={onClose} className="focus-ring -mr-2 rounded-lg p-1.5 text-brand-navy hover:bg-brand-sand/15" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {household.adults.length > 0 && (
            <Group title="Adults">
              {household.adults.map((member) => (
                <MemberRow key={member.id} member={member} />
              ))}
            </Group>
          )}
          {students.length > 0 && (
            <Group title="Students">
              {students.map((member) => (
                <MemberRow key={member.id} member={member} />
              ))}
            </Group>
          )}
        </div>
      </aside>
    </div>
  );
}

export function Group({ title, children }) {
  return (
    <section>
      <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-brand-taupe">{title}</h3>
      <ul className="divide-y divide-brand-sand/30 rounded-2xl border border-brand-sand/40">{children}</ul>
    </section>
  );
}

export function MemberRow({ member }) {
  const teaching = member.teaching ?? [];
  const positions = member.servicePositions ?? [];

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <MemberAvatar member={member} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-extrabold text-brand-navy">{member.displayName}</span>
          <TypeBadge type={member.memberType} />
          {member.age != null && <span className="text-xs font-semibold text-brand-taupe">Age {member.age}</span>}
          {member.isBringAFriend && <span className="text-xs font-semibold text-brand-gold">Bring A Friend</span>}
        </p>

        {member.birthdayMonth && member.birthdayDay && (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-brand-taupe">
            <Cake size={14} /> Birthday {MONTHS[member.birthdayMonth - 1]} {member.birthdayDay}
          </p>
        )}

        {(member.workspaceEmail || member.phone) && (
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {member.workspaceEmail && (
              <a href={`mailto:${member.workspaceEmail}`} className="inline-flex min-w-0 items-center gap-1.5 text-brand-taupe hover:text-brand-navy">
                <Mail size={14} className="shrink-0" />
                <span className="break-all">{member.workspaceEmail}</span>
              </a>
            )}
            {member.phone && (
              <a href={`tel:${member.phone}`} className="inline-flex items-center gap-1.5 text-brand-taupe hover:text-brand-navy">
                <Phone size={14} /> {formatPhone(member.phone)}
              </a>
            )}
          </p>
        )}

        {positions.length > 0 && (
          <p className="mt-1.5 text-sm font-semibold text-brand-navy">{positions.map((p) => p.title).join(" · ")}</p>
        )}

        {teaching.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm">
            <span className="text-xs font-bold uppercase tracking-wide text-brand-taupe">Teaches</span>
            {teaching.map((item) => (
              <span
                key={item.courseId}
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  item.program === "junior" ? "bg-brand-junior/10 text-[#9f3d39]" : "bg-brand-sky/15 text-brand-navy"
                }`}
              >
                {item.title}
              </span>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

function TypeBadge({ type }) {
  if (type === "adult" || !type) return null;
  const junior = type === "junior";
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
        junior ? "bg-brand-junior/15 text-[#9f3d39]" : "bg-brand-sky/20 text-brand-navy"
      }`}
    >
      {junior ? "Junior" : "Youth"}
    </span>
  );
}