import { getGmailToken } from '../common/auth';
import { getStorage } from '../common/storage';
import { ExtensionMessage } from '../common/types';
import { DEFAULT_MAX_BULK_EMAILS } from '../common/constants';

const statusText = document.getElementById('status-text') as HTMLParagraphElement;
const btnBulkLabel = document.getElementById('btn-bulk-label') as HTMLButtonElement;
const btnLogin = document.getElementById('btn-login') as HTMLButtonElement;
const btnOptions = document.getElementById('btn-options') as HTMLAnchorElement;
const progressDiv = document.getElementById('progress') as HTMLDivElement;
const progressFill = document.getElementById('progress-fill') as HTMLDivElement;
const progressText = document.getElementById('progress-text') as HTMLParagraphElement;
const rulesCount = document.getElementById('rules-count') as HTMLSpanElement;

// ── Initialize ──────────────────────────────────────────────────────────────

async function init(): Promise<void> {
  const rules = await getStorage('rules');
  rulesCount.textContent = `${rules.length} rules active`;

  if (rules.length === 0) {
    statusText.textContent = 'Add sender rules in Settings to get started.';
    btnBulkLabel.disabled = true;
  } else {
    const isComplete = await getStorage('isInitialRunComplete');
    if (isComplete) {
      statusText.textContent = 'Auto-labeling is active. New emails are labeled automatically.';
    } else {
      statusText.textContent = 'Ready to label your emails. Click "Label All Emails" to start.';
    }
  }
}

// ── Event Listeners ─────────────────────────────────────────────────────────

btnLogin.addEventListener('click', async () => {
  try {
    btnLogin.disabled = true;
    btnLogin.textContent = 'Connecting...';
    await getGmailToken(true);
    btnLogin.textContent = 'Connected';
    statusText.textContent = 'Gmail connected. You can now label your emails.';
  } catch (error) {
    console.error('[popup] Login failed', error);
    btnLogin.textContent = 'Connect Gmail';
    btnLogin.disabled = false;
    const msg = error instanceof Error ? error.message : String(error);
    statusText.textContent = `Failed: ${msg}`;
  }
});

btnBulkLabel.addEventListener('click', async () => {
  try {
    btnBulkLabel.disabled = true;
    btnBulkLabel.textContent = 'Labeling...';
    progressDiv.classList.remove('hidden');

    const message: ExtensionMessage = {
      type: 'START_BULK_LABEL',
      maxEmails: DEFAULT_MAX_BULK_EMAILS,
    };

    await chrome.runtime.sendMessage(message);
  } catch (error) {
    console.error('[popup] Failed to start bulk labeling', error);
    btnBulkLabel.disabled = false;
    btnBulkLabel.textContent = 'Label All Emails';
    statusText.textContent = 'Failed to start labeling. Check the console for details.';
  }
});

btnOptions.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// ── Listen for progress updates from service worker ─────────────────────────

chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
  if (message.type === 'BULK_LABEL_PROGRESS') {
    const percent = Math.round((message.processed / message.total) * 100);
    progressFill.style.width = `${percent}%`;
    progressText.textContent = `${message.processed} / ${message.total} emails processed`;
  }

  if (message.type === 'BULK_LABEL_COMPLETE') {
    btnBulkLabel.textContent = 'Done!';
    progressFill.style.width = '100%';
    statusText.textContent = `Labeled ${message.labeled} emails (${message.skipped} skipped). Auto-labeling is now active.`;

    if (message.errors > 0) {
      progressText.textContent += ` (${message.errors} errors)`;
    }
  }
});

// ── Start ───────────────────────────────────────────────────────────────────

init().catch((error) => {
  console.error('[popup] init() failed', error);
  const msg = error instanceof Error ? error.message : String(error);
  if (statusText) statusText.textContent = `Init error: ${msg}`;
});
