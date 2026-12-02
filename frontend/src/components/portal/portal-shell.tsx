"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, RefreshCw } from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useSync } from "@/lib/useSync";
import type { MeResponse } from "@/types/api";
import { MobileNav } from "./mobile-nav";
import { NavList } from "./nav-list";
import { SignOutButton } from "./sign-out-button";
import { SluMark } from "./slu-mark";
import { findModule } from "./modules";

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
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { sync, syncing, error: syncError } = useSync();

  const currentModule = findModule(pathname);
  const semesterLabel = me.semesterLabel ?? "Current semester";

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
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-outline-variant bg-surface-container-lowest transition-[width] duration-200 lg:flex",
          collapsed ? "w-[4.5rem]" : "w-64"
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-outline-variant",
            collapsed ? "justify-center px-2" : "justify-between px-space-sm"
          )}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-space-sm rounded-sm focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none"
          >
            <SluMark className="size-9 shrink-0 text-primary" />
            {!collapsed && (
              <span className="flex flex-col leading-tight">
                <span className="font-display text-headline-sm text-primary">SLU Portal</span>
                <span className="text-label-sm tracking-wide text-secondary uppercase">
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
          <div className="flex justify-center border-b border-outline-variant py-2">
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

        <div
          className={cn(
            "border-b border-outline-variant",
            collapsed ? "px-2 py-2" : "px-space-sm py-space-sm"
          )}
        >
          {collapsed ? (
            <span
              className="mx-auto block size-2 rounded-full bg-tertiary"
              title={semesterLabel}
              aria-hidden="true"
            />
          ) : (
            <>
              <p className="text-label-sm font-medium tracking-wider text-secondary uppercase">
                Semester
              </p>
              <p className="mt-0.5 font-mono text-data-tabular text-on-surface">{semesterLabel}</p>
            </>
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
              <div className="min-w-0">
                <p className="truncate text-label-sm tracking-wider text-secondary uppercase">
                  {currentModule?.description ?? "Saint Louis University"}
                </p>
                <p className="truncate font-display text-headline-sm text-on-surface">
                  {currentModule?.label ?? "Portal"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-space-sm">
              <span className="hidden items-center gap-1.5 rounded-full border border-outline-variant bg-secondary-container px-2.5 py-1 font-mono text-data-code text-on-secondary-container md:inline-flex">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-tertiary-container" />
                {semesterLabel}
              </span>

              <Button
                variant="secondary"
                size="sm"
                loading={syncing}
                onClick={() => void sync()}
                leftIcon={<RefreshCw aria-hidden="true" className="size-4" />}
              >
                {syncing ? "Syncing" : "Sync"}
              </Button>

              <details className="group relative">
                <summary className="flex cursor-pointer list-none items-center gap-space-sm rounded-sm px-1.5 py-1 hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  <span
                    aria-hidden="true"
                    className="flex size-8 items-center justify-center rounded-full bg-primary font-mono text-data-tabular font-semibold text-on-primary"
                  >
                    {initialsOf(me.name)}
                  </span>
                  <span className="hidden min-w-0 flex-col text-left sm:flex">
                    <span className="max-w-[12rem] truncate text-label-md font-medium text-on-surface">
                      {me.name}
                    </span>
                    <span className="font-mono text-data-code text-secondary">{me.idNumber}</span>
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
