"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckSquare, ChevronRight, Home, Menu, Moon, Palette, Search, Settings, Sun, Users, Waypoints, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { isTaskOverdue, needsYou } from "@/lib/selectors";
import { Avatar, ProjectIcon, cx } from "./ui";

const ShellCtx = createContext<{ openNav: () => void; openSearch: () => void }>({ openNav: () => {}, openSearch: () => {} });

export function AppShell({ children }: { children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setNavOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <ShellCtx.Provider value={{ openNav: () => setNavOpen(true), openSearch: () => setSearchOpen(true) }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-bg focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-line bg-side lg:block">
          <Sidebar onSearch={() => setSearchOpen(true)} />
        </aside>
        {/* Mobile drawer */}
        {navOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button aria-label="Close menu" className="absolute inset-0 bg-overlay" onClick={() => setNavOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-side shadow-pop">
              <Sidebar onSearch={() => setSearchOpen(true)} onClose={() => setNavOpen(false)} />
            </aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
      {searchOpen && <CommandPalette onClose={() => setSearchOpen(false)} />}
      <Toasts />
    </ShellCtx.Provider>
  );
}

function NavLink({ href, icon, children, badge, exact }: { href: string; icon: ReactNode; children: ReactNode; badge?: ReactNode; exact?: boolean }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex min-h-[30px] items-center gap-2.5 rounded-md px-2.5 text-sm",
        active ? "bg-active font-medium text-text" : "text-muted hover:bg-hover hover:text-text",
      )}
    >
      <span className="flex w-4 shrink-0 justify-center">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {badge}
    </Link>
  );
}

function Sidebar({ onSearch, onClose }: { onSearch: () => void; onClose?: () => void }) {
  const { state } = useStore();
  const { resolved, setPref } = useTheme();
  const me = state.users.find((u) => u.id === state.currentUserId)!;
  const needs = useMemo(() => needsYou(state, me.id).length, [state, me.id]);
  const overdueTasks = state.tasks.filter((t) => t.assigneeId === me.id && isTaskOverdue(t)).length;

  return (
    <nav aria-label="Main" className="flex h-full flex-col gap-0.5 overflow-y-auto px-2 pb-3 pt-2.5">
      <div className="flex items-center gap-2.5 px-2.5 pb-3 pt-1.5">
        <span className="flex size-[22px] items-center justify-center rounded-[5px] bg-text text-xs font-bold text-bg">O</span>
        <span className="flex-1 text-sm font-semibold">Obelion PMO</span>
        {onClose && (
          <button aria-label="Close menu" onClick={onClose} className="rounded p-1 text-muted hover:bg-hover">
            <X size={16} />
          </button>
        )}
      </div>
      <button type="button" onClick={onSearch} className="flex min-h-[30px] items-center gap-2.5 rounded-md px-2.5 text-left text-sm text-muted hover:bg-hover hover:text-text">
        <Search size={16} aria-hidden="true" />
        <span className="flex-1">Search</span>
        <kbd className="font-sans text-[11px] text-faint">⌘K</kbd>
      </button>
      <NavLink href="/" exact icon={<Home size={16} />} badge={needs > 0 && <span className="rounded-full bg-tone-red-bg px-1.5 text-[11px] font-semibold text-tone-red">{needs}</span>}>
        Home
      </NavLink>
      <NavLink href="/tasks" icon={<CheckSquare size={16} />} badge={overdueTasks > 0 && <span className="text-[11px] text-faint">{overdueTasks}</span>}>
        My tasks
      </NavLink>
      <NavLink href="/roadmap" icon={<Waypoints size={16} />}>
        Roadmap
      </NavLink>
      <NavLink href="/clients" icon={<Users size={16} />}>
        Clients
      </NavLink>

      <div className="px-2.5 pb-1.5 pt-5 text-xs font-medium text-muted">Projects</div>
      {state.projects.map((p) => (
        <NavLink key={p.id} href={`/projects/${p.id}`} icon={<ProjectIcon letter={p.letter} tone={p.tone} />}>
          {p.name}
        </NavLink>
      ))}

      <div className="min-h-6 flex-1" />
      <NavLink href="/design-system" icon={<Palette size={16} />}>
        Design system
      </NavLink>
      <NavLink href="/settings" icon={<Settings size={16} />}>
        Settings
      </NavLink>
      <button
        type="button"
        onClick={() => setPref(resolved === "dark" ? "light" : "dark")}
        className="flex min-h-[30px] items-center gap-2.5 rounded-md px-2.5 text-left text-sm text-muted hover:bg-hover hover:text-text"
      >
        {resolved === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
        {resolved === "dark" ? "Light mode" : "Dark mode"}
      </button>
      <div className="mt-1.5 flex items-center gap-2.5 border-t border-line px-2.5 pt-2.5">
        <Avatar name={me.name} tone={me.tone} size={28} />
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium">{me.name}</div>
          <div className="truncate text-xs text-muted">{me.email}</div>
        </div>
      </div>
    </nav>
  );
}

/** Top bar + centred content column. Every page renders inside one. */
export function Page({
  crumbs,
  actions,
  children,
  width = "default",
}: {
  crumbs: { label: string; href?: string }[];
  actions?: ReactNode;
  children: ReactNode;
  width?: "default" | "wide";
}) {
  const { openNav } = useContext(ShellCtx);
  return (
    <>
      <header className="sticky top-0 z-20 flex min-h-12 items-center gap-2 bg-bg/90 px-3 py-2 backdrop-blur sm:px-5">
        <button type="button" aria-label="Open menu" onClick={openNav} className="rounded p-1.5 text-muted hover:bg-hover lg:hidden">
          <Menu size={18} />
        </button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 text-sm text-muted">
          {crumbs.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronRight size={14} className="shrink-0 text-faint" aria-hidden="true" />}
              {c.href ? (
                <Link href={c.href} className="truncate rounded px-1 hover:bg-hover hover:text-text">
                  {c.label}
                </Link>
              ) : (
                <span className="truncate px-1 text-text">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <main id="main" className={cx("mx-auto flex w-full flex-col gap-8 px-5 pb-20 pt-6 sm:px-12 sm:pt-8", width === "wide" ? "max-w-[1200px]" : "max-w-[1040px]")}>
        {children}
      </main>
    </>
  );
}

/* ── ⌘K search ─────────────────────────────────── */

function CommandPalette({ onClose }: { onClose: () => void }) {
  const { state } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);

  const results = useMemo(() => {
    const all = [
      { group: "Pages", label: "Home", href: "/" },
      { group: "Pages", label: "My tasks", href: "/tasks" },
      { group: "Pages", label: "Roadmap", href: "/roadmap" },
      { group: "Pages", label: "Clients", href: "/clients" },
      { group: "Pages", label: "Settings", href: "/settings" },
      { group: "Pages", label: "Design system", href: "/design-system" },
      ...state.projects.map((p) => ({ group: "Projects", label: p.name, href: `/projects/${p.id}` })),
      ...state.items.map((i) => ({
        group: "Backlog items",
        label: `${i.code} ${i.title}`,
        href: `/projects/${i.projectId}?tab=backlog&item=${i.id}`,
      })),
      ...state.tasks.map((t) => ({ group: "Tasks", label: t.title, href: "/tasks" })),
      ...state.clients.map((c) => ({ group: "Clients", label: c.name, href: `/clients/${c.id}` })),
    ];
    const needle = q.trim().toLowerCase();
    return (needle ? all.filter((r) => r.label.toLowerCase().includes(needle)) : all.slice(0, 12)).slice(0, 30);
  }, [q, state]);

  const go = (href: string) => {
    router.push(href);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
      <button aria-label="Close search" className="absolute inset-0 bg-overlay" onClick={onClose} />
      <div className="relative w-full max-w-[600px] overflow-hidden rounded-xl border border-line bg-bg shadow-pop">
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={16} className="text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(results.length - 1, s + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(0, s - 1));
              }
              if (e.key === "Enter" && results[sel]) go(results[sel].href);
            }}
            placeholder="Search projects, items, tasks, clients…"
            aria-label="Search"
            className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
          />
          <kbd className="text-[11px] text-faint">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1.5" role="listbox" aria-label="Results">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No matches for “{q}”</li>}
          {results.map((r, i) => (
            <li key={r.group + r.label + i} role="option" aria-selected={i === sel}>
              <button
                type="button"
                onMouseEnter={() => setSel(i)}
                onClick={() => go(r.href)}
                className={cx("flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm", i === sel && "bg-hover")}
              >
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="text-xs text-faint">{r.group}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Toasts() {
  const { toasts } = useStore();
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="rounded-lg bg-text px-4 py-2.5 text-sm text-bg shadow-pop">
          {t.text}
        </div>
      ))}
    </div>
  );
}
