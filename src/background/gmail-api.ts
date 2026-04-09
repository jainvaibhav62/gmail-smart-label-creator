import { GMAIL_API_BASE, MAX_SNIPPET_LENGTH } from '../common/constants';
import { getGmailToken, refreshToken } from '../common/auth';
import {
  GmailMessage,
  GmailMessageDetail,
  GmailLabel,
  GmailListResponse,
  EmailSummary,
} from '../common/types';

async function gmailFetch(url: string, options: RequestInit = {}): Promise<Response> {
  let token = await getGmailToken(false);

  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  // Handle expired token — refresh and retry once
  if (response.status === 401) {
    token = await refreshToken();
    return fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  }

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gmail API error ${response.status}: ${body}`);
  }

  return response;
}

export async function listMessages(
  query = '',
  maxResults = 100,
): Promise<GmailMessage[]> {
  const messages: GmailMessage[] = [];
  let pageToken: string | undefined;

  while (messages.length < maxResults) {
    const url = new URL(`${GMAIL_API_BASE}/messages`);
    if (query) url.searchParams.set('q', query);
    url.searchParams.set('maxResults', String(Math.min(100, maxResults - messages.length)));
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const response = await gmailFetch(url.toString());
    const data: GmailListResponse = await response.json();

    if (data.messages) {
      messages.push(...data.messages);
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  return messages;
}

export async function getMessageDetail(messageId: string): Promise<GmailMessageDetail> {
  const url = new URL(`${GMAIL_API_BASE}/messages/${messageId}`);
  url.searchParams.set('format', 'metadata');
  url.searchParams.set('metadataHeaders', 'Subject');
  url.searchParams.append('metadataHeaders', 'From');

  const response = await gmailFetch(url.toString());
  return response.json();
}

export async function getEmailSummary(messageId: string): Promise<EmailSummary> {
  const detail = await getMessageDetail(messageId);

  const subject = detail.payload.headers.find((h) => h.name === 'Subject')?.value ?? '(no subject)';
  const from = detail.payload.headers.find((h) => h.name === 'From')?.value ?? '(unknown sender)';
  const snippet = detail.snippet.slice(0, MAX_SNIPPET_LENGTH);

  return { id: detail.id, from, subject, snippet };
}

export async function listLabels(): Promise<GmailLabel[]> {
  const response = await gmailFetch(`${GMAIL_API_BASE}/labels`);
  const data = await response.json();
  return data.labels ?? [];
}

export async function modifyMessageLabels(
  messageId: string,
  addLabelIds: string[] = [],
  removeLabelIds: string[] = [],
): Promise<void> {
  await gmailFetch(`${GMAIL_API_BASE}/messages/${messageId}/modify`, {
    method: 'POST',
    body: JSON.stringify({ addLabelIds, removeLabelIds }),
  });
}
