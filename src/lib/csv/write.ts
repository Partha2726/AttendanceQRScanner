/** Builds a CSV that Excel opens correctly, with cells it might run as formulas made harmless. */
export function toCsv(headings: string[], rows: (string | null)[][]): string {
  const cell = (value: string | null) => {
    const text = value ?? "";
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return `\uFEFF${[headings, ...rows].map((row) => `${row.map(cell).join(",")}\r\n`).join("")}`;
}
