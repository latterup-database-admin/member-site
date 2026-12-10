import ReactMarkdown from "react-markdown";

// Shows form text written in the rich text editor (saved as Markdown).
// Older text that used [link text](https://...) is Markdown too, so it still works.
// Raw HTML typed into the text is never run; only http(s) and mailto links are kept.

const SAFE_LINK = /^(https?:|mailto:)/i;

const components = {
  h1: ({ children }) => <h3 className="mb-1 mt-3 font-bold text-brand-navy">{children}</h3>,
  h2: ({ children }) => <h3 className="mb-1 mt-3 font-bold text-brand-navy">{children}</h3>,
  h3: ({ children }) => <h3 className="mb-1 mt-3 font-bold text-brand-navy">{children}</h3>,
  p: ({ children }) => <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-1.5 list-disc space-y-1 pl-6">{children}</ul>,
  ol: ({ children }) => <ol className="my-1.5 list-decimal space-y-1 pl-6">{children}</ol>,
  a: ({ href, children }) =>
    href && SAFE_LINK.test(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-navy underline">
        {children}
      </a>
    ) : (
      <>{children}</>
    ),
};

// Keep single line breaks from older plain text (except right before a list item).
function keepLineBreaks(text) {
  return text.replace(/([^\n])\n(?!\n|\s*(?:[-*+]|\d+\.)\s)/g, "$1  \n");
}

export default function LinkedText({ text, className = "" }) {
  if (!text || !String(text).trim()) return null;
  return (
    <div className={className}>
      <ReactMarkdown
        components={components}
        disallowedElements={["img", "pre", "code", "table"]}
        unwrapDisallowed
      >
        {keepLineBreaks(String(text))}
      </ReactMarkdown>
    </div>
  );
}