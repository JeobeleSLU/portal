import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  clientApi,
  clientFetch,
  isModuleDisabled,
  isUnauthorized,
  parseResponse,
} from "./api";

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

describe("parseResponse", () => {
  it("resolves with the parsed body on success", async () => {
    await expect(parseResponse<{ data: number }>(jsonResponse({ data: 1 }))).resolves.toEqual({
      data: 1,
    });
  });

  it("resolves undefined for 204 No Content", async () => {
    await expect(parseResponse(new Response(null, { status: 204 }))).resolves.toBeUndefined();
  });

  it("throws ApiError carrying the RFC 7807 problem on failure", async () => {
    const problem = {
      type: "LEGACY_SESSION_EXPIRED",
      title: "Session expired",
      status: 401,
      detail: "Please sign in again",
    };
    const response = new Response(JSON.stringify(problem), {
      status: 401,
      headers: { "Content-Type": "application/problem+json" },
    });

    const error = (await parseResponse(response).catch((caught: unknown) => caught)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(error.message).toBe("Please sign in again");
    expect(error.problem?.type).toBe("LEGACY_SESSION_EXPIRED");
  });

  it("falls back to statusText when the error body is not JSON", async () => {
    const response = new Response("<html>boom</html>", {
      status: 502,
      statusText: "Bad Gateway",
    });

    const error = (await parseResponse(response).catch((caught: unknown) => caught)) as ApiError;

    expect(error.status).toBe(502);
    expect(error.message).toBe("Bad Gateway");
  });
});

describe("isUnauthorized", () => {
  it("is true only for a 401 ApiError", () => {
    expect(isUnauthorized(new ApiError(401, "nope", null))).toBe(true);
  });

  it("is false for other statuses and for non-ApiError values", () => {
    expect(isUnauthorized(new ApiError(403, "nope", null))).toBe(false);
    expect(isUnauthorized(new Error("nope"))).toBe(false);
    expect(isUnauthorized(null)).toBe(false);
    expect(isUnauthorized(undefined)).toBe(false);
  });
});

describe("isModuleDisabled", () => {
  it("is true for a 501 ApiError", () => {
    expect(isModuleDisabled(new ApiError(501, "not available", null))).toBe(true);
  });

  it("is true for the ModuleDisabledError sentinel", () => {
    const sentinel = new Error("disabled");
    sentinel.name = "ModuleDisabledError";
    expect(isModuleDisabled(sentinel)).toBe(true);
  });

  it("is false for unrelated failures", () => {
    expect(isModuleDisabled(new ApiError(500, "boom", null))).toBe(false);
    expect(isModuleDisabled("nope")).toBe(false);
  });
});

describe("clientFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("prefixes the rewritten /api path and sends credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { idNumber: "0000-00001" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(clientFetch("/me")).resolves.toEqual({ data: { idNumber: "0000-00001" } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/me");
    expect(init.credentials).toBe("include");
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
  });

  it("leaves the caller's own headers intact", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: null }));
    vi.stubGlobal("fetch", fetchMock);

    await clientFetch("/me", { headers: { "X-Trace": "abc" } });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("X-Trace")).toBe("abc");
  });
});

describe("clientApi", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("get() delegates to clientFetch with the GET method", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await clientApi.get("/grades");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/grades");
    expect(init.method).toBe("GET");
  });

  it("post() serialises the body as JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: {} }));
    vi.stubGlobal("fetch", fetchMock);

    await clientApi.post("/sync", { module: "grades" });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/sync");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ module: "grades" }));
  });

  it("delete() sends DELETE without a body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: {} }));
    vi.stubGlobal("fetch", fetchMock);

    await clientApi.delete("/auth/logout");

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/auth/logout");
    expect(init.method).toBe("DELETE");
    expect(init.body).toBeUndefined();
  });
});
