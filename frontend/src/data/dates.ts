const pad = (value: number) => String(value).padStart(2, "0");

// Dates are stored as YYYY-MM-DD so a timezone can never move them to another day.
export function toIso(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseIso(iso: string): Date {
  const [year = 1970, month = 1, day = 1] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(iso: string, days: number): string {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

export function formatDate(iso: string): string {
  return parseIso(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function monthGrid(year: number, month: number): string[] {
  // Weeks start on Monday. Includes the days needed to fill the first and last weeks.
  const first = new Date(year, month, 1);
  const start = addDays(toIso(first), -((first.getDay() + 6) % 7));
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, index) => addDays(start, index));
}
