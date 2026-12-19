const nf = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat("fr-FR", o);
const euro = nf({ style: "currency", currency: "EUR" });
const euro0 = nf({ style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euroSigned = nf({ style: "currency", currency: "EUR", signDisplay: "exceptZero" });
const price = nf({ style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 3 });
const percent = nf({ style: "percent", maximumFractionDigits: 1 });
const percentSigned = nf({
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });
const stamp = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" });

export const eur = (n: number) => euro.format(n);
export const eur0 = (n: number) => euro0.format(n);
export const eurSigned = (n: number) => euroSigned.format(n);
export const eurPrice = (n: number) => price.format(n);
export const pct = (n: number) => percent.format(n);
export const pctSigned = (n: number) => percentSigned.format(n);
export const formatDay = (d: string) => day.format(new Date(d)).replace(/^1 /, "1er ");
export const formatMonth = (d: string) => month.format(new Date(d));
export const formatStamp = (ms: number) => stamp.format(ms);
/** Date du jour à Paris, AAAA-MM-JJ. */
export const isoDay = (d: Date) => iso.format(d);
