"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { PORTAL_MODULES } from "./modules";

export interface NavListProps {
  capabilities: string[];
  /** Collapsed desktop rail: icons only, label hidden but still announced. */
  collapsed?: boolean;
  /** Called after a link is followed (closes the mobile drawer). */
  onNavigate?: () => void;
  className?: string;
}

/**
 * Capability-driven navigation.
 *
 * - Only modules present in `capabilities` are linked.
 * - Feature-flagged modules stay reachable (their page renders the coming-soon
 *   state) and carry a "Soon" chip — no dead links.
 * - The active route is exposed with `aria-current="page"`.
 */
export function NavList({ capabilities, collapsed = false, onNavigate, className }: NavListProps) {
  const pathname = usePathname();

  const enabled = PORTAL_MODULES.filter(
    (portalModule) => !portalModule.comingSoon && capabilities.includes(portalModule.capability)
  );
  const soon = PORTAL_MODULES.filter(
    (portalModule) => portalModule.comingSoon || !capabilities.includes(portalModule.capability)
  );

  const renderLink = (portalModule: (typeof PORTAL_MODULES)[number], isSoon: boolean) => {
    const active =
      pathname === portalModule.href || pathname.startsWith(`${portalModule.href}/`);
    const Icon = portalModule.icon;

    return (
      <li key={portalModule.href}>
        <Link
          href={portalModule.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          title={collapsed ? portalModule.label : undefined}
          className={cn(
            "flex items-center gap-space-sm rounded-lg px-space-md py-space-sm text-label-md transition-colors",
            "focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none",
            collapsed && "justify-center",
            active
              ? "bg-surface-container-high font-semibold text-primary"
              : "font-medium text-on-surface-variant hover:bg-surface-container-high hover:text-primary",
            isSoon && !active && "text-secondary"
          )}
        >
          <Icon aria-hidden="true" className="size-[18px] shrink-0" />
          {!collapsed && (
            <span className="flex min-w-0 flex-1 items-center justify-between gap-space-xs">
              <span className="truncate">{portalModule.label}</span>
              {isSoon && (
                <Badge variant="warning" size="sm">
                  Soon
                </Badge>
              )}
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Portal sections" className={cn("flex-1 overflow-y-auto px-space-sm py-space-sm", className)}>
      {!collapsed && (
        <p className="px-space-md pb-space-xs text-label-sm font-semibold tracking-wider text-secondary uppercase">
          Academic Navigation
        </p>
      )}
      <ul className="flex flex-col gap-1">
        {enabled.map((portalModule) => renderLink(portalModule, false))}
      </ul>

      {soon.length > 0 && (
        <div className="mt-space-md border-t border-outline-variant pt-space-sm">
          {!collapsed && (
            <p className="px-space-md pb-1 text-label-sm font-medium tracking-wider text-secondary uppercase">
              Coming soon
            </p>
          )}
          <ul className="flex flex-col gap-1">
            {soon.map((portalModule) => renderLink(portalModule, true))}
          </ul>
        </div>
      )}
    </nav>
  );
}
