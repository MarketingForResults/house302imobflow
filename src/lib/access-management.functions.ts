/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase types are regenerated after the new portal_access_links migration is applied. */
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { matchesRegisteredEmail } from "@/lib/contact-authorization";

const AccessRoleSchema = z.enum(["owner", "tenant", "broker"]);

const InviteAccessSchema = z.object({
  email: z.string().email(),
  fullName: z.string().optional().nullable(),
  role: AccessRoleSchema,
  clientId: z.string().uuid().optional().nullable(),
  brokerId: z.string().uuid().optional().nullable(),
});

const RevokeAccessSchema = z.object({
  accessId: z.string().uuid(),
});

type PortalAccessPayload = {
  email: string;
  fullName?: string | null;
  role: "owner" | "tenant" | "broker";
  clientId?: string | null;
  brokerId?: string | null;
};

async function assertAdmin(context: { userId: string; supabase: SupabaseClient<Database> }) {
  const { data, error } = await context.supabase.rpc("has_any_role", {
    _user_id: context.userId,
    _roles: ["master", "admin"],
  });
  if (error || !data) throw new Error("Apenas administradores podem gerenciar acessos");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function getRedirectUrl() {
  const request = getRequest();
  const origin = request ? new URL(request.url).origin : undefined;
  return origin ? `${origin}/login` : undefined;
}

function getActionLink(data: any) {
  return data?.properties?.action_link ?? data?.properties?.actionLink ?? null;
}

function buildAccessPayload(data: PortalAccessPayload, invitedBy: string) {
  return {
    email: data.email.trim().toLowerCase(),
    full_name: data.fullName?.trim() || null,
    role: data.role,
    client_id: data.role === "broker" ? null : data.clientId,
    broker_id: data.role === "broker" ? data.brokerId : null,
    invited_by: invitedBy,
    revoked_at: null,
  };
}

async function ensurePortalAccessLink(admin: any, data: PortalAccessPayload, invitedBy: string) {
  if (data.role === "broker" && !data.brokerId) {
    throw new Error("Selecione um corretor para gerar o acesso");
  }
  if ((data.role === "owner" || data.role === "tenant") && !data.clientId) {
    throw new Error("Selecione um cliente para gerar o acesso");
  }

  const table = data.role === "broker" ? "brokers" : "clients";
  const entityId = data.role === "broker" ? data.brokerId : data.clientId;
  const { data: registeredContact, error: contactError } = await admin
    .from(table)
    .select("email")
    .eq("id", entityId)
    .maybeSingle();
  if (contactError) throw new Error("Nao foi possivel validar o cadastro para o convite.");
  const registeredEmail = String(registeredContact?.email ?? "").trim().toLowerCase();
  if (!matchesRegisteredEmail(data.email, registeredEmail)) {
    throw new Error("O convite deve usar o mesmo e-mail cadastrado para este cliente ou corretor.");
  }

  const payload = buildAccessPayload(data, invitedBy);

  const existingQuery = admin
    .from("portal_access_links")
    .select("*")
    .eq("email", payload.email)
    .eq("role", payload.role)
    .is("revoked_at", null);
  const { data: existing, error: existingError } =
    data.role === "broker"
      ? await existingQuery.eq("broker_id", data.brokerId).maybeSingle()
      : await existingQuery.eq("client_id", data.clientId).maybeSingle();
  if (existingError) throw new Error(existingError.message);

  const { data: link, error: linkError } = existing
    ? { data: existing, error: null }
    : await admin.from("portal_access_links").insert(payload).select("*").maybeSingle();
  if (linkError) throw new Error(linkError.message);
  if (!link) throw new Error("O link de acesso foi criado, mas nao foi retornado pelo Supabase.");

  return { payload, link };
}

async function generateManualAuthLink(admin: any, email: string, metadata: any, redirectTo?: string) {
  const attempts = [
    { type: "invite", label: "convite" },
    { type: "magiclink", label: "link magico" },
    { type: "recovery", label: "recuperacao de senha" },
  ];
  const errors: string[] = [];

  for (const attempt of attempts) {
    const { data, error } = await admin.auth.admin.generateLink({
      type: attempt.type,
      email,
      options: {
        redirectTo,
        data: metadata,
      },
    });

    const actionLink = getActionLink(data);
    if (!error && actionLink) {
      return {
        actionLink,
        userId: data?.user?.id ?? null,
        linkType: attempt.type,
        linkLabel: attempt.label,
        error: null,
      };
    }

    errors.push(`${attempt.label}: ${error?.message ?? "link nao retornado"}`);
  }

  return {
    actionLink: null,
    userId: null,
    linkType: null,
    linkLabel: null,
    error: errors.join(" | "),
  };
}

async function attachPortalUser(
  admin: any,
  link: any,
  userId: string | null,
  role: string,
  brokerId?: string | null,
) {
  if (!userId) return;

  await admin.from("portal_access_links").update({ user_id: userId }).eq("id", link.id);

  await admin.from("user_roles").upsert({ user_id: userId, role }, { onConflict: "user_id,role" });

  if (role === "broker" && brokerId) {
    await admin.from("brokers").update({ user_id: userId }).eq("id", brokerId);
  }
}

export const invitePortalAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InviteAccessSchema.parse(input))
  .handler(async ({ data, context }) => {
    const admin = await assertAdmin(context);

    const { payload, link } = await ensurePortalAccessLink(admin, data, context.userId);
    const redirectTo = getRedirectUrl();
    const inviteMetadata = {
      full_name: payload.full_name,
      portal_role: payload.role,
      portal_access_id: link.id,
    };
    const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
      payload.email,
      {
        redirectTo,
        data: inviteMetadata,
      },
    );

    const generated = await generateManualAuthLink(admin, payload.email, inviteMetadata, redirectTo);
    const actionLink = generated.actionLink;

    if (inviteError && !actionLink) {
      throw new Error(inviteError.message);
    }

    const userId = invite?.user?.id ?? generated.userId ?? null;
    await attachPortalUser(admin, link, userId, data.role, data.brokerId);

    return {
      ok: true,
      accessId: link.id,
      userId,
      actionLink,
      linkType: generated.linkType,
      emailSent: !inviteError,
      emailError: inviteError?.message ?? null,
      linkError: generated.error,
    };
  });

export const generateManualPortalAccessLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InviteAccessSchema.parse(input))
  .handler(async ({ data, context }) => {
    const admin = await assertAdmin(context);

    const { payload, link } = await ensurePortalAccessLink(admin, data, context.userId);
    const redirectTo = getRedirectUrl();
    const metadata = {
      full_name: payload.full_name,
      portal_role: payload.role,
      portal_access_id: link.id,
    };
    const generated = await generateManualAuthLink(admin, payload.email, metadata, redirectTo);

    if (!generated.actionLink) {
      throw new Error(generated.error ?? "Nao foi possivel gerar o link manual");
    }

    await attachPortalUser(admin, link, generated.userId, data.role, data.brokerId);

    return {
      ok: true,
      accessId: link.id,
      userId: generated.userId,
      actionLink: generated.actionLink,
      linkType: generated.linkType,
      linkLabel: generated.linkLabel,
    };
  });

export const revokePortalAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RevokeAccessSchema.parse(input))
  .handler(async ({ data, context }) => {
    const admin = await assertAdmin(context);

    const { data: link, error: linkError } = await admin
      .from("portal_access_links")
      .select("*")
      .eq("id", data.accessId)
      .maybeSingle();
    if (linkError || !link) throw new Error(linkError?.message ?? "Acesso nao encontrado");

    const revokedAt = new Date().toISOString();
    const { error } = await admin
      .from("portal_access_links")
      .update({ revoked_at: revokedAt })
      .eq("id", data.accessId);
    if (error) throw new Error(error.message);

    if (link.user_id) {
      const { data: remaining } = await admin
        .from("portal_access_links")
        .select("id")
        .eq("user_id", link.user_id)
        .eq("role", link.role)
        .is("revoked_at", null)
        .neq("id", data.accessId);

      if (!remaining?.length) {
        await admin.from("user_roles").delete().eq("user_id", link.user_id).eq("role", link.role);
      }

      if (link.role === "broker" && link.broker_id) {
        await admin.from("brokers").update({ user_id: null }).eq("id", link.broker_id);
      }
    }

    return { ok: true };
  });
