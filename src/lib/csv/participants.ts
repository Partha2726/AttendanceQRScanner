import Papa from "papaparse";
import { cleanPerson } from "@/lib/person";

export type ImportRow = { line: number; name: string; regNumber: string; email: string };
export type RejectedRow = { line: number; name: string; reason: string };
export type ParsedFile = { rows: ImportRow[]; rejected: RejectedRow[]; sharedEmails: string[] };

export const MAX_ROWS = 5000;

const HEADINGS = {
  name: ["name", "fullname", "studentname", "participantname", "nameofstudent", "nameofthestudent"],
  "registration number": ["registrationnumber", "registrationno", "regnumber", "regno", "registernumber", "registerno", "registrationid", "regid"],
  email: ["email", "emailaddress", "emailid", "mailid", "mail", "vitemail", "vitemailid", "collegeemail"],
};

/** Reads a CSV of participants. Throws an Error with a message for the admin if the file can't be used. */
export function parseParticipants(text: string): ParsedFile {
  const clean = text.replace(/^\uFEFF/, "");
  if (!clean.trim()) throw new Error("This file is empty.");

  // Quoted cells may contain line breaks, so track the real line by reading up to each row's end.
  const table: { line: number; cells: string[] }[] = [];
  let line = 1;
  let position = 0;
  Papa.parse<string[]>(clean, {
    delimitersToGuess: [",", ";", "\t", "|"],
    step: ({ data, meta }) => {
      if (data.some((cell) => cell.trim())) table.push({ line, cells: data });
      line += clean.slice(position, meta.cursor).split(/\r\n|\n|\r/).length - 1;
      position = meta.cursor;
    },
  });

  const [head, ...people] = table;
  const headings = head.cells.map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const column = (names: string[]) => names.map((n) => headings.indexOf(n)).find((i) => i >= 0) ?? -1;
  const at = Object.entries(HEADINGS).map(([label, names]) => ({ label, index: column(names) }));
  const missing = at.filter((c) => c.index < 0).map((c) => c.label);
  if (missing.length) throw new Error(`We couldn't find a column for: ${missing.join(", ")}. The first row should have the headings Name, Registration Number and Email.`);
  if (!people.length) throw new Error("This file has headings but no people in it.");
  if (people.length > MAX_ROWS) throw new Error(`This file has ${people.length.toLocaleString("en-IN")} people. Please split it into files of up to 5,000.`);

  const rows: ImportRow[] = [];
  const rejected: RejectedRow[] = [];
  const seen = new Map<string, number>();
  for (const { line, cells } of people) {
    const [name, regNumber, email] = at.map((c) => cells[c.index] ?? "");
    const result = cleanPerson({ name, regNumber, email });
    if ("reason" in result) {
      rejected.push({ line, name: name.trim(), reason: result.reason });
      continue;
    }
    const earlier = seen.get(result.person.regNumber);
    if (earlier) {
      rejected.push({ line, name: result.person.name, reason: `Same registration number as line ${earlier}.` });
      continue;
    }
    seen.set(result.person.regNumber, line);
    rows.push({ line, ...result.person });
  }

  const perEmail = new Map<string, number>();
  for (const r of rows) perEmail.set(r.email, (perEmail.get(r.email) ?? 0) + 1);
  return { rows, rejected, sharedEmails: [...perEmail].filter(([, n]) => n > 1).map(([e]) => e) };
}
