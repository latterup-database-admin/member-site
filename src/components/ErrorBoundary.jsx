import { Component, useState } from "react";
import { useLocation } from "react-router-dom";
import { Home } from "lucide-react";
import ErrorScreen, { ReloadButton } from "./ErrorScreen";

// Catches a page that crashes while drawing, so the person sees a friendly message (with a way
// out) instead of a blank screen. Inside the side menu, moving to another page clears it.

class Boundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page error:", error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <Crash error={this.state.error} full={this.props.full} />;
  }
}

function Crash({ error, full }) {
  const [copied, setCopied] = useState(false);
  const details = `${error?.name ?? "Error"}: ${error?.message ?? error}\nPage: ${window.location.href}\nWhen: ${new Date().toString()}\nBrowser: ${navigator.userAgent}`;
  // A new version of the site was published while this tab was open: a reload fixes it.
  const staleVersion = /dynamically imported module|Importing a module script failed|Loading chunk/i.test(String(error?.message));

  async function copy() {
    try {
      await navigator.clipboard.writeText(details);
      setCopied(true);
    } catch {
      window.prompt("Copy this:", details);
    }
  }

  return (
    <ErrorScreen
      full={full}
      title={staleVersion ? "The site was just updated" : "Something went wrong"}
      message={
        staleVersion
          ? "Reload the page to get the newest version."
          : "This page ran into a problem. Reloading usually fixes it. Anything you already saved is safe."
      }
      actions={
        <>
          <ReloadButton />
          <a href="/dashboard" className="btn-secondary inline-flex items-center gap-1.5 !px-4 !py-2 text-sm">
            <Home size={15} /> Dashboard
          </a>
        </>
      }
    >
      {!staleVersion && (
        <details className="mx-auto mt-6 max-w-md text-left text-xs text-brand-taupe">
          <summary className="cursor-pointer text-center font-semibold text-brand-navy">Details for tech support</summary>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-stone-100 p-3 font-mono text-[11px] text-brand-navy">{details}</pre>
          <button type="button" onClick={copy} className="mt-2 font-semibold text-brand-navy underline">
            {copied ? "Copied" : "Copy details"}
          </button>
        </details>
      )}
    </ErrorScreen>
  );
}

// Whole site (main.jsx): last line of defense.
export default function ErrorBoundary({ children }) {
  return <Boundary full>{children}</Boundary>;
}

// Inside the side menu (AppShell): only the page area shows the message, and it clears on navigation.
export function PageErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}