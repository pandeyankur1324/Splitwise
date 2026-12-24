import { describe, expect, it } from "vitest";
import { resolvePerson, resolveParticipants } from "./resolve";

const people = [
  { userId: "u1", name: "Ankur Pandey" },
  { userId: "u2", name: "Nikhil Sharma" },
  { userId: "u3", name: "Rithik Rao" },
  { userId: "u4", name: "Rahul Jain" },
  { userId: "u5", name: "Rahul Verma" },
];

describe("resolvePerson", () => {
  it("matches by first name, case-insensitive", () => {
    expect(resolvePerson("nikhil", people, "u1")).toBe("u2");
    expect(resolvePerson("RITHIK", people, "u1")).toBe("u3");
  });

  it("maps self words to me", () => {
    expect(resolvePerson("me", people, "u1")).toBe("u1");
    expect(resolvePerson("mai", people, "u1")).toBe("u1");
  });

  it("returns null for ambiguous or unknown names", () => {
    expect(resolvePerson("rahul", people, "u1")).toBeNull();
    expect(resolvePerson("zed", people, "u1")).toBeNull();
  });

  it("falls back to unique prefix", () => {
    expect(resolvePerson("nik", people, "u1")).toBe("u2");
  });
});

describe("resolveParticipants", () => {
  it("'all' selects everyone", () => {
    expect(resolveParticipants("all", people, "u1").userIds).toHaveLength(5);
  });

  it("dedupes and reports unresolved", () => {
    const r = resolveParticipants(["Ankur", "nikhil", "nikhil", "rahul"], people, "u1");
    expect(r.userIds).toEqual(["u1", "u2"]);
    expect(r.unresolved).toEqual(["rahul"]);
  });
});
