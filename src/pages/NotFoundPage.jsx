import { useLocation } from "react-router-dom";
import ErrorScreen from "../components/ErrorScreen";

// Any address the site doesn't have.
export default function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <ErrorScreen
      full
      code="404"
      title="We couldn't find that page"
      message={
        <>
          There's nothing at <span className="font-mono text-brand-navy">{pathname}</span>. The link may be old or mistyped, or the
          page may have moved.
        </>
      }
    />
  );
}