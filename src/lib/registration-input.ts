import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";

const contactEmail = z.string().trim().email().max(254);

/** Normalize optional form values without discarding any submitted field. */
export function normalizeRegistrationInput<T extends Record<string, unknown>>(source: T): T {
  const result: Record<string, unknown> = { ...source };
  for (const key of ["birth_date", "registry_issue_date"]) {
    if (result[key] === "") result[key] = null;
  }
  for (const key of ["phone", "owner_phone", "property_owner_phone"]) {
    const value = result[key];
    if (typeof value !== "string" || !value.trim()) continue;
    const phone = parsePhoneNumberFromString(value.trim(), "BR");
    if (!phone?.isValid()) throw new Error("Informe um telefone válido com código do país.");
    result[key] = phone.number;
  }
  for (const key of ["email", "owner_email", "property_owner_email"]) {
    const value = result[key];
    if (typeof value !== "string" || !value.trim()) continue;
    const parsed = contactEmail.safeParse(value);
    if (!parsed.success) throw new Error("Informe um e-mail válido.");
    result[key] = parsed.data.toLowerCase();
  }
  if (typeof result['full_name'] === "string") {
    const name = result['full_name'].trim();
    if (!name || name.length > 200) throw new Error("Informe um nome válido de até 200 caracteres.");
    result['full_name'] = name;
  }
  return result as T;
}