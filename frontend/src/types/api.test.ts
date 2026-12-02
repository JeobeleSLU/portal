import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import {
  hasCapability,
  isProblemDetailError,
  isProblemType,
  toProblemDetail,
  type MeResponse,
} from "./api";

describe("toProblemDetail", () => {
  it("returns null when the body is not an object", () => {
    expect(toProblemDetail(null)).toBeNull();
    expect(toProblemDetail(undefined)).toBeNull();
    expect(toProblemDetail("boom")).toBeNull();
    expect(toProblemDetail(401)).toBeNull();
  });

  it("maps a complete RFC 7807 body", () => {
    const problem = toProblemDetail({
      type: "UPSTREAM_UNAVAILABLE",
      title: "Legacy portal unreachable",
      status: 502,
      detail: "Timed out after 10000 ms",
      instance: "/api/sync",
      timestamp: "2026-12-02T13:00:00Z",
      path: "/api/sync",
    });

    expect(problem).toEqual({
      type: "UPSTREAM_UNAVAILABLE",
      title: "Legacy portal unreachable",
      status: 502,
      detail: "Timed out after 10000 ms",
      instance: "/api/sync",
      timestamp: "2026-12-02T13:00:00Z",
      path: "/api/sync",
    });
  });

  it("fills in defaults for a sparse body", () => {
    expect(toProblemDetail({})).toEqual({
      type: "UNKNOWN",
      title: "Request failed",
      status: 0,
      detail: "",
      instance: undefined,
      timestamp: undefined,
      path: undefined,
    });
  });

  it("falls back to the title when detail is absent", () => {
    expect(toProblemDetail({ title: "Session expired" })?.detail).toBe("Session expired");
  });

  it("keeps only string-valued field errors", () => {
    const problem = toProblemDetail({
      type: "VALIDATION_ERROR",
      status: 400,
      fieldErrors: { idNumber: "must be 0000-00000", retries: 3, blank: null },
    });

    expect(problem?.fieldErrors).toEqual({ idNumber: "must be 0000-00000" });
  });

  it("omits fieldErrors entirely when the key is absent", () => {
    expect(toProblemDetail({ status: 500 })).not.toHaveProperty("fieldErrors");
  });
});

describe("isProblemDetailError", () => {
  it("recognises ApiError", () => {
    expect(isProblemDetailError(new ApiError(401, "nope", null))).toBe(true);
  });

  it("rejects plain errors and non-errors", () => {
    expect(isProblemDetailError(new Error("nope"))).toBe(false);
    expect(isProblemDetailError({ status: 401, body: {} })).toBe(false);
    expect(isProblemDetailError(null)).toBe(false);
  });
});

describe("isProblemType", () => {
  it("matches on the RFC 7807 type", () => {
    const error = new ApiError(401, "expired", {
      type: "LEGACY_SESSION_EXPIRED",
      title: "Session expired",
      status: 401,
      detail: "Sign in again",
    });

    expect(isProblemType(error, "LEGACY_SESSION_EXPIRED")).toBe(true);
    expect(isProblemType(error, "MODULE_NOT_AVAILABLE")).toBe(false);
  });
});

describe("hasCapability", () => {
  const me: MeResponse = {
    idNumber: "0000-00001",
    name: "DELA CRUZ, JUAN P.",
    program: "BSIT 4",
    semesterLabel: "FIRST SEMESTER, 2026-2027",
    capabilities: ["dashboard", "grades", "attendance"],
  };

  it("is true for capabilities the student has", () => {
    expect(hasCapability(me, "grades")).toBe(true);
  });

  it("is false for capabilities the student lacks", () => {
    expect(hasCapability(me, "soa")).toBe(false);
  });

  it("is false when there is no session", () => {
    expect(hasCapability(null, "grades")).toBe(false);
    expect(hasCapability(undefined, "grades")).toBe(false);
  });
});
