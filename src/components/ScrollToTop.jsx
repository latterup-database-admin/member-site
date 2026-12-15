import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// When you move to another page, start at the top of it.
// A link with #something (like /registration#cart) scrolls to that part instead,
// waiting a few seconds for it to appear, since most pages load their data first.
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    const t = setInterval(() => {
      const el = document.getElementById(id);
      tries += 1;
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        clearInterval(t);
      } else if (tries > 30) {
        clearInterval(t);
        window.scrollTo(0, 0);
      }
    }, 100);
    return () => clearInterval(t);
  }, [pathname, hash]);

  return null;
}