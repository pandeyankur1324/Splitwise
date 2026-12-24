import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(toCsv([["a,b", 'say "hi"', "x\ny"]])).toBe('"a,b","say ""hi""","x\ny"\r\n');
  });

  it("neutralises spreadsheet formulas", () => {
    expect(toCsv([["=SUM(A1)", "+1", "-1", "@cmd", "ok"]])).toBe("'=SUM(A1),'+1,'-1,'@cmd,ok\r\n");
  });

  it("joins rows with CRLF", () => {
    expect(toCsv([["a"], ["b"]])).toBe("a\r\nb\r\n");
  });
});
