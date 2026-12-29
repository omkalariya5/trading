import { NextResponse } from 'next/server';
import {
  Account,
  getStorageMode,
  readAccounts,
  writeAccounts,
} from '@/lib/storage';

export async function GET() {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({
      storageMode,
      activeAccountId: 'acc_1',
      accounts: [],
    });
  }

  try {
    const data = await readAccounts();
    return NextResponse.json({ ...data, storageMode });
  } catch (error) {
    console.error('Error in GET /api/accounts:', error);
    return NextResponse.json({ error: 'Failed to fetch accounts' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode });
  }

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
      return NextResponse.json(
        { error: 'Account name and valid initial balance are required' },
        { status: 400 }
      );
    }

    const data = await readAccounts();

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
      name: String(name).trim(),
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
        storageMode,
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
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode });
  }

  try {
    const body = await request.json();
    const data = await readAccounts();

    if (body.activeAccountId) {
      const exists = data.accounts.some((a) => a.id === body.activeAccountId);
      if (!exists) {
        return NextResponse.json({ error: 'Account not found' }, { status: 404 });
      }
      data.activeAccountId = body.activeAccountId;
      await writeAccounts(data);
      return NextResponse.json({
        success: true,
        storageMode,
        activeAccountId: data.activeAccountId,
        accounts: data.accounts,
      });
    }

    if (body.id) {
      const index = data.accounts.findIndex((a) => a.id === body.id);
      if (index === -1) {
        return NextResponse.json({ error: 'Account not found' }, { status: 404 });
      }

      data.accounts[index] = {
        ...data.accounts[index],
        ...(body.name ? { name: String(body.name).trim() } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.initialBalance !== undefined
          ? { initialBalance: parseFloat(body.initialBalance) }
          : {}),
        ...(body.maxDailyLossPercent !== undefined
          ? { maxDailyLossPercent: parseFloat(body.maxDailyLossPercent) }
          : {}),
        ...(body.maxOverallLossPercent !== undefined
          ? { maxOverallLossPercent: parseFloat(body.maxOverallLossPercent) }
          : {}),
        ...(body.profitTargetPercent !== undefined
          ? { profitTargetPercent: parseFloat(body.profitTargetPercent) }
          : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      };

      await writeAccounts(data);
      return NextResponse.json({
        success: true,
        storageMode,
        account: data.accounts[index],
        accounts: data.accounts,
      });
    }

    return NextResponse.json(
      { error: 'Missing activeAccountId or account id' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error updating account:', error);
    return NextResponse.json({ error: 'Failed to update account' }, { status: 500 });
  }
}
