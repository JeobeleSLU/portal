import { describe, expect, it } from "vitest";
import { findModule, PORTAL_MODULES } from "./modules";

describe("PORTAL_MODULES", () => {
  it("registers exactly the seven legacy portal modules", () => {
    expect(PORTAL_MODULES).toHaveLength(7);
    expect(PORTAL_MODULES.map((portalModule) => portalModule.capability)).toEqual([
      "dashboard",
      "grades",
      "attendance",
      "transcript",
      "curriculum",
      "schedule",
      "soa",
    ]);
  });

  it("maps each module to a distinct href", () => {
    const hrefs = PORTAL_MODULES.map((portalModule) => portalModule.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("no longer flags any module as coming soon — schedule and soa are implemented", () => {
    const comingSoon = PORTAL_MODULES.filter((portalModule) => portalModule.comingSoon);
    expect(comingSoon.map((portalModule) => portalModule.capability)).toEqual([]);
  });

  it("gives every module the metadata the sidebar and page titles need", () => {
    for (const portalModule of PORTAL_MODULES) {
      expect(portalModule.href.startsWith("/")).toBe(true);
      expect(portalModule.label.length).toBeGreaterThan(0);
      expect(portalModule.shortLabel.length).toBeGreaterThan(0);
      expect(portalModule.description.length).toBeGreaterThan(0);
      expect(portalModule.icon).toBeDefined();
    }
  });
});

describe("findModule", () => {
  it("resolves an exact route", () => {
    expect(findModule("/grades")?.capability).toBe("grades");
  });

  it("resolves a nested route to its owning module", () => {
    expect(findModule("/grades/2026-first-semester")?.capability).toBe("grades");
    expect(findModule("/soa/ledger/1")?.capability).toBe("soa");
  });

  it("returns undefined for routes outside the registry", () => {
    expect(findModule("/")).toBeUndefined();
    expect(findModule("/settings")).toBeUndefined();
    expect(findModule("/grade")).toBeUndefined();
  });
});
