// ── Gmail API Types ──────────────────────────────────────────────────────────

export interface GmailMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
}

export interface GmailMessageDetail {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  payload: {
    headers: GmailHeader[];
  };
}

export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailLabel {
  id: string;
  name: string;
  type: 'system' | 'user';
  labelListVisibility?: 'labelShow' | 'labelShowIfUnread' | 'labelHide';
  messageListVisibility?: 'show' | 'hide';
}

export interface GmailListResponse {
  messages?: GmailMessage[];
  nextPageToken?: string;
  resultSizeEstimate?: number;
}

// ── Rule-based Classification ───────────────────────────────────────────────

export interface SenderRule {
  pattern: string; // email address or domain — e.g., "noreply@github.com" or "@linkedin.com"
  label: string;   // label to apply — e.g., "Github", "LinkedIn"
}

export interface ClassificationResult {
  emailId: string;
  label: string;
}

export interface EmailSummary {
  id: string;
  from: string;
  subject: string;
  snippet: string;
}

// ── Default Rules ───────────────────────────────────────────────────────────

export const DEFAULT_RULES: SenderRule[] = [
  { pattern: 'noreply@github.com', label: 'Github' },
  { pattern: '@linkedin.com', label: 'LinkedIn' },
  { pattern: '@facebookmail.com', label: 'Facebook' },
  { pattern: '@twitter.com', label: 'Twitter' },
  { pattern: '@x.com', label: 'Twitter' },
  { pattern: 'noreply@medium.com', label: 'Medium' },
  { pattern: '@youtube.com', label: 'YouTube' },
  { pattern: '@netflix.com', label: 'Netflix' },
  { pattern: '@spotify.com', label: 'Spotify' },
  { pattern: '@amazon.com', label: 'Amazon' },
  { pattern: '@paypal.com', label: 'PayPal' },
  { pattern: '@stripe.com', label: 'Stripe' },
];

// ── Storage Types ───────────────────────────────────────────────────────────

export interface StorageData {
  rules: SenderRule[];
  labelPrefix: string;
  lastProcessedHistoryId: string;
  labelMap: Record<string, string>; // label name → Gmail label ID
  isInitialRunComplete: boolean;
  pollIntervalMinutes: number;
}

export type StorageKey = keyof StorageData;

// ── Message Passing Types ───────────────────────────────────────────────────

export type ExtensionMessage =
  | { type: 'START_BULK_LABEL'; maxEmails: number }
  | { type: 'BULK_LABEL_PROGRESS'; processed: number; total: number }
  | { type: 'BULK_LABEL_COMPLETE'; labeled: number; skipped: number; errors: number }
  | { type: 'GET_STATUS' }
  | { type: 'STATUS_RESPONSE'; isRunning: boolean; lastRun: string | null; emailsLabeled: number };
