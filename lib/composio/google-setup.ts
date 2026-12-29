import { createComposio } from "./client";
import type { GoogleService } from "./google-services";

/** A saved setting in Composio that says which permissions to ask Google for. */
export type GoogleSetup = { id: string; permissions: string[] };

/** Finds this app's own setup for a service, or makes it the first time. */
export async function getGoogleSetup(
  service: GoogleService,
): Promise<GoogleSetup> {
  const { authConfigs } = createComposio();
  const { items } = await authConfigs.list({ toolkit: service.toolkit });
  const existing = items.find(
    ({ name, credentials }) =>
      name === service.setupName &&
      readPermissions(credentials).join() === service.permission,
  );
  const { id } = existing ?? (await createGoogleSetup(service));

  // Read back from Composio, so this is what Google will really be asked for.
  const saved = await authConfigs.get(id);
  return { id, permissions: readPermissions(saved.credentials) };
}

function createGoogleSetup({ toolkit, setupName, permission }: GoogleService) {
  return createComposio().authConfigs.create(toolkit, {
    type: "use_composio_managed_auth",
    name: setupName,
    // Without this, Composio asks for much more than the app needs.
    credentials: { scopes: [permission] },
  });
}

function readPermissions(credentials?: Record<string, unknown>): string[] {
  const permissions = credentials?.scopes;
  return Array.isArray(permissions) ? permissions.map(String) : [];
}
