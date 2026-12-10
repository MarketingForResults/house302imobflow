export function matchesRegisteredEmail(requested: string, registered?: string | null) {
  const normalized = registered?.trim().toLowerCase();
  return Boolean(normalized && normalized === requested.trim().toLowerCase());
}

export function matchesRegisteredPhone(requested?: string | null, registered?: string | null) {
  const normalized = registered?.replace(/\D/g, "");
  return Boolean(normalized && normalized === requested?.replace(/\D/g, ""));
}