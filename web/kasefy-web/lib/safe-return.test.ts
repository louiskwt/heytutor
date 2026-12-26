import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./safe-return";

describe("safeReturnPath", () => {
  it("keeps same-site paths", () => {
    expect(safeReturnPath("/me")).toBe("/me");
    expect(safeReturnPath("/cases/S1000?save=1")).toBe("/cases/S1000?save=1");
  });

  it("rejects off-site and malformed values", () => {
    expect(safeReturnPath("https://evil.example")).toBe("/");
    expect(safeReturnPath("//evil.example")).toBe("/");
    expect(safeReturnPath("\\evil")).toBe("/");
    expect(safeReturnPath(null)).toBe("/");
  });
});
