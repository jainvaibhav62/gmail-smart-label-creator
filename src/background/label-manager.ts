import { GMAIL_API_BASE } from '../common/constants';
import { getGmailToken } from '../common/auth';
import { getStorage, setStorage } from '../common/storage';
import { GmailLabel } from '../common/types';
import { listLabels, modifyMessageLabels } from './gmail-api';

export async function ensureLabelsExist(categories: string[], prefix: string): Promise<Record<string, string>> {
  const existingLabels = await listLabels();
  const labelMap = await getStorage('labelMap');
  const token = await getGmailToken(false);

  for (const category of categories) {
    const fullName = `${prefix}${category}`;

    // Check if we already have this label mapped
    if (labelMap[category]) {
      const stillExists = existingLabels.some((l) => l.id === labelMap[category]);
      if (stillExists) continue;
    }

    // Check if the label exists by name
    const existing = existingLabels.find((l) => l.name === fullName);
    if (existing) {
      labelMap[category] = existing.id;
      continue;
    }

    // Create the label
    const response = await fetch(`${GMAIL_API_BASE}/labels`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: fullName,
        labelListVisibility: 'labelShow',
        messageListVisibility: 'show',
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      console.error(`[label-manager] Failed to create label "${fullName}": ${body}`);
      continue;
    }

    const created: GmailLabel = await response.json();
    labelMap[category] = created.id;
  }

  await setStorage('labelMap', labelMap);
  return labelMap;
}

export async function applyLabel(messageId: string, category: string): Promise<void> {
  const labelMap = await getStorage('labelMap');
  const labelId = labelMap[category];

  if (!labelId) {
    console.error(`[label-manager] No label ID found for category "${category}"`);
    return;
  }

  await modifyMessageLabels(messageId, [labelId]);
}
