import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getSystemDocumentation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isMaster, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "master",
    });
    if (error || !isMaster) {
      throw new Error("A documentação interna é exclusiva do administrador master.");
    }

    const documentation = await import("./system-documentation.server");
    return {
      sections: documentation.SYSTEM_DOCUMENTATION_SECTIONS,
      referenceFiles: documentation.DOCUMENTATION_REFERENCE_FILES,
    };
  });
