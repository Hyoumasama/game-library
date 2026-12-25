export function durationToDecimal(parts: string[]): string {
  if (parts.some((part) => part !== "" && !/^\d+$/.test(part))) return "";
  const [hours, minutes, seconds] = parts.map(Number);
  if (![hours, minutes, seconds].every(Number.isSafeInteger) || minutes > 59 || seconds > 59) return "";
  return String(hours + minutes / 60 + seconds / 3600);
}

export function decimalToDuration(value: string): string[] {
  const hours = Number(value);
  const total = Number.isFinite(hours) && hours >= 0 ? Math.round(hours * 3600) : 0;
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60].map(String);
}
