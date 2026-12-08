import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const DeliveryMethodSchema = z.enum(["email", "whatsapp", "manual"]);

const SignerSchema = z.object({
  name: z.string().trim().max(254).optional().nullable(),
  email: z.string().trim().max(254).optional().nullable(),
  phone: z.string().trim().max(254).optional().nullable(),
  deliveryMethod: DeliveryMethodSchema,
});

const SendDocumentSchema = z.object({
  documentId: z.string().uuid(),
  fileName: z.string().min(1).max(255),
  fileBase64: z.string().min(1).max(14000000),
  sandbox: z.boolean().default(true),
  signers: z.array(SignerSchema).min(1).max(50),
});

const SignatureSchema = z.object({
  signatureId: z.string().uuid(),
});

const SignatureLinkSchema = z.object({
  signatureId: z.string().uuid(),
  publicId: z.string().min(1),
});

export const sendDocumentToAutentique = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SendDocumentSchema.parse(input))
  .handler(async ({ data, context }) => {
    const operations = await import("./autentique-operations.server");
    return operations.sendDocumentToAutentique(data, context);
  });

export const refreshAutentiqueDocumentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SignatureSchema.parse(input))
  .handler(async ({ data, context }) => {
    const operations = await import("./autentique-operations.server");
    return operations.refreshAutentiqueDocumentStatus(data, context);
  });

export const createAutentiqueSignatureLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SignatureLinkSchema.parse(input))
  .handler(async ({ data, context }) => {
    const operations = await import("./autentique-operations.server");
    return operations.createAutentiqueSignatureLink(data, context);
  });

export const getAutentiqueConnectionStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const operations = await import("./autentique-operations.server");
    return operations.getAutentiqueConnectionStatus(context);
  });

