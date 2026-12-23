const IST = { timeZone: "Asia/Kolkata" } as const;
const time = new Intl.DateTimeFormat("en-IN", { ...IST, hour: "numeric", minute: "2-digit" });
const seconds = new Intl.DateTimeFormat("en-IN", { ...IST, hour: "numeric", minute: "2-digit", second: "2-digit" });
const day = new Intl.DateTimeFormat("en-IN", { ...IST, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const showTime = (iso: string) => time.format(new Date(iso));
export const showSeconds = (iso: string) => seconds.format(new Date(iso));
export const showDay = (iso: string) => day.format(new Date(iso));
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
