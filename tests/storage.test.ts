import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock chrome.storage.local
const mockStorage: Record<string, unknown> = {};

const chromeMock = {
  storage: {
    local: {
      get: vi.fn((key: string) => Promise.resolve({ [key]: mockStorage[key] })),
      set: vi.fn((items: Record<string, unknown>) => {
        Object.assign(mockStorage, items);
        return Promise.resolve();
      }),
    },
  },
};

vi.stubGlobal('chrome', chromeMock);

// Import after mocking
const { getStorage, setStorage } = await import('../src/common/storage');

describe('storage helpers', () => {
  beforeEach(() => {
    Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
    vi.clearAllMocks();
  });

  it('should return default rules when none stored', async () => {
    const rules = await getStorage('rules');
    expect(rules.length).toBeGreaterThan(0);
    expect(rules[0]).toHaveProperty('pattern');
    expect(rules[0]).toHaveProperty('label');
  });

  it('should return stored value when key exists', async () => {
    mockStorage['labelPrefix'] = 'Custom/';
    const result = await getStorage('labelPrefix');
    expect(result).toBe('Custom/');
  });

  it('should persist value via setStorage', async () => {
    await setStorage('pollIntervalMinutes', 10);
    expect(chromeMock.storage.local.set).toHaveBeenCalledWith({ pollIntervalMinutes: 10 });
  });

  it('should return default prefix when none stored', async () => {
    const prefix = await getStorage('labelPrefix');
    expect(prefix).toBe('Smart/');
  });
});
