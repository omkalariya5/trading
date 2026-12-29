import { promises as fs } from 'fs';
import path from 'path';
import { Redis } from '@upstash/redis';
import { put } from '@vercel/blob';

export type Account = {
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

export type AccountsData = {
  activeAccountId: string;
  accounts: Account[];
};

export type ChallengeSettings = {
  initialBalance: number;
  maxDailyLossPercent: number;
  maxOverallLossPercent: number;
  profitTargetPercent: number;
};

export type WeeklyNote = {
  week: string;
  accountId?: string;
  content: string;
  mistakes: string;
  wins: string;
  rulesAdherence: string;
  tags: string[];
  updatedAt: string;
};

export type Trade = {
  id: string;
  accountId: string;
  pair: string;
  date: string;
  pnl: number;
  rr: string;
  lotSize: string;
  notes: string;
  screenshot: string;
  week: string;
  createdAt: string;
};

export type StorageMode = 'redis' | 'filesystem' | 'local-browser';

export const DEFAULT_CHALLENGE: ChallengeSettings = {
  initialBalance: 5000,
  maxDailyLossPercent: 5,
  maxOverallLossPercent: 10,
  profitTargetPercent: 8,
};

const REDIS_KEYS = {
  accounts: 'tj:accounts',
  challenge: 'tj:challenge',
  notes: 'tj:notes',
  trades: 'tj:trades',
} as const;

const dataDir = () => path.join(process.cwd(), 'data');
const accountsFile = () => path.join(dataDir(), 'accounts.json');
const challengeFile = () => path.join(dataDir(), 'challenge.json');
const notesFile = () => path.join(dataDir(), 'notes.json');
const tradesFile = () => path.join(dataDir(), 'trades.json');

export function hasRedisConfig(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

export function hasBlobConfig(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function isVercel(): boolean {
  return Boolean(process.env.VERCEL);
}

export function getStorageMode(): StorageMode {
  if (hasRedisConfig()) return 'redis';
  if (!isVercel()) return 'filesystem';
  return 'local-browser';
}

let _redis: Redis | null = null;
function getRedis(): Redis {
  if (!_redis) {
    _redis = Redis.fromEnv();
  }
  return _redis;
}

function isEnoent(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'ENOENT'
  );
}

async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(value, null, 2), 'utf8');
}

function makeDefaultAccounts(challenge: ChallengeSettings): AccountsData {
  return {
    activeAccountId: 'acc_1',
    accounts: [
      {
        id: 'acc_1',
        name: `Account #1 (${challenge.initialBalance >= 1000 ? `${challenge.initialBalance / 1000}K` : `$${challenge.initialBalance}`})`,
        initialBalance: challenge.initialBalance,
        maxDailyLossPercent: challenge.maxDailyLossPercent,
        maxOverallLossPercent: challenge.maxOverallLossPercent,
        profitTargetPercent: challenge.profitTargetPercent,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

export async function readChallenge(): Promise<ChallengeSettings> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const stored = await getRedis().get<ChallengeSettings>(REDIS_KEYS.challenge);
    return stored ?? DEFAULT_CHALLENGE;
  }

  try {
    const raw = await fs.readFile(challengeFile(), 'utf8');
    return JSON.parse(raw) as ChallengeSettings;
  } catch (error) {
    if (isEnoent(error)) {
      return DEFAULT_CHALLENGE;
    }
    console.error('Error reading challenge.json:', error);
    return DEFAULT_CHALLENGE;
  }
}

export async function writeChallenge(challenge: ChallengeSettings): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    await getRedis().set(REDIS_KEYS.challenge, challenge);
  } else if (mode === 'filesystem') {
    await writeJsonFile(challengeFile(), challenge);
  }

  // Sync active account parameters
  const accountsData = await readAccounts();
  const activeIdx = accountsData.accounts.findIndex(
    (a) => a.id === accountsData.activeAccountId
  );
  if (activeIdx !== -1) {
    accountsData.accounts[activeIdx] = {
      ...accountsData.accounts[activeIdx],
      initialBalance: challenge.initialBalance,
      maxDailyLossPercent: challenge.maxDailyLossPercent,
      maxOverallLossPercent: challenge.maxOverallLossPercent,
      profitTargetPercent: challenge.profitTargetPercent,
    };
    if (mode === 'redis') {
      await getRedis().set(REDIS_KEYS.accounts, accountsData);
    } else if (mode === 'filesystem') {
      await writeJsonFile(accountsFile(), accountsData);
    }
  }
}

export async function readAccounts(): Promise<AccountsData> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const stored = await getRedis().get<AccountsData>(REDIS_KEYS.accounts);
    if (stored && Array.isArray(stored.accounts) && stored.accounts.length > 0) {
      return stored;
    }
    const challenge = await readChallenge();
    const initial = makeDefaultAccounts(challenge);
    await getRedis().set(REDIS_KEYS.accounts, initial);
    return initial;
  }

  try {
    const raw = await fs.readFile(accountsFile(), 'utf8');
    return JSON.parse(raw) as AccountsData;
  } catch (error) {
    if (isEnoent(error)) {
      const challenge = await readChallenge();
      const initial = makeDefaultAccounts(challenge);
      if (mode === 'filesystem') {
        await writeJsonFile(accountsFile(), initial);
      }
      return initial;
    }
    console.error('Error reading accounts.json:', error);
    throw error;
  }
}

export async function writeAccounts(data: AccountsData): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    await getRedis().set(REDIS_KEYS.accounts, data);
  } else if (mode === 'filesystem') {
    await writeJsonFile(accountsFile(), data);
  }

  const activeAcc = data.accounts.find((a) => a.id === data.activeAccountId);
  if (activeAcc) {
    const challenge: ChallengeSettings = {
      initialBalance: activeAcc.initialBalance,
      maxDailyLossPercent: activeAcc.maxDailyLossPercent,
      maxOverallLossPercent: activeAcc.maxOverallLossPercent,
      profitTargetPercent: activeAcc.profitTargetPercent,
    };
    try {
      if (mode === 'redis') {
        await getRedis().set(REDIS_KEYS.challenge, challenge);
      } else if (mode === 'filesystem') {
        await writeJsonFile(challengeFile(), challenge);
      }
    } catch (e) {
      console.error('Failed to sync challenge settings:', e);
    }
  }
}

export async function readNotes(): Promise<Record<string, WeeklyNote>> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const stored = await getRedis().get<Record<string, WeeklyNote>>(REDIS_KEYS.notes);
    return stored ?? {};
  }

  try {
    const raw = await fs.readFile(notesFile(), 'utf8');
    return JSON.parse(raw) as Record<string, WeeklyNote>;
  } catch (error) {
    if (isEnoent(error)) {
      if (mode === 'filesystem') {
        await writeJsonFile(notesFile(), {});
      }
      return {};
    }
    console.error('Error reading notes.json:', error);
    return {};
  }
}

export async function writeNotes(notes: Record<string, WeeklyNote>): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    await getRedis().set(REDIS_KEYS.notes, notes);
  } else if (mode === 'filesystem') {
    await writeJsonFile(notesFile(), notes);
  }
}

export async function readTrades(): Promise<Trade[]> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const stored = await getRedis().get<Trade[]>(REDIS_KEYS.trades);
    return Array.isArray(stored) ? stored : [];
  }

  try {
    const raw = await fs.readFile(tradesFile(), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Trade[]) : [];
  } catch (error) {
    if (isEnoent(error)) {
      if (mode === 'filesystem') {
        await writeJsonFile(tradesFile(), []);
      }
      return [];
    }
    console.error('Error reading trades.json:', error);
    throw error;
  }
}

export async function writeTrades(trades: Trade[]): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    await getRedis().set(REDIS_KEYS.trades, trades);
  } else if (mode === 'filesystem') {
    await writeJsonFile(tradesFile(), trades);
  }
}

export async function saveScreenshot(
  screenshot: File
): Promise<{ url: string; warning?: string }> {
  const safeName = screenshot.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filename = `${Date.now()}-${safeName}`;

  if (hasBlobConfig()) {
    const blob = await put(`trades/${filename}`, screenshot, {
      access: 'public',
    });
    return { url: blob.url };
  }

  if (!isVercel()) {
    const bytes = await screenshot.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), buffer);
    return { url: `/uploads/${filename}` };
  }

  return {
    url: '',
    warning:
      'Trade saved, but screenshot was skipped because Vercel Blob storage (BLOB_READ_WRITE_TOKEN) is not configured.',
  };
}
