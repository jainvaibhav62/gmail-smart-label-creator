import { ALARM_NAME, MAX_BATCH_SIZE, RATE_LIMIT_DELAY_MS, DEFAULT_MAX_BULK_EMAILS } from '../common/constants';
import { getStorage, setStorage } from '../common/storage';
import { listMessages, getEmailSummary } from './gmail-api';
import { ensureLabelsExist, applyLabel } from './label-manager';
import { classifyEmails } from './classifier';
import { EmailSummary, ExtensionMessage } from '../common/types';

// ── Alarm-based polling for new emails ──────────────────────────────────────

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    try {
      await processNewEmails();
    } catch (error) {
      console.error('[service-worker] Alarm handler failed', error);
    }
  }
});

// ── Extension install/startup ───────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async () => {
  console.log('[service-worker] Extension installed');
  await setupAlarm();
});

chrome.runtime.onStartup.addListener(async () => {
  await setupAlarm();
});

// ── Message handling from popup ─────────────────────────────────────────────

chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, _sender, sendResponse) => {
    if (message.type === 'START_BULK_LABEL') {
      bulkLabelEmails(message.maxEmails).catch((error) => {
        console.error('[service-worker] Bulk label failed', error);
      });
      sendResponse({ started: true });
    }

    if (message.type === 'GET_STATUS') {
      getStatus().then(sendResponse);
      return true; // keep message channel open for async response
    }

    return false;
  },
);

// ── Core functions ──────────────────────────────────────────────────────────

async function setupAlarm(): Promise<void> {
  const interval = await getStorage('pollIntervalMinutes');
  await chrome.alarms.create(ALARM_NAME, {
    periodInMinutes: interval,
  });
  console.log(`[service-worker] Alarm set for every ${interval} minutes`);
}

async function processNewEmails(): Promise<void> {
  const rules = await getStorage('rules');
  if (rules.length === 0) {
    console.log('[service-worker] No rules configured — skipping');
    return;
  }

  const isInitialRunComplete = await getStorage('isInitialRunComplete');
  if (!isInitialRunComplete) {
    console.log('[service-worker] Initial run not complete — skipping periodic check');
    return;
  }

  // Fetch recent emails (last hour)
  const messages = await listMessages('newer_than:1h', 50);
  if (messages.length === 0) return;

  await classifyAndLabelBatch(messages.map((m) => m.id));
}

async function bulkLabelEmails(maxEmails: number = DEFAULT_MAX_BULK_EMAILS): Promise<void> {
  const rules = await getStorage('rules');
  if (rules.length === 0) {
    throw new Error('No rules configured. Add rules in the extension settings.');
  }

  const prefix = await getStorage('labelPrefix');
  const uniqueLabels = [...new Set(rules.map((r) => r.label))];

  // Ensure all labels exist in Gmail
  await ensureLabelsExist(uniqueLabels, prefix);

  // Fetch emails to process
  const messages = await listMessages('', maxEmails);
  console.log(`[service-worker] Bulk labeling ${messages.length} emails`);

  const messageIds = messages.map((m) => m.id);
  let labeled = 0;
  let skipped = 0;
  let errors = 0;

  // Process in batches
  for (let i = 0; i < messageIds.length; i += MAX_BATCH_SIZE) {
    const batch = messageIds.slice(i, i + MAX_BATCH_SIZE);

    try {
      const result = await classifyAndLabelBatch(batch);
      labeled += result.labeled;
      skipped += result.skipped;
    } catch (error) {
      console.error('[service-worker] Batch failed', error);
      errors += batch.length;
    }

    // Report progress to popup
    chrome.runtime.sendMessage({
      type: 'BULK_LABEL_PROGRESS',
      processed: labeled + skipped + errors,
      total: messageIds.length,
    } satisfies ExtensionMessage).catch(() => {
      // Popup may be closed — ignore
    });

    // Rate limit delay between batches
    if (i + MAX_BATCH_SIZE < messageIds.length) {
      await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY_MS));
    }
  }

  await setStorage('isInitialRunComplete', true);

  chrome.runtime.sendMessage({
    type: 'BULK_LABEL_COMPLETE',
    labeled,
    skipped,
    errors,
  } satisfies ExtensionMessage).catch(() => {});
}

async function classifyAndLabelBatch(
  messageIds: string[],
): Promise<{ labeled: number; skipped: number }> {
  const rules = await getStorage('rules');

  // Get email summaries
  const summaries: EmailSummary[] = [];
  for (const id of messageIds) {
    try {
      const summary = await getEmailSummary(id);
      summaries.push(summary);
    } catch (error) {
      console.error(`[service-worker] Failed to get summary for ${id}`, error);
    }
  }

  if (summaries.length === 0) return { labeled: 0, skipped: 0 };

  // Classify using sender rules
  const results = classifyEmails(rules, summaries);
  const skipped = summaries.length - results.length;

  // Apply labels
  for (const result of results) {
    try {
      await applyLabel(result.emailId, result.label);
    } catch (error) {
      console.error(`[service-worker] Failed to label ${result.emailId}`, error);
    }
  }

  return { labeled: results.length, skipped };
}

async function getStatus(): Promise<{
  isRunning: boolean;
  lastRun: string | null;
  emailsLabeled: number;
}> {
  const isInitialRunComplete = await getStorage('isInitialRunComplete');
  return {
    isRunning: false,
    lastRun: isInitialRunComplete ? new Date().toISOString() : null,
    emailsLabeled: 0,
  };
}
