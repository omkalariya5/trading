import { NextResponse } from 'next/server';
import {
  Trade,
  getStorageMode,
  readAccounts,
  readTrades,
  saveScreenshot,
  writeTrades,
} from '@/lib/storage';

async function getActiveAccountId(): Promise<string> {
  try {
    const parsed = await readAccounts();
    return parsed.activeAccountId || 'acc_1';
  } catch {
    return 'acc_1';
  }
}

export async function GET(request: Request) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode, trades: [] });
  }

  try {
    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get('accountId');
    let trades = await readTrades();

    trades = trades.map((t) => ({
      ...t,
      accountId: t.accountId || 'acc_1',
    }));

    if (accountId && accountId !== 'all') {
      trades = trades.filter((t) => t.accountId === accountId);
    }

    return NextResponse.json({ trades, storageMode });
  } catch (error) {
    console.error('Error reading trades:', error);
    return NextResponse.json({ error: 'Failed to read trades' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode });
  }

  try {
    const formData = await request.formData();

    const pair = (formData.get('pair') as string) || '';
    const date = (formData.get('date') as string) || '';
    const pnl = parseFloat(formData.get('pnl') as string);
    const rr = (formData.get('rr') as string) || '';
    const lotSize = (formData.get('lotSize') as string) || '';
    const notes = (formData.get('notes') as string) || '';
    const screenshot = formData.get('screenshot') as File | null;
    const week = (formData.get('week') as string) || '';
    let accountId = (formData.get('accountId') as string) || '';

    if (!accountId) {
      accountId = await getActiveAccountId();
    }

    if (!pair || !date || isNaN(pnl) || !week) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    let screenshotPath = '';
    let warning: string | undefined;

    if (screenshot && screenshot.size > 0) {
      const saved = await saveScreenshot(screenshot);
      screenshotPath = saved.url;
      warning = saved.warning;
    }

    const newTrade: Trade = {
      id: Date.now().toString(),
      accountId,
      pair,
      date,
      pnl,
      rr,
      lotSize,
      notes,
      screenshot: screenshotPath,
      week,
      createdAt: new Date().toISOString(),
    };

    const trades = await readTrades();
    trades.unshift(newTrade);
    await writeTrades(trades);

    return NextResponse.json(
      { trade: newTrade, storageMode, ...(warning ? { warning } : {}) },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error saving trade:', error);
    return NextResponse.json({ error: 'Failed to save trade' }, { status: 500 });
  }
}
