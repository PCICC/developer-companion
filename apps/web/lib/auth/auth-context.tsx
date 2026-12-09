"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { createClient } from "../supabase/client";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAuthenticated: boolean;
  role: "member" | "mentor" | "new";
  name: string;
  domain: string;
  email: string;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAuthenticated: false,
  role: "member",
  name: "Student",
  domain: "",
  email: "",
  signOut: async () => Promise.resolve(),
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("Student");
  const [domain, setDomain] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "mentor" | "new">("member");

  const supabase = createClient();

  useEffect(() => {
    // Read cached local profile first for instant rendering
    try {
      const savedProfile = localStorage.getItem("pcic-profile");
      const savedDomain = localStorage.getItem("pcic-selected-domain");
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        if (parsed.name) setName(parsed.name);
        if (parsed.email) setEmail(parsed.email);
      }
      if (savedDomain) setDomain(savedDomain);
    } catch {
      // Ignore localStorage read errors
    }

    // Check active Supabase session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        syncUserData(session.user);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        syncUserData(session.user);
      } else {
        // Reset when signed out
        try {
          const savedProfile = localStorage.getItem("pcic-profile");
          if (savedProfile) {
            const parsed = JSON.parse(savedProfile);
            if (parsed.name) setName(parsed.name);
          } else {
            setName("Student");
          }
        } catch {
          setName("Student");
        }
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  function syncUserData(user: User) {
    const meta = user.user_metadata || {};
    const fullName = meta.full_name || meta.name || user.email?.split("@")[0] || "Student";
    const userDomain = meta.requested_domain || meta.domain || "";
    const userRole = meta.role === "mentor" ? "mentor" : "member";

    setName(fullName);
    setEmail(user.email || "");
    if (userDomain) setDomain(userDomain);
    setRole(userRole);

    try {
      const existing = localStorage.getItem("pcic-profile");
      const profileObj = existing ? JSON.parse(existing) : {};
      profileObj.name = fullName;
      profileObj.email = user.email || profileObj.email;
      localStorage.setItem("pcic-profile", JSON.stringify(profileObj));
      if (userDomain) {
        localStorage.setItem("pcic-selected-domain", userDomain);
      }
      window.dispatchEvent(new Event("pcic-profile-updated"));
    } catch {
      // Ignore localStorage write errors
    }
  }

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAuthenticated: !!user,
        role,
        name,
        domain,
        email,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
