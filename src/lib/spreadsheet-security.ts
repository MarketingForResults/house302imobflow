const FORMULA_PREFIX = /^[\s]*[=+\-@\t\r]/;

export function sanitizeSpreadsheetCell<T>(value: T): T | string {
  if (typeof value !== "string") return value;
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

export function sanitizeSpreadsheetRow<T extends Record<string, unknown>>(row: T): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, sanitizeSpreadsheetCell(value)]),
  ) as T;
}
