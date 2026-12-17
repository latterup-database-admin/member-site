import { Fragment } from "react";
import { gmailCompose } from "../ErrorScreen";

// Shows FAQ answers and support messages written in plain text:
// blank line = new paragraph, "- " = bullet, "1. " = numbered step, **bold**.
// Email addresses open a Gmail draft (everyone uses Google Workspace).

const EMAIL = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

function Inline({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i} className="font-extrabold text-brand-navy">{part.slice(2, -2)}</strong>;
    const bits = part.split(EMAIL);
    return (
      <Fragment key={i}>
        {bits.map((b, j) =>
          j % 2 === 1 ? (
            <a key={j} href={gmailCompose(b)} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline decoration-brand-sky underline-offset-2 hover:decoration-brand-navy">
              {b}
            </a>
          ) : (
            <Fragment key={j}>{b}</Fragment>
          ),
        )}
      </Fragment>
    );
  });
}

export default function HelpText({ text, className = "" }) {
  const blocks = [];
  let list = null;
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-•]\s+(.*)$/);
    const step = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (bullet || step) {
      const kind = bullet ? "ul" : "ol";
      if (!list || list.kind !== kind) {
        list = { kind, items: [] };
        blocks.push(list);
      }
      list.items.push(bullet ? bullet[1] : step[2]);
      continue;
    }
    list = null;
    if (!line.trim()) {
      blocks.push(null);
      continue;
    }
    const last = blocks[blocks.length - 1];
    if (last && last.kind === "p") last.lines.push(line);
    else blocks.push({ kind: "p", lines: [line] });
  }

  return (
    <div className={`space-y-2.5 text-sm leading-relaxed text-brand-taupe ${className}`}>
      {blocks.filter(Boolean).map((b, i) =>
        b.kind === "p" ? (
          <p key={i}>
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                <Inline text={l} />
              </Fragment>
            ))}
          </p>
        ) : b.kind === "ul" ? (
          <ul key={i} className="list-disc space-y-1 pl-5 marker:text-brand-sky">
            {b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}
          </ul>
        ) : (
          <ol key={i} className="list-decimal space-y-1 pl-5 marker:font-bold marker:text-brand-navy">
            {b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}
          </ol>
        ),
      )}
    </div>
  );
}