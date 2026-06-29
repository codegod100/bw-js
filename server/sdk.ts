import { BitwardenClient as SdkBitwardenClient } from "@bitwarden/sdk-client/client.ts";

export interface WasmBinding {
  run_command(js_input: string): Promise<unknown>;
}

interface BitwardenSDKClientWasm {
  new (settings: string, logLevel?: number): WasmBinding;
}

let wasmPromise: Promise<BitwardenSDKClientWasm> | null = null;

async function loadWasm(): Promise<BitwardenSDKClientWasm> {
  if (!wasmPromise) {
    wasmPromise = (async () => {
      const mod = await import("@bitwarden/sdk-wasm");
      return (mod as { BitwardenClient: BitwardenSDKClientWasm }).BitwardenClient;
    })();
  }
  return wasmPromise;
}

export interface SdkHandle {
  client: SdkBitwardenClient;
  secrets: ReturnType<SdkBitwardenClient["secrets"]>;
  projects: ReturnType<SdkBitwardenClient["projects"]>;
}

const handles = new Map<string, SdkHandle>();

function settingsToString(): string {
  return JSON.stringify({
    apiUrl: Deno.env.get("API_URL") ?? "https://api.bitwarden.com",
    identityUrl: Deno.env.get("IDENTITY_URL") ?? "https://identity.bitwarden.com",
  });
}

export async function loginWithAccessToken(
  sessionId: string,
  accessToken: string,
): Promise<void> {
  const BitwardenClientWasm = await loadWasm();
  const wasm = new BitwardenClientWasm(settingsToString(), 0);
  const client = new SdkBitwardenClient(wasm);
  await client.accessTokenLogin(accessToken);
  handles.set(sessionId, {
    client,
    secrets: client.secrets(),
    projects: client.projects(),
  });
}

export function getSession(sessionId: string): SdkHandle | null {
  return handles.get(sessionId) ?? null;
}

export function logout(sessionId: string): void {
  handles.delete(sessionId);
}

export function newSessionId(): string {
  return crypto.randomUUID();
}