import { StorageData, StorageKey, DEFAULT_RULES } from './types';
import { DEFAULT_LABEL_PREFIX, DEFAULT_POLL_INTERVAL_MINUTES } from './constants';

const DEFAULTS: StorageData = {
  rules: DEFAULT_RULES,
  labelPrefix: DEFAULT_LABEL_PREFIX,
  lastProcessedHistoryId: '',
  labelMap: {},
  isInitialRunComplete: false,
  pollIntervalMinutes: DEFAULT_POLL_INTERVAL_MINUTES,
};

export async function getStorage<K extends StorageKey>(key: K): Promise<StorageData[K]> {
  try {
    const result = await chrome.storage.local.get(key);
    return (result[key] as StorageData[K]) ?? DEFAULTS[key];
  } catch (error) {
    console.error('[storage] Failed to get', key, error);
    return DEFAULTS[key];
  }
}

export async function setStorage<K extends StorageKey>(
  key: K,
  value: StorageData[K],
): Promise<void> {
  try {
    await chrome.storage.local.set({ [key]: value });
  } catch (error) {
    console.error('[storage] Failed to set', key, error);
    throw error;
  }
}

export async function getAllStorage(): Promise<StorageData> {
  try {
    const result = await chrome.storage.local.get(null);
    return { ...DEFAULTS, ...result } as StorageData;
  } catch (error) {
    console.error('[storage] Failed to get all storage', error);
    return DEFAULTS;
  }
}
