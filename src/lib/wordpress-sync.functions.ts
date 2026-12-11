import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertIntegrationAvailable } from "@/lib/integrations/availability";

const SyncSchema = z.object({
  propertyId: z.string().uuid(),
  wpUrl: z.string().url(),
  apiKey: z.string().min(8),
});

export const syncPropertyToWordPress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SyncSchema.parse(data))
  .handler(async () => {
    assertIntegrationAvailable("wordpress");
    return { ok: false, wpPostId: null };
  });
