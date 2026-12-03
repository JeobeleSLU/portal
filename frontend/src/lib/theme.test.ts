import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyTheme,
  DEFAULT_THEME,
  getStoredTheme,
  isTheme,
  nextTheme,
  resolveTheme,
  setStoredTheme,
  THEME_BOOT_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";

/**
 * These specs cover the pure pieces of the theme module. A minimal fake
 * `window.localStorage` is installed where needed because the Vitest suite runs
 * in the `node` environment (see vitest.config.ts) — no jsdom by default.
 */
function stubStorage(initial?: Record<string, string>) {
  const store = new Map(Object.entries(initial ?? {}));
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
  vi.stubGlobal("window", { localStorage });
  return { store, localStorage };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isTheme", () => {
  it("accepts the two supported themes", () => {
    expect(isTheme("light")).toBe(true);
    expect(isTheme("dark")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isTheme("Dark")).toBe(false);
    expect(isTheme("")).toBe(false);
    expect(isTheme(null)).toBe(false);
    expect(isTheme(undefined)).toBe(false);
    expect(isTheme(1)).toBe(false);
  });
});

describe("resolveTheme", () => {
  it("returns a valid stored theme unchanged", () => {
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("dark")).toBe("dark");
  });

  it("falls back to the default for missing or corrupt values", () => {
    expect(resolveTheme(null)).toBe(DEFAULT_THEME);
    expect(resolveTheme(undefined)).toBe(DEFAULT_THEME);
    expect(resolveTheme("solarized")).toBe(DEFAULT_THEME);
    // A value written by a JSON-based build must not be trusted either.
    expect(resolveTheme(JSON.stringify("light"))).toBe(DEFAULT_THEME);
  });
});

describe("nextTheme", () => {
  it("flips in both directions", () => {
    expect(nextTheme("dark")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme(nextTheme("dark"))).toBe("dark");
  });
});

describe("getStoredTheme", () => {
  it("reads the persisted value", () => {
    stubStorage({ [THEME_STORAGE_KEY]: "light" });
    expect(getStoredTheme()).toBe("light");
  });

  it("uses the default when nothing is stored", () => {
    stubStorage();
    expect(getStoredTheme()).toBe(DEFAULT_THEME);
  });

  it("uses the default when localStorage throws", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("SecurityError: storage disabled");
      },
    });
    expect(getStoredTheme()).toBe(DEFAULT_THEME);
  });
});

describe("setStoredTheme", () => {
  it("writes the theme under the documented key", () => {
    const { store } = stubStorage();
    setStoredTheme("light");
    expect(store.get(THEME_STORAGE_KEY)).toBe("light");
  });

  it("swallows quota errors so the toggle keeps working", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      },
    });
    expect(() => setStoredTheme("dark")).not.toThrow();
  });
});

describe("applyTheme", () => {
  it("adds and removes the dark class and mirrors color-scheme", () => {
    const root = { classList: { toggle: vi.fn() }, style: {} as CSSStyleDeclaration };

    applyTheme("light", root as unknown as HTMLElement);
    expect(root.classList.toggle).toHaveBeenCalledWith("dark", false);
    expect(root.style.colorScheme).toBe("light");

    applyTheme("dark", root as unknown as HTMLElement);
    expect(root.classList.toggle).toHaveBeenCalledWith("dark", true);
    expect(root.style.colorScheme).toBe("dark");
  });
});

describe("THEME_BOOT_SCRIPT", () => {
  it("references the storage key and defaults to dark", () => {
    expect(THEME_BOOT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_BOOT_SCRIPT).toContain('"dark"');
  });

  it("only adds the dark class for the dark theme", () => {
    expect(THEME_BOOT_SCRIPT).toContain('classList.add("dark")');
    expect(THEME_BOOT_SCRIPT).toContain('classList.remove("dark")');
  });

  it("guards against a missing or throwing localStorage", () => {
    expect(THEME_BOOT_SCRIPT).toContain("try{");
    expect(THEME_BOOT_SCRIPT).toContain("catch(e)");
  });
});
