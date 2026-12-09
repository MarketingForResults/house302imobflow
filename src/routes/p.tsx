import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute } from "@tanstack/react-router";
import { PartnerRegistration } from "./partner-registration";

export const Route = createFileRoute("/p")({
  head: () => pageMetadata("Indicar oportunidade", "Envio de oportunidades imobiliárias à House 302."),
  component: PartnerRegistration,
});
