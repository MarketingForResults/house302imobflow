export const WORDPRESS_DISABLED_MESSAGE =
  "WordPress desativado até a House 302 ter um site oficial.";

export function assertIntegrationAvailable(connectorId: string): void {
  if (connectorId === "wordpress") {
    throw new Error(WORDPRESS_DISABLED_MESSAGE);
  }
}
