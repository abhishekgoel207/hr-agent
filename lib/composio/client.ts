import { Composio } from "@composio/core";
import { getSetting } from "./settings";

/** Opens Composio with the app's key. For the server and scripts only, never the browser. */
export function createComposio(): Composio {
  return new Composio({
    apiKey: getSetting("COMPOSIO_API_KEY"),
    // By default the package reports usage and errors to its makers.
    allowTracking: false,
    disableVersionCheck: true,
  });
}
