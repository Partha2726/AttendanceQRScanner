import { z } from "zod";
import { cleanEmail, cleanPerson, isEmail } from "@/lib/person";

/** Trimmed text with friendly messages for empty and too long. */
export const text = (label: string, max: number) =>
  z.string(`Please fill in ${label}.`).trim().min(1, `Please fill in ${label}.`).max(max, `Please keep ${label} under ${max} characters.`);

export const email = z.string("Please fill in the email address.").transform(cleanEmail).refine(isEmail, "The email address doesn't look right.");

/** Cleans a person the same way the CSV import does. */
export const person = z.object({ name: z.string(), regNumber: z.string(), email: z.string() }).transform((raw, ctx) => {
  const result = cleanPerson(raw);
  if ("person" in result) return result.person;
  ctx.addIssue({ code: "custom", message: result.reason });
  return z.NEVER;
});

export const requestId = z.uuid();
export const pageNumber = (value: string | null) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n < 100_000 ? n : 1;
};
export const oneOf = <T extends string>(list: readonly T[], value: string | null) => list.find((x) => x === value);
export const uuidOrNothing = (value: string | null) => (value && z.uuid().safeParse(value).success ? value : undefined);
