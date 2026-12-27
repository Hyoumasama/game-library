export function getYear(value: string | null | undefined) {
  if (!value) return null;
  const text = String(value).trim();
  const fourDigitYear = text.match(/\b(19|20)\d{2}\b/);
  if (fourDigitYear) return Number(fourDigitYear[0]);

  const excelDateYear = text.match(/\b\d{1,2}[-/][A-Za-z]{3,9}[-/](\d{2})\b/);
  if (excelDateYear) return 2000 + Number(excelDateYear[1]);

  const parsedDate = new Date(text);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate.getFullYear();
}
