import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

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

const getAccountsFilePath = () => path.join(process.cwd(), 'data', 'accounts.json');
const getChallengeFilePath = () => path.join(process.cwd(), 'data', 'challenge.json');

async function readAccounts(): Promise<AccountsData> {
  const filePath = getAccountsFilePath();
  try {
    const data = await fs.readFile(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      // Initialize with default
      let defaultBalance = 5000;
      let maxDaily = 5;
      let maxOverall = 10;
      let profitTarget = 8;

      try {
        const cData = await fs.readFile(getChallengeFilePath(), 'utf8');
        const c = JSON.parse(cData);
        if (c.initialBalance) defaultBalance = c.initialBalance;
        if (c.maxDailyLossPercent) maxDaily = c.maxDailyLossPercent;
        if (c.maxOverallLossPercent) maxOverall = c.maxOverallLossPercent;
        if (c.profitTargetPercent) profitTarget = c.profitTargetPercent;
      } catch {}

      const initialData: AccountsData = {
        activeAccountId: 'acc_1',
        accounts: [
          {
            id: 'acc_1',
            name: 'Account #1 (5K)',
            initialBalance: defaultBalance,
            maxDailyLossPercent: maxDaily,
            maxOverallLossPercent: maxOverall,
            profitTargetPercent: profitTarget,
            status: 'breached',
            createdAt: '2026-09-01T00:00:00.000Z',
            breachedAt: '2026-09-21T11:35:12.199Z',
          },
        ],
      };
      await fs.writeFile(filePath, JSON.stringify(initialData, null, 2));
      return initialData;
    }
    console.error('Error reading accounts.json:', error);
    throw error;
  }
}

async function writeAccounts(data: AccountsData): Promise<void> {
  const filePath = getAccountsFilePath();
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));

  // Also sync challenge.json with active account
  const activeAcc = data.accounts.find((a) => a.id === data.activeAccountId);
  if (activeAcc) {
    const challenge = {
      initialBalance: activeAcc.initialBalance,
      maxDailyLossPercent: activeAcc.maxDailyLossPercent,
      maxOverallLossPercent: activeAcc.maxOverallLossPercent,
      profitTargetPercent: activeAcc.profitTargetPercent,
    };
    try {
      await fs.writeFile(getChallengeFilePath(), JSON.stringify(challenge, null, 2));
    } catch (e) {
      console.error('Failed to sync challenge.json:', e);
    }
  }
}

export async function GET() {
  try {
    const data = await readAccounts();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error in GET /api/accounts:', error);
    return NextResponse.json({ error: 'Failed to fetch accounts' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      name,
      initialBalance,
      maxDailyLossPercent,
      maxOverallLossPercent,
      profitTargetPercent,
      markPreviousBreached = true,
    } = body;

    if (!name || isNaN(Number(initialBalance))) {
      return NextResponse.json({ error: 'Account name and valid initial balance are required' }, { status: 400 });
    }

    const data = await readAccounts();

    // Mark previous active account as breached if requested
    if (markPreviousBreached && data.activeAccountId) {
      const prevAcc = data.accounts.find((a) => a.id === data.activeAccountId);
      if (prevAcc && prevAcc.status === 'active') {
        prevAcc.status = 'breached';
        prevAcc.breachedAt = new Date().toISOString();
      }
    }

    const newAccountId = `acc_${Date.now()}`;
    const newAccount: Account = {
      id: newAccountId,
      name: name.trim(),
      initialBalance: parseFloat(initialBalance),
      maxDailyLossPercent: parseFloat(maxDailyLossPercent) || 5,
      maxOverallLossPercent: parseFloat(maxOverallLossPercent) || 10,
      profitTargetPercent: parseFloat(profitTargetPercent) || 8,
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    data.accounts.unshift(newAccount);
    data.activeAccountId = newAccountId;

    await writeAccounts(data);

    return NextResponse.json(
      {
        success: true,
        account: newAccount,
        activeAccountId: newAccountId,
        accounts: data.accounts,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating account:', error);
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const data = await readAccounts();

    // Case 1: Switching active account
    if (body.activeAccountId) {
      const exists = data.accounts.some((a) => a.id === body.activeAccountId);
      if (!exists) {
        return NextResponse.json({ error: 'Account not found' }, { status: 404 });
      }
      data.activeAccountId = body.activeAccountId;
      await writeAccounts(data);
      return NextResponse.json({ success: true, activeAccountId: data.activeAccountId, accounts: data.accounts });
    }

    // Case 2: Updating an account's details
    if (body.id) {
      const index = data.accounts.findIndex((a) => a.id === body.id);
      if (index === -1) {
        return NextResponse.json({ error: 'Account not found' }, { status: 404 });
      }

      data.accounts[index] = {
        ...data.accounts[index],
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.initialBalance !== undefined ? { initialBalance: parseFloat(body.initialBalance) } : {}),
        ...(body.maxDailyLossPercent !== undefined ? { maxDailyLossPercent: parseFloat(body.maxDailyLossPercent) } : {}),
        ...(body.maxOverallLossPercent !== undefined ? { maxOverallLossPercent: parseFloat(body.maxOverallLossPercent) } : {}),
        ...(body.profitTargetPercent !== undefined ? { profitTargetPercent: parseFloat(body.profitTargetPercent) } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      };

      await writeAccounts(data);
      return NextResponse.json({ success: true, account: data.accounts[index], accounts: data.accounts });
    }

    return NextResponse.json({ error: 'Missing activeAccountId or account id' }, { status: 400 });
  } catch (error) {
    console.error('Error updating account:', error);
    return NextResponse.json({ error: 'Failed to update account' }, { status: 500 });
  }
}
