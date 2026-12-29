export type StorageMode = 'redis' | 'filesystem' | 'local-browser';

export type LocalAccount = {
  id: string;
  name: string;
  initialBalance: number;
  maxDailyLossPercent: number;
  maxOverallLossPercent: number;
  profitTargetPercent: number;
  status: 'active' | 'breached' | 'passed' | 'archived';
  createdAt: string;
  breachedAt?: string;
  notes?: string;
};

export type LocalAccountsData = {
  activeAccountId: string;
  accounts: LocalAccount[];
};

export type LocalChallenge = {
  initialBalance: number;
  maxDailyLossPercent: number;
  maxOverallLossPercent: number;
  profitTargetPercent: number;
};

export type LocalTrade = {
  id: string;
  accountId?: string;
  pair: string;
  date: string;
  pnl: number;
  rr?: string;
  lotSize?: string;
  notes: string;
  screenshot: string;
  week: string;
  createdAt: string;
};

export type LocalWeeklyNote = {
  week: string;
  accountId?: string;
  content: string;
  mistakes: string;
  wins: string;
  rulesAdherence: string;
  tags: string[];
  updatedAt: string;
};

const KEYS = {
  accounts: 'tj_accounts',
  challenge: 'tj_challenge',
  trades: 'tj_trades',
  notes: 'tj_notes',
} as const;

export const DEFAULT_LOCAL_CHALLENGE: LocalChallenge = {
  initialBalance: 5000,
  maxDailyLossPercent: 5,
  maxOverallLossPercent: 10,
  profitTargetPercent: 8,
};

function defaultAccounts(): LocalAccountsData {
  return {
    activeAccountId: 'acc_1',
    accounts: [
      {
        id: 'acc_1',
        name: 'Account #1 (5K)',
        initialBalance: DEFAULT_LOCAL_CHALLENGE.initialBalance,
        maxDailyLossPercent: DEFAULT_LOCAL_CHALLENGE.maxDailyLossPercent,
        maxOverallLossPercent: DEFAULT_LOCAL_CHALLENGE.maxOverallLossPercent,
        profitTargetPercent: DEFAULT_LOCAL_CHALLENGE.profitTargetPercent,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(
  key: string,
  value: unknown
): { ok: true } | { ok: false; error: string } {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Browser storage is unavailable.' };
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === 'QuotaExceededError' ||
        error.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return {
      ok: false,
      error: isQuota
        ? 'Browser storage is full. Try saving without a screenshot, delete older trades, or connect Upstash Redis + Vercel Blob in Vercel.'
        : 'Failed to save to browser storage.',
    };
  }
}

export function loadLocalAccounts(): LocalAccountsData {
  const data = safeRead<LocalAccountsData | null>(KEYS.accounts, null);
  if (data && Array.isArray(data.accounts) && data.accounts.length > 0) {
    return data;
  }
  const initial = defaultAccounts();
  safeWrite(KEYS.accounts, initial);
  return initial;
}

export function saveLocalAccounts(data: LocalAccountsData) {
  const result = safeWrite(KEYS.accounts, data);
  const active = data.accounts.find((a) => a.id === data.activeAccountId);
  if (active) {
    safeWrite(KEYS.challenge, {
      initialBalance: active.initialBalance,
      maxDailyLossPercent: active.maxDailyLossPercent,
      maxOverallLossPercent: active.maxOverallLossPercent,
      profitTargetPercent: active.profitTargetPercent,
    });
  }
  return result;
}

export function loadLocalChallenge(): LocalChallenge {
  return safeRead<LocalChallenge>(KEYS.challenge, DEFAULT_LOCAL_CHALLENGE);
}

export function saveLocalChallenge(challenge: LocalChallenge) {
  const result = safeWrite(KEYS.challenge, challenge);
  const accountsData = loadLocalAccounts();
  const idx = accountsData.accounts.findIndex(
    (a) => a.id === accountsData.activeAccountId
  );
  if (idx !== -1) {
    accountsData.accounts[idx] = {
      ...accountsData.accounts[idx],
      ...challenge,
    };
    safeWrite(KEYS.accounts, accountsData);
  }
  return result;
}

export function loadLocalTrades(): LocalTrade[] {
  const trades = safeRead<LocalTrade[]>(KEYS.trades, []);
  return Array.isArray(trades)
    ? trades.map((t) => ({ ...t, accountId: t.accountId || 'acc_1' }))
    : [];
}

export function saveLocalTrades(trades: LocalTrade[]) {
  return safeWrite(KEYS.trades, trades);
}

export function loadLocalNotesAll(): Record<string, LocalWeeklyNote> {
  return safeRead<Record<string, LocalWeeklyNote>>(KEYS.notes, {});
}

export function filterLocalNotesForAccount(
  allNotes: Record<string, LocalWeeklyNote>,
  accountId: string
): Record<string, LocalWeeklyNote> {
  const result: Record<string, LocalWeeklyNote> = {};
  for (const [key, val] of Object.entries(allNotes)) {
    if (key.startsWith(`${accountId}:`)) {
      result[key.split(':')[1]] = val;
    } else if (!key.includes(':') && accountId === 'acc_1') {
      result[key] = val;
    }
  }
  return result;
}

export function saveLocalNotesAll(notes: Record<string, LocalWeeklyNote>) {
  return safeWrite(KEYS.notes, notes);
}

export function getScreenshotUrl(screenshot: string): string {
  if (!screenshot) return '';
  if (
    screenshot.startsWith('http://') ||
    screenshot.startsWith('https://') ||
    screenshot.startsWith('data:')
  ) {
    return screenshot;
  }
  return `/api/image?file=${encodeURIComponent(screenshot)}`;
}

export function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image preview.'));
      img.onload = () => {
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
