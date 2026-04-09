import { getStorage, setStorage } from '../common/storage';
import { SenderRule, DEFAULT_RULES } from '../common/types';

const form = document.getElementById('settings-form') as HTMLFormElement;
const labelPrefixInput = document.getElementById('label-prefix') as HTMLInputElement;
const pollIntervalInput = document.getElementById('poll-interval') as HTMLInputElement;
const rulesList = document.getElementById('rules-list') as HTMLDivElement;
const btnAddRule = document.getElementById('btn-add-rule') as HTMLButtonElement;
const saveStatus = document.getElementById('save-status') as HTMLSpanElement;

// ── Load saved settings ─────────────────────────────────────────────────────

async function loadSettings(): Promise<void> {
  const labelPrefix = await getStorage('labelPrefix');
  const pollInterval = await getStorage('pollIntervalMinutes');
  const rules = await getStorage('rules');

  labelPrefixInput.value = labelPrefix;
  pollIntervalInput.value = String(pollInterval);

  rulesList.innerHTML = '';
  if (rules.length === 0) {
    // Show defaults on first open
    for (const rule of DEFAULT_RULES) {
      addRuleRow(rule.pattern, rule.label);
    }
  } else {
    for (const rule of rules) {
      addRuleRow(rule.pattern, rule.label);
    }
  }
}

// ── Rule management ─────────────────────────────────────────────────────────

function addRuleRow(pattern = '', label = ''): void {
  const row = document.createElement('div');
  row.className = 'rule-row';
  row.innerHTML = `
    <input type="text" class="rule-pattern" placeholder="noreply@github.com or @domain.com" value="${escapeHtml(pattern)}">
    <span class="rule-arrow">&rarr;</span>
    <input type="text" class="rule-label" placeholder="Label name" value="${escapeHtml(label)}">
    <button type="button" class="btn-remove" title="Remove rule">&times;</button>
  `;

  const btnRemove = row.querySelector('.btn-remove') as HTMLButtonElement;
  btnRemove.addEventListener('click', () => row.remove());

  rulesList.appendChild(row);
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function collectRules(): SenderRule[] {
  const rows = Array.from(rulesList.querySelectorAll('.rule-row'));
  const rules: SenderRule[] = [];

  for (const row of rows) {
    const pattern = (row.querySelector('.rule-pattern') as HTMLInputElement).value.trim();
    const label = (row.querySelector('.rule-label') as HTMLInputElement).value.trim();

    if (pattern && label) {
      rules.push({ pattern, label });
    }
  }

  return rules;
}

btnAddRule.addEventListener('click', () => {
  addRuleRow();
  // Focus the new pattern input
  const lastRow = rulesList.lastElementChild as HTMLDivElement;
  (lastRow.querySelector('.rule-pattern') as HTMLInputElement).focus();
});

// ── Save settings ───────────────────────────────────────────────────────────

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  try {
    const labelPrefix = labelPrefixInput.value.trim() || 'Smart/';
    const pollInterval = Math.max(1, Math.min(60, Number(pollIntervalInput.value)));
    const rules = collectRules();

    await setStorage('rules', rules);
    await setStorage('labelPrefix', labelPrefix);
    await setStorage('pollIntervalMinutes', pollInterval);

    saveStatus.textContent = `Saved! ${rules.length} rules active.`;
    saveStatus.style.color = '#188038';
    setTimeout(() => {
      saveStatus.textContent = '';
    }, 2000);
  } catch (error) {
    console.error('[options] Failed to save settings', error);
    saveStatus.textContent = 'Failed to save';
    saveStatus.style.color = '#d93025';
  }
});

// ── Start ───────────────────────────────────────────────────────────────────

loadSettings();
