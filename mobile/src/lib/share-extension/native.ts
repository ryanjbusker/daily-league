/**
 * Lazy accessors for expo-share-extension natives.
 *
 * Importing `expo-share-extension` at module top level pulls expo-modules-core,
 * which reads `globalThis.expo.EventEmitter` during evaluate. On 5.x that threw
 * before Expo AppContext existed; with 6.x ExpoReactNativeFactory the context
 * is installed first, but we still defer the require until call time.
 */

type ShareExtensionNative = typeof import("expo-share-extension");

let cached: ShareExtensionNative | null = null;

function load(): ShareExtensionNative {
  if (!cached) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require("expo-share-extension") as ShareExtensionNative;
  }
  return cached;
}

export function closeShareExtension(): void {
  load().close();
}

export async function clearShareExtensionAppGroup(): Promise<void> {
  await load().clearAppGroupContainer();
}
