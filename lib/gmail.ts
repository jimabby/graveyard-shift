// ─── Gmail: find rejection emails in the user's own mailbox ──────────────────
//
// Read-only Google sign-in in the browser (Google Identity Services, token
// model). The access token lives only in memory and is never sent to our
// server; Gmail is called straight from the browser. Nothing is stored. Only
// an email the user chooses to examine goes to the AI, through the same
// /api/parse-rejection route as a pasted email.
//
// While the Google Cloud project is in Testing mode, only Google accounts the
// developer added as test users can sign in. Public use without that limit
// needs Google's verification (gmail.readonly is a restricted scope).

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GMAIL_API = "https://gmail.googleapis.com/gmail/v1";

/** Phrases that mark a rejection; Gmail matches them anywhere in the email */
const REJECTION_PHRASES = [
  "unfortunately",
  "not moving forward",
  "not be moving forward",
  "decided not to proceed",
  "move forward with other candidates",
  "pursue other candidates",
  "regret to inform",
  "not been selected",
  "position has been filled",
  "will not be progressing",
];

// ─── Pure helpers (tested) ───────────────────────────────────────────────────

/** Gmail search for likely rejections received in the last `days` days */
export function buildGmailQuery(days: number): string {
  const phrases = REJECTION_PHRASES.map((p) => `"${p}"`).join(" OR ");
  return `newer_than:${days}d -in:chats -in:sent (${phrases})`;
}

/** Decodes Gmail's base64url body data as UTF-8 text */
export function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

/** Rough but safe HTML-to-text for email bodies: tags gone, common entities decoded */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface GmailPart {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string; size?: number };
  parts?: GmailPart[];
}

export interface GmailMessage {
  id: string;
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart;
}

/** The email's readable text: the first text/plain part, else its HTML as text */
export function extractText(payload: GmailPart | undefined): string {
  if (!payload) return "";
  const find = (part: GmailPart, type: string): string | null => {
    if (part.mimeType === type && part.body?.data && !part.filename) {
      return decodeBase64Url(part.body.data);
    }
    for (const child of part.parts ?? []) {
      const text = find(child, type);
      if (text !== null) return text;
    }
    return null;
  };
  const plain = find(payload, "text/plain");
  if (plain !== null) return plain.replace(/\r\n/g, "\n").trim();
  const html = find(payload, "text/html");
  return html !== null ? htmlToText(html) : "";
}

/** A header's value, matched case-insensitively; "" when missing */
export function headerValue(payload: GmailPart | undefined, name: string): string {
  const wanted = name.toLowerCase();
  return payload?.headers?.find((h) => h.name.toLowerCase() === wanted)?.value ?? "";
}

export interface FoundEmail {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  /** From, Date and Subject lines plus the body, ready for the coroner to read */
  text: string;
}

/** Turns a Gmail API message into what the app lists and examines */
export function toFoundEmail(message: GmailMessage): FoundEmail {
  const from = headerValue(message.payload, "From");
  const subject = headerValue(message.payload, "Subject");
  const date = headerValue(message.payload, "Date");
  const body = extractText(message.payload);
  return {
    id: message.id,
    from,
    subject: subject || "(no subject)",
    date,
    snippet: htmlToText(message.snippet ?? ""),
    // The headers carry the company and date the coroner needs
    text: `From: ${from}\nDate: ${date}\nSubject: ${subject}\n\n${body}`.trim(),
  };
}

// ─── Google sign-in (browser only) ───────────────────────────────────────────

interface TokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}
interface TokenClient {
  requestAccessToken: (overrides?: { prompt?: string }) => void;
}
interface GoogleOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: { type?: string }) => void;
  }) => TokenClient;
  revoke: (token: string, done?: () => void) => void;
}
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

let scriptLoading: Promise<void> | null = null;
let tokenClient: TokenClient | null = null;
let pending: { resolve: (token: string) => void; reject: (error: Error) => void } | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!scriptLoading) {
    scriptLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptLoading = null;
        reject(new Error("Couldn't reach Google sign-in. Check your connection and try again."));
      };
      document.head.appendChild(script);
    });
  }
  return scriptLoading;
}

/** Explains a Google refusal in the coroner's voice, with what to do next */
function describeGoogleError(code: string | undefined): string {
  if (code === "access_denied") {
    return "Google didn't allow access. While this app is in Google's testing mode, only accounts the developer has added can connect. You can still paste an email instead.";
  }
  if (code === "popup_closed") {
    return "The Google window was closed before you signed in. Try again when you're ready.";
  }
  if (code === "popup_failed_to_open") {
    return "The browser blocked Google's sign-in window. Allow pop-ups for this site and try again.";
  }
  return "Google sign-in failed. Try again in a moment.";
}

/**
 * Loads Google's sign-in script and prepares a token client. Call it when the
 * Gmail dialog opens, so the click on "Sign in" can open Google's window at
 * once (browsers block pop-ups that don't come straight from a click).
 */
export async function prepareGmailSignIn(clientId: string): Promise<void> {
  await loadGoogleScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) throw new Error("Google sign-in didn't load. Reload the page and try again.");
  if (tokenClient) return;
  tokenClient = oauth2.initTokenClient({
    client_id: clientId,
    scope: GMAIL_SCOPE,
    callback: (response) => {
      const p = pending;
      pending = null;
      if (!p) return;
      if (response.error || !response.access_token) p.reject(new Error(describeGoogleError(response.error)));
      else p.resolve(response.access_token);
    },
    error_callback: (error) => {
      const p = pending;
      pending = null;
      p?.reject(new Error(describeGoogleError(error.type)));
    },
  });
}

/** Opens Google's sign-in window. Call it directly from a click. */
export function signInToGmail(): Promise<string> {
  if (!tokenClient) {
    return Promise.reject(new Error("Google sign-in isn't ready yet. Try again in a moment."));
  }
  return new Promise((resolve, reject) => {
    pending?.reject(new Error("A newer sign-in replaced this one."));
    pending = { resolve, reject };
    tokenClient!.requestAccessToken();
  });
}

/** Withdraws the app's access to the mailbox */
export function revokeGmailToken(token: string): void {
  window.google?.accounts?.oauth2?.revoke(token);
}

// ─── Gmail API (browser only) ────────────────────────────────────────────────

export class GmailAuthError extends Error {}

async function gmailFetch<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${GMAIL_API}/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    throw new GmailAuthError("Google's permission has run out (it lasts an hour). Sign in again.");
  }
  if (!res.ok) {
    throw new Error(`Gmail refused the search (HTTP ${res.status}). Try again in a moment.`);
  }
  return res.json() as Promise<T>;
}

/** The most recent likely rejection emails from the last 90 days */
export async function searchRejectionEmails(token: string, max = 20): Promise<FoundEmail[]> {
  const list = await gmailFetch<{ messages?: { id: string }[] }>(
    token,
    `users/me/messages?maxResults=${max}&q=${encodeURIComponent(buildGmailQuery(90))}`
  );
  const ids = (list.messages ?? []).map((m) => m.id);
  const messages = await Promise.all(
    ids.map((id) => gmailFetch<GmailMessage>(token, `users/me/messages/${id}?format=full`))
  );
  return messages.map(toFoundEmail);
}
