import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const AuthContext = createContext(null);

const isDevPreview =
  import.meta.env.DEV && import.meta.env.VITE_DEV_PREVIEW === "true";

const devPortalContext = {
  linked: true,
  person: {
    id: "preview-parent",
    preferred_name: "Erika",
    first_name: "Erika",
    last_name: "Preview",
    member_type: "adult",
    status: "active",
  },
  roles: ["site_admin", "parent"],
  households: [
    {
      id: "preview-household",
      family_name: "Sample Family",
      can_manage: true,
      is_primary_contact: true,
    },
  ],
};

// Passes the signed-in member to the feedback widget.
// Retries briefly in case the widget script hasn't finished loading yet.
function updateFeedbackWidget(options, tries = 0) {
  if (window.FeedbackKit?.update) {
    window.FeedbackKit.update(options);
  } else if (tries < 50) {
    setTimeout(() => updateFeedbackWidget(options, tries + 1), 200);
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(
    isDevPreview ? { user: { id: "preview-auth-user" } } : null,
  );
  const [portalContext, setPortalContext] = useState(
    isDevPreview ? devPortalContext : null,
  );
  const [loading, setLoading] = useState(!isDevPreview);
  const [error, setError] = useState(null);
  // Who the portal is currently loaded for, so background token refreshes don't reload everything.
  const loadedUserId = useRef(null);

  async function loadPortalContext(activeSession) {
    loadedUserId.current = activeSession?.user?.id ?? null;

    if (isDevPreview) {
      setPortalContext(devPortalContext);
      setLoading(false);
      return;
    }

    if (!activeSession) {
      setPortalContext(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const { error: linkError } = await supabase.rpc("link_current_auth_user");

    if (linkError) {
      await supabase.auth.signOut();

      setSession(null);
      setPortalContext(null);
      setError(linkError.message);
      setLoading(false);
      return;
    }

    const { data, error: contextError } = await supabase.rpc(
      "get_my_portal_context",
    );
    if (contextError) {
      setPortalContext(null);
      setError(contextError.message);
    } else {
      setPortalContext(data);
    }

    setLoading(false);
  }

  useEffect(() => {
    if (isDevPreview) return undefined;

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      loadPortalContext(data.session);
    });

    // Supabase also fires this when you come back to the tab (token refresh / session check).
    // Only reload the portal when the signed-in person actually changes or signs out;
    // otherwise just keep the fresh session, so pages aren't torn down and reloaded.
    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        setSession(nextSession);
        if (event === "INITIAL_SESSION") return; // getSession() above handles the first load
        const nextUserId = nextSession?.user?.id ?? null;
        if (nextUserId && nextUserId === loadedUserId.current) return;
        loadPortalContext(nextSession);
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

    // Tell the feedback widget who's signed in (or that nobody is).
  useEffect(() => {
    const user = session?.user;
    const person = portalContext?.person;

    if (!user) {
      updateFeedbackWidget({ user: undefined, metadata: {} });
      return;
    }

    const name = person
      ? [person.preferred_name || person.first_name, person.last_name].filter(Boolean).join(" ")
      : user.user_metadata?.full_name;

    updateFeedbackWidget({
      user: {
        id: person?.id ?? user.id, // your member ID, so you can look them up in your portal
        email: user.email,
        name,
      },
      metadata: {
        authUserId: user.id,
        roles: portalContext?.roles,
        households: portalContext?.households?.map((h) => h.family_name),
        devPreview: isDevPreview || undefined,
      },
    });
  }, [session, portalContext]);

  async function signInWithGoogle() {
    if (isDevPreview) return;

    setError(null);
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });

    if (signInError) setError(signInError.message);
  }

  async function signOut() {
    if (isDevPreview) return;

    setError(null);
    await supabase.auth.signOut();
    setPortalContext(null);
  }

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      portalContext,
      loading,
      error,
      signInWithGoogle,
      signOut,
      isDevPreview,
    }),
    [session, portalContext, loading, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}