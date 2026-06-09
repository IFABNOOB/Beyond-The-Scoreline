import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const LOCAL_DIR = path.join(process.cwd(), ".local");
const TOKEN_PATH = path.join(LOCAL_DIR, "youtube-token.enc.json");
const KEY_PATH = path.join(LOCAL_DIR, "youtube-token-key");
const STATE_PATH = path.join(LOCAL_DIR, "youtube-oauth-state.json");
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

export const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly"
];

export interface StoredGoogleToken {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope?: string;
  token_type?: string;
}

interface OAuthStateRecord {
  state: string;
  expiresAt: number;
}

interface EncryptedPayload {
  iv: string;
  tag: string;
  encrypted: string;
}

export function getOAuthConfig(requestUrl: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_OAUTH_REDIRECT_URI ??
    new URL("/api/youtube/auth/callback", requestUrl).toString();

  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
    redirectUri
  };
}

export async function createAuthorizationUrl(requestUrl: string) {
  const config = getOAuthConfig(requestUrl);

  if (!config.clientId || !config.clientSecret) {
    throw new Error("Google OAuth is not configured.");
  }

  const state = crypto.randomBytes(24).toString("base64url");
  await saveOAuthState(state);

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", YOUTUBE_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", state);

  return url.toString();
}

export async function exchangeCodeForToken({
  code,
  requestUrl,
  state
}: {
  code: string;
  requestUrl: string;
  state: string;
}) {
  const config = getOAuthConfig(requestUrl);

  if (!config.clientId || !config.clientSecret) {
    throw new Error("Google OAuth is not configured.");
  }

  await consumeOAuthState(state);

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: config.redirectUri
    })
  });

  if (!response.ok) {
    throw new Error(`Google token exchange failed: ${await response.text()}`);
  }

  const token = await response.json() as {
    access_token: string;
    expires_in?: number;
    refresh_token?: string;
    scope?: string;
    token_type?: string;
  };

  const storedToken: StoredGoogleToken = {
    access_token: token.access_token,
    expires_at: Date.now() + (token.expires_in ?? 3600) * 1000,
    refresh_token: token.refresh_token,
    scope: token.scope,
    token_type: token.token_type
  };

  await saveStoredToken(storedToken);
}

export async function getValidAccessToken(requestUrl: string) {
  const token = await loadStoredToken();

  if (!token) {
    throw new Error("YouTube is not connected.");
  }

  if (token.expires_at > Date.now() + 60000) {
    return token.access_token;
  }

  if (!token.refresh_token) {
    throw new Error("YouTube access expired. Reconnect your channel.");
  }

  const config = getOAuthConfig(requestUrl);
  if (!config.clientId || !config.clientSecret) {
    throw new Error("Google OAuth is not configured.");
  }

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "refresh_token",
      refresh_token: token.refresh_token
    })
  });

  if (!response.ok) {
    throw new Error(`Google token refresh failed: ${await response.text()}`);
  }

  const refreshed = await response.json() as {
    access_token: string;
    expires_in?: number;
    scope?: string;
    token_type?: string;
  };
  const nextToken: StoredGoogleToken = {
    ...token,
    access_token: refreshed.access_token,
    expires_at: Date.now() + (refreshed.expires_in ?? 3600) * 1000,
    scope: refreshed.scope ?? token.scope,
    token_type: refreshed.token_type ?? token.token_type
  };

  await saveStoredToken(nextToken);
  return nextToken.access_token;
}

export async function hasStoredToken() {
  return fs.existsSync(TOKEN_PATH);
}

export async function deleteStoredToken() {
  if (fs.existsSync(TOKEN_PATH)) {
    fs.rmSync(TOKEN_PATH, { force: true });
  }
}

async function saveOAuthState(state: string) {
  ensureLocalDir();
  const record: OAuthStateRecord = {
    state,
    expiresAt: Date.now() + 10 * 60 * 1000
  };
  fs.writeFileSync(STATE_PATH, JSON.stringify(record, null, 2), "utf8");
}

async function consumeOAuthState(state: string) {
  if (!fs.existsSync(STATE_PATH)) {
    throw new Error("OAuth state is missing. Start the connection again.");
  }

  const record = JSON.parse(fs.readFileSync(STATE_PATH, "utf8")) as OAuthStateRecord;
  fs.rmSync(STATE_PATH, { force: true });

  if (record.state !== state || record.expiresAt < Date.now()) {
    throw new Error("OAuth state is invalid or expired. Start the connection again.");
  }
}

async function saveStoredToken(token: StoredGoogleToken) {
  ensureLocalDir();
  const key = getOrCreateKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(token), "utf8"),
    cipher.final()
  ]);
  const payload: EncryptedPayload = {
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    encrypted: encrypted.toString("base64")
  };

  fs.writeFileSync(TOKEN_PATH, JSON.stringify(payload, null, 2), "utf8");
}

async function loadStoredToken() {
  if (!fs.existsSync(TOKEN_PATH)) {
    return null;
  }

  const payload = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8")) as EncryptedPayload;
  const key = getOrCreateKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(payload.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(payload.tag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.encrypted, "base64")),
    decipher.final()
  ]);

  return JSON.parse(decrypted.toString("utf8")) as StoredGoogleToken;
}

function getOrCreateKey() {
  ensureLocalDir();

  if (process.env.YOUTUBE_TOKEN_ENCRYPTION_KEY) {
    const value = process.env.YOUTUBE_TOKEN_ENCRYPTION_KEY;
    const decoded = Buffer.from(value, value.length === 64 ? "hex" : "base64");
    if (decoded.length === 32) {
      return decoded;
    }
  }

  if (fs.existsSync(KEY_PATH)) {
    return Buffer.from(fs.readFileSync(KEY_PATH, "utf8"), "base64");
  }

  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_PATH, key.toString("base64"), { mode: 0o600 });
  return key;
}

function ensureLocalDir() {
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
}
