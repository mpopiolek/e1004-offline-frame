import { describe, expect, it } from "vitest";

describe("ramka product build flags", () => {
  it("exposes VITE_RAMKA_OFFLINE as a string", () => {
    expect(typeof import.meta.env.VITE_RAMKA_OFFLINE).toBe("string");
  });

  it("exposes VITE_RAMKA_LAN as a string", () => {
    expect(typeof import.meta.env.VITE_RAMKA_LAN).toBe("string");
  });
});