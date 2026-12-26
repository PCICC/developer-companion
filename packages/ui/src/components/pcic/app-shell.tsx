"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icon";
import { SidebarNav, type NavItem } from "./sidebar-nav";
import { cn } from "../../lib/utils";

const SIDEBAR_STORAGE_KEY = "pcic-sidebar-collapsed";
const THEME_STORAGE_KEY = "pcic-theme";

const memberNav: NavItem[] = [
  { href: "/", label: "Home", icon: "journey" },
  { href: "/tracks", label: "Tracks", icon: "tracks" },
  { href: "/work", label: "Work", icon: "work" },
  { href: "/ranks", label: "Ranks", icon: "ranks" },
  { href: "/people", label: "People", icon: "people" },
];

const mentorNav: NavItem[] = [
  { href: "/", label: "Home", icon: "journey" },
  { href: "/reviews", label: "Reviews", icon: "review" },
  { href: "/mentees", label: "Mentees", icon: "people" },
  { href: "/studio", label: "Studio", icon: "studio" },
  { href: "/mentor/tracks", label: "My tracks", icon: "tracks" },
  { href: "/tracks", label: "Tracks", icon: "tracks" },
];

function AppShell({
  children,
  name,
  role = "member",
  pathname = "/",
  domain,
  collapsed,
  onCollapsedChange,
  isAuthenticated,
  onSignOut,
  avatarUrl,
  logoSrc = "/pcic-logo.png",
}: {
  children: ReactNode;
  name?: string;
  role?: "member" | "mentor" | "new";
  pathname?: string;
  domain?: string;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  isAuthenticated?: boolean;
  onSignOut?: () => void;
  avatarUrl?: string;
  logoSrc?: string;
}) {
  const [logoError, setLogoError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const isControlled = collapsed !== undefined;
  const isCollapsed = collapsed ?? internalCollapsed;

  const displayName =
    typeof name === "string" && name.trim()
      ? name.trim()
      : role === "mentor"
        ? "Mentor"
        : "Student";

  const roleLabel = isAuthenticated === false ? "Guest" : role === "mentor" ? "Mentor" : "Member";

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl]);

  useEffect(() => {
    function syncTheme() {
      try {
        const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
        const attr = document.documentElement.getAttribute("data-theme");
        const dark = saved === "dark" || attr === "dark";
        setIsDark(dark);
        document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      } catch {
        setIsDark(false);
      }
    }

    syncTheme();
    window.addEventListener("pcic-theme-updated", syncTheme);
    window.addEventListener("storage", syncTheme);
    return () => {
      window.removeEventListener("pcic-theme-updated", syncTheme);
      window.removeEventListener("storage", syncTheme);
    };
  }, []);

  useEffect(() => {
    if (isControlled) {
      setStorageReady(true);
      return;
    }

    try {
      const savedState = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      setInternalCollapsed(savedState === "true");
    } catch {
      setInternalCollapsed(false);
    }

    setStorageReady(true);
  }, [isControlled]);

  useEffect(() => {
    if (!isControlled && storageReady) {
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
      } catch {
        // Browser storage may be unavailable.
      }
    }
  }, [isControlled, isCollapsed, storageReady]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const toggleSidebar = () => {
    const nextState = !isCollapsed;

    if (!isControlled) {
      setInternalCollapsed(nextState);
    }

    onCollapsedChange?.(nextState);
  };

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    const nextTheme = nextDark ? "dark" : "light";
    setIsDark(nextDark);
    document.documentElement.setAttribute("data-theme", nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      window.dispatchEvent(new Event("pcic-theme-updated"));
    } catch {
      // Browser storage may be unavailable.
    }
  };

  const items =
    role === "mentor"
      ? mentorNav
      : role === "new"
        ? memberNav.filter((item) => item.label !== "People")
        : memberNav;

  void domain;

  return (
    <div
      className={cn(
        "grid min-h-screen transition-[grid-template-columns] duration-200 [grid-template-columns:252px_minmax(0,1fr)] max-[860px]:block",
        isCollapsed && "[grid-template-columns:76px_minmax(0,1fr)]",
      )}
    >
      <aside
        className={cn(
          "sticky top-0 z-20 flex h-screen flex-col gap-6 overflow-x-hidden overflow-y-auto border-r border-border bg-card py-6 transition-[padding] duration-200",
          isCollapsed ? "px-2" : "px-4",
          "max-[860px]:fixed max-[860px]:inset-x-0 max-[860px]:bottom-0 max-[860px]:top-auto max-[860px]:h-[68px] max-[860px]:w-full max-[860px]:flex-row max-[860px]:items-center max-[860px]:justify-around max-[860px]:overflow-hidden max-[860px]:border-r-0 max-[860px]:border-t max-[860px]:bg-card/95 max-[860px]:px-1.5 max-[860px]:py-1 max-[860px]:backdrop-blur-sm",
        )}
      >
        <div
          className={cn(
            "flex min-h-11 items-center gap-2 max-[860px]:hidden",
            isCollapsed ? "justify-center" : "justify-between",
          )}
        >
          {!isCollapsed && (
            <a
              href="/"
              className="flex min-w-0 items-center gap-3 font-heading text-[1.3rem] font-semibold"
            >
              <span className="grid size-11 flex-none place-items-center overflow-hidden rounded-[12px] bg-hero text-xl text-white">
                {logoSrc && !logoError ? (
                  <img
                    src={logoSrc}
                    alt="PCIC logo"
                    onError={() => setLogoError(true)}
                    className="size-full object-contain px-1.5 py-1"
                  />
                ) : (
                  "P"
                )}
              </span>

              <span className="min-w-0">
                <strong className="block">PCIC</strong>
                <small className="mt-1 block whitespace-nowrap font-mono text-[0.62rem] uppercase tracking-[.06em] text-muted-foreground">
                  Developer Companion
                </small>
              </span>
            </a>
          )}

          <button
            type="button"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed}
            aria-controls="pcic-main-navigation"
            onClick={toggleSidebar}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="grid size-9 flex-none place-items-center rounded-[10px] border border-border bg-transparent text-lg font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-[3px] focus-visible:ring-offset-background"
          >
            {isCollapsed ? "›" : "‹"}
          </button>
        </div>

        <div className="min-w-0 max-[860px]:w-full">
          <div id="pcic-main-navigation" className="max-[860px]:hidden">
            <SidebarNav items={items} pathname={pathname} collapsed={isCollapsed} />
          </div>

          <nav
            aria-label="Main"
            className="hidden max-[860px]:flex max-[860px]:w-full max-[860px]:items-center max-[860px]:justify-between max-[860px]:gap-0.5"
          >
            {items.map((item) => (
              <a
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                aria-label={item.label}
                className="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-1 text-[0.65rem] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground aria-[current=page]:bg-primary/12 aria-[current=page]:font-semibold aria-[current=page]:text-primary"
              >
                <Icon name={item.icon} className="size-4" />
                <span className="leading-none">{item.label}</span>
              </a>
            ))}
          </nav>
        </div>
      </aside>

      <main className="min-w-0 w-full max-w-none px-5 pb-[72px] pt-4 sm:px-7 sm:pt-5 lg:px-10 max-[860px]:pb-24">
        <header className="mb-5 flex items-center justify-between gap-3 max-[860px]:border-b max-[860px]:border-border/70 max-[860px]:pb-3">
          <a
            href="/"
            className="hidden items-center gap-2.5 font-heading text-base font-semibold max-[860px]:flex"
          >
            <span className="grid size-8 flex-none place-items-center overflow-hidden rounded-[9px] bg-hero text-white">
              {logoSrc && !logoError ? (
                <img
                  src={logoSrc}
                  alt="PCIC logo"
                  onError={() => setLogoError(true)}
                  className="size-full object-contain px-1 py-0.5"
                />
              ) : (
                "P"
              )}
            </span>
            <span>PCIC</span>
          </a>

          <div ref={profileMenuRef} className="relative ml-auto">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label="Account menu"
              onClick={() => setProfileMenuOpen((open) => !open)}
              title={displayName}
              className={cn(
                "grid size-10 place-items-center overflow-hidden rounded-full border border-border bg-card text-primary shadow-xs transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                pathname === "/profile" && "border-primary ring-2 ring-primary/25",
              )}
            >
              {avatarUrl && !avatarError ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  onError={() => setAvatarError(true)}
                  className="size-full object-cover"
                />
              ) : (
                <Icon name="profile" className="size-5" />
              )}
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                aria-label="Account options"
                className="absolute right-0 top-12 z-30 w-60 rounded-[14px] border border-border bg-card p-1.5 shadow-lg"
              >
                <div className="border-b border-border/70 px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{roleLabel}</p>
                </div>

                <div className="mt-1 flex flex-col gap-0.5">
                  <a
                    href="/profile"
                    role="menuitem"
                    aria-current={pathname === "/profile" ? "page" : undefined}
                    onClick={() => setProfileMenuOpen(false)}
                    className={cn(
                      "flex min-h-10 items-center gap-2.5 rounded-[9px] px-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary",
                      pathname === "/profile" && "bg-primary/10 text-primary",
                    )}
                  >
                    <Icon name="profile" className="size-4 text-primary" />
                    <span>Profile</span>
                  </a>

                  {isAuthenticated === false ? (
                    <a
                      href="/login"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex min-h-10 items-center gap-2.5 rounded-[9px] px-3 text-sm font-semibold text-primary transition-colors hover:bg-secondary"
                    >
                      <Icon name="logout" className="size-4 rotate-180" />
                      <span>Log in</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        if (onSignOut) {
                          onSignOut();
                        } else {
                          window.location.href = "/login";
                        }
                      }}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-[9px] px-3 text-left text-sm font-semibold text-primary transition-colors hover:bg-secondary"
                    >
                      <Icon name="logout" className="size-4" />
                      <span>Log out</span>
                    </button>
                  )}

                  <div className="my-1 border-t border-border/70" />

                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={isDark}
                    onClick={handleToggleTheme}
                    className="flex min-h-10 w-full items-center justify-between gap-2.5 rounded-[9px] px-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="text-sm leading-none">{isDark ? "🌙" : "☀️"}</span>
                      <span>Dark mode</span>
                    </span>

                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
                        isDark ? "border-primary bg-primary" : "border-border bg-muted",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block size-3.5 rounded-full bg-background shadow-xs transition-transform",
                          isDark ? "translate-x-4" : "translate-x-0.5",
                        )}
                      />
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}

export { AppShell };
