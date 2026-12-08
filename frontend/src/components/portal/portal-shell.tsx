"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, RefreshCw, CalendarDays, Search } from "lucide-react";
import { Alert } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useSync } from "@/lib/useSync";
import type { MeResponse } from "@/types/api";
import { MobileNav } from "./mobile-nav";
import { NavList } from "./nav-list";
import { SignOutButton } from "./sign-out-button";
import { BrandCrest } from "./brand-crest";
import { ThemeToggle } from "./theme-toggle";
import { PORTAL_MODULES } from "./modules";

export interface PortalShellProps {
  me: MeResponse;
  children: ReactNode;
}

function initialsOf(name: string): string {
  const parts = name.replace(/,/g, " ").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const RAIL_TOGGLE_CLASSES =
  "rounded-sm p-1.5 text-on-surface-variant hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none";

/**
 * Frame for every authenticated page: collapsible sidebar, top bar with the
 * semester chip, sync trigger and user menu, and the `<main>` landmark.
 *
 * This is a Client Component by design — the auth check happens on the server
 * in `(portal)/layout.tsx`, which passes the verified `me` down as a prop.
 */
export function PortalShell({ me, children }: PortalShellProps) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { sync, syncing, error: syncError } = useSync();

  const semesterLabel = me.semesterLabel ?? "Current semester";

  const searchableModules = PORTAL_MODULES.filter((portalModule) =>
    me.capabilities.includes(portalModule.capability)
  );

  /**
   * The header search covers the module registry (the only searchable content
   * the client holds) and navigates to the first match, so the control is real
   * rather than decorative.
   */
  const onSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const needle = query.trim().toLowerCase();
    if (needle.length === 0) return;
    const match = searchableModules.find(
      (portalModule) =>
        portalModule.label.toLowerCase().includes(needle) ||
        portalModule.description.toLowerCase().includes(needle) ||
        portalModule.capability.includes(needle)
    );
    if (match) {
      setQuery("");
      router.push(match.href);
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-sm focus:bg-primary focus:px-space-md focus:py-space-sm focus:text-body-md focus:text-on-primary"
      >
        Skip to content
      </a>

      <aside
        aria-label="Sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col bg-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-[width] duration-200 lg:flex",
          collapsed ? "w-[4.5rem]" : "w-64"
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center",
            collapsed ? "justify-center px-2" : "justify-between px-space-lg"
          )}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-space-sm rounded-sm focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none"
          >
            <BrandCrest className="size-10" />
            {!collapsed && (
              <span className="flex flex-col leading-none">
                <span className="font-display text-headline-sm font-semibold tracking-tight text-primary">
                  Saint Louis University
                </span>
                <span className="mt-0.5 text-label-sm tracking-wider text-on-surface-variant uppercase">
                  Student Portal
                </span>
              </span>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              aria-expanded={!collapsed}
              className={RAIL_TOGGLE_CLASSES}
            >
              <PanelLeftClose aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center py-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              aria-expanded={!collapsed}
              className={RAIL_TOGGLE_CLASSES}
            >
              <PanelLeftOpen aria-hidden="true" className="size-5" />
            </button>
          </div>
        )}

        <div className={cn(collapsed ? "px-2 py-space-sm" : "px-space-lg py-space-sm")}>
          {collapsed ? (
            <span
              className="mx-auto block size-2 rounded-full bg-tertiary"
              title={semesterLabel}
              aria-hidden="true"
            />
          ) : (
            <div className="rounded-sm bg-surface-container-low px-space-md py-space-sm">
              <p className="text-label-sm font-medium tracking-wider text-on-surface-variant uppercase">
                Current Term
              </p>
              <p className="mt-space-xs">
                <span className="inline-block rounded-xs bg-surface-container-highest px-1 py-0.5 font-mono text-data-code font-semibold text-primary">
                  {semesterLabel}
                </span>
              </p>
            </div>
          )}
        </div>

        <NavList capabilities={me.capabilities} collapsed={collapsed} />

        <div className={cn("border-t border-outline-variant", collapsed ? "p-2" : "p-space-sm")}>
          <div className={cn("flex items-center gap-space-sm", collapsed && "justify-center")}>
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary-container font-mono text-data-tabular font-semibold text-primary"
            >
              {initialsOf(me.name)}
            </span>
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-label-md font-medium text-on-surface">
                  {me.name}
                </span>
                <span className="block truncate font-mono text-data-code text-secondary">
                  {me.idNumber}
                </span>
              </span>
            )}
          </div>
          {!collapsed && <SignOutButton fullWidth className="mt-space-sm justify-start" />}
        </div>
      </aside>

      <MobileNav
        capabilities={me.capabilities}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-[4.5rem]" : "lg:pl-64"
        )}
      >
        <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-space-sm px-gutter-mobile sm:px-gutter">
            <div className="flex min-w-0 items-center gap-space-sm">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                aria-expanded={mobileOpen}
                className="rounded-sm p-2 text-on-surface-variant hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none lg:hidden"
              >
                <Menu aria-hidden="true" className="size-5" />
              </button>
              <Link
                href="/dashboard"
                className="flex shrink-0 items-center gap-space-xs rounded-sm focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none"
              >
                <BrandCrest className="size-8" />
                <span className="hidden items-center gap-space-xs sm:flex">
                  <span className="font-display text-headline-sm font-semibold whitespace-nowrap text-on-surface">
                    Saint Louis University
                  </span>
                  <span aria-hidden="true" className="text-outline-variant">
                    —
                  </span>
                  <span className="text-body-md whitespace-nowrap text-secondary">Student Portal</span>
                </span>
              </Link>

              <span className="hidden items-center gap-1.5 rounded-sm bg-secondary-container px-space-sm py-1 text-on-secondary-container lg:inline-flex">
                <CalendarDays aria-hidden="true" className="size-[15px] text-primary" />
                <span className="text-label-sm font-medium whitespace-nowrap">{semesterLabel}</span>
              </span>

              <form
                role="search"
                onSubmit={onSearchSubmit}
                className="relative hidden max-w-md flex-1 sm:block"
              >
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-outline"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search modules, grades, schedule…"
                  aria-label="Search portal modules"
                  className="w-full rounded-sm bg-surface-container-low py-1.5 pr-space-md pl-9 text-body-sm text-on-surface transition-colors placeholder:text-outline focus:bg-surface-container-lowest focus:outline-none"
                />
              </form>
            </div>

            <div className="flex shrink-0 items-center gap-space-md">
              <ThemeToggle />

              <button
                type="button"
                onClick={() => void sync()}
                disabled={syncing}
                aria-label={syncing ? "Syncing portal data" : "Sync portal data"}
                title="Sync portal data"
                className="rounded-full p-2 text-secondary transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none disabled:cursor-wait disabled:opacity-60"
              >
                <RefreshCw aria-hidden="true" className={cn("size-[22px]", syncing && "animate-spin")} />
              </button>

              <span aria-hidden="true" className="hidden h-8 w-px bg-surface-container-high sm:block" />

              <details className="group relative">
                <summary className="flex cursor-pointer list-none items-center gap-space-sm rounded-sm px-1.5 py-1 hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  <span
                    aria-hidden="true"
                    className="flex size-8 items-center justify-center rounded-full bg-primary font-mono text-data-tabular font-semibold text-on-primary"
                  >
                    {initialsOf(me.name)}
                  </span>
                  <span className="hidden min-w-0 flex-col text-left sm:flex">
                    <span className="flex items-center gap-space-xs">
                      <span className="max-w-[12rem] truncate text-label-md font-medium text-on-surface">
                        {me.name}
                      </span>
                      {me.program && (
                        <span className="hidden rounded-sm bg-secondary-container px-1.5 py-0.5 text-label-sm font-semibold whitespace-nowrap text-on-secondary-container lg:inline-block">
                          {me.program}
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-data-code text-secondary">
                      ID: {me.idNumber}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 text-secondary transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-outline-variant bg-surface-container-lowest p-space-sm shadow-popover">
                  <p className="truncate text-label-md font-medium text-on-surface">{me.name}</p>
                  <p className="font-mono text-data-code text-secondary">{me.idNumber}</p>
                  {me.program && (
                    <p className="mt-space-xs text-body-sm text-on-surface-variant">{me.program}</p>
                  )}
                  <p className="mt-space-xs text-body-sm text-on-surface-variant">{semesterLabel}</p>
                  <div className="mt-space-sm border-t border-outline-variant pt-space-sm">
                    <SignOutButton fullWidth variant="destructive" />
                  </div>
                </div>
              </details>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="flex-1 px-gutter-mobile py-space-md sm:px-gutter sm:py-space-lg lg:px-margin"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-space-lg">
            {syncError && (
              <Alert variant="danger" title="Sync failed">
                {syncError}
              </Alert>
            )}
            {children}
          </div>
        </main>

        <footer className="border-t border-outline-variant bg-surface-container-lowest px-gutter-mobile py-space-sm sm:px-gutter">
          <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-1 text-body-sm text-on-surface-variant sm:flex-row sm:items-center">
            <span>Saint Louis University · Baguio City, Philippines</span>
            <span className="font-mono text-data-code text-outline">
              Read-only view of the legacy portal
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
