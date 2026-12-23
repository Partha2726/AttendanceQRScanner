import { describe, expect, it } from "vitest";
import { parseParticipants } from "./participants";
import { toCsv } from "./write";

describe("parseParticipants", () => {
  it("cleans names, registration numbers and emails", () => {
    const { rows, rejected } = parseParticipants("Name,Registration Number,Email\n  Asha   Rao , 24bce 1001 , Asha@VIT.ac.in \n");
    expect(rejected).toEqual([]);
    expect(rows).toEqual([{ line: 2, name: "Asha Rao", regNumber: "24BCE1001", email: "asha@vit.ac.in" }]);
  });

  it.each([
    ["Google Forms headings", "Timestamp,Email Address,Full Name,Reg. No.\n1/1/26,a@b.com,Asha,24BCE1"],
    ["Excel with a BOM and semicolons", "\uFEFFname;reg no;email id\r\nAsha;24BCE1;a@b.com\r\n"],
    ["tabs and capitals", "NAME\tREGISTER NUMBER\tE-MAIL\nAsha\t24BCE1\ta@b.com"],
  ])("reads %s", (_, text) => {
    expect(parseParticipants(text).rows).toMatchObject([{ name: "Asha", regNumber: "24BCE1", email: "a@b.com" }]);
  });

  it("keeps commas inside quotes and reports true line numbers", () => {
    const { rows, rejected } = parseParticipants('Name,Reg No,Email\n"Rao, Asha",24BCE1,a@b.com\n\nBen,24BCE2,nope\n');
    expect(rows[0].name).toBe("Rao, Asha");
    expect(rejected).toEqual([{ line: 4, name: "Ben", reason: "The email address doesn't look right: nope" }]);
  });

  it("says why each row was rejected", () => {
    const { rows, rejected } = parseParticipants(
      ["Name,Reg No,Email", ",24BCE1,a@b.com", "Ben,,b@b.com", "Cy,24BCE3,", "Di,=1+1,d@b.com", "Ed,24BCE5,e@b.com", "Edward,24bce5,e2@b.com"].join("\n"),
    );
    expect(rows).toHaveLength(1);
    expect(rejected.map((r) => [r.line, r.reason])).toEqual([
      [2, "The name is missing."],
      [3, "The registration number is missing."],
      [4, "The email address is missing."],
      [5, "The registration number has characters we can't use: =1+1"],
      [7, "Same registration number as line 6."],
    ]);
  });

  it("flags shared emails without blocking them", () => {
    const { rows, sharedEmails } = parseParticipants("Name,Reg No,Email\nA,1,team@b.com\nB,2,TEAM@b.com\nC,3,c@b.com");
    expect(rows).toHaveLength(3);
    expect(sharedEmails).toEqual(["team@b.com"]);
  });

  it("explains files it can't use", () => {
    expect(() => parseParticipants("Name,Phone\nA,1")).toThrow("We couldn't find a column for: registration number, email.");
    expect(() => parseParticipants("")).toThrow("This file is empty.");
    expect(() => parseParticipants("Name,Reg No,Email\n")).toThrow("This file has headings but no people in it.");
    const many = Array.from({ length: 5001 }, (_, i) => `P,${i},p${i}@b.com`).join("\n");
    expect(() => parseParticipants(`Name,Reg No,Email\n${many}`)).toThrow(/5,000/);
  });
});

describe("toCsv", () => {
  it("quotes where needed and stops a spreadsheet running a cell as a formula", () => {
    expect(toCsv(["Name", "Note"], [['=HYPERLINK("x")', "a,b"], ["+91", 'say "hi"'], ["@x", "-5"], ["Asha", null]])).toBe(
      '\uFEFFName,Note\r\n"\'=HYPERLINK(""x"")","a,b"\r\n\'+91,"say ""hi"""\r\n\'@x,\'-5\r\nAsha,\r\n',
    );
  });
});
