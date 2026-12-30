import { createApiClient } from "./api";
import { getApiToken } from "./auth-token";
import { getRuntimeConfig } from "./config";

/** App singleton — uses SecureStore / App Group token. */
export const api = createApiClient({
  baseUrl: getRuntimeConfig().apiBaseUrl,
  getToken: getApiToken,
});
