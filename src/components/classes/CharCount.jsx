// "248 / 1,000 characters" under a text box — amber in the last 10%, red at the limit.
export default function CharCount({ value, max }) {
  const n = (value ?? "").length;
  const color = n >= max ? "text-red-700" : n >= max * 0.9 ? "text-amber-700" : "text-brand-taupe";
  return (
    <span className={`mt-1 block text-right text-xs font-normal ${color}`} aria-live="polite">
      {n.toLocaleString()} / {max.toLocaleString()} characters
    </span>
  );
}
