export type Person = { name: string; regNumber: string; email: string };

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const REG_NUMBER = /^[A-Z0-9][A-Z0-9/_.-]*$/;

export const cleanEmail = (email: string) => email.trim().toLowerCase();
export const isEmail = (email: string) => email.length <= 254 && EMAIL.test(email);

/** The one place that decides whether someone's details are usable. Used by CSV import, editing and walk-ins. */
export function cleanPerson(raw: Person): { person: Person } | { reason: string } {
  const name = raw.name.replace(/\s+/g, " ").trim();
  const regNumber = raw.regNumber.replace(/\s+/g, "").toUpperCase();
  const email = cleanEmail(raw.email);
  if (!name) return { reason: "The name is missing." };
  if (name.length > 120) return { reason: "The name is longer than 120 characters." };
  if (!regNumber) return { reason: "The registration number is missing." };
  if (regNumber.length > 40 || !REG_NUMBER.test(regNumber)) return { reason: `The registration number has characters we can't use: ${regNumber.slice(0, 40)}` };
  if (!email) return { reason: "The email address is missing." };
  if (!isEmail(email)) return { reason: `The email address doesn't look right: ${email.slice(0, 80)}` };
  return { person: { name, regNumber, email } };
}
