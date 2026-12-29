import { NextResponse } from 'next/server';
import {
  getStorageMode,
  readTrades,
  saveScreenshot,
  writeTrades,
} from '@/lib/storage';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode });
  }

  try {
    const { id } = await params;
    const formData = await request.formData();

    const pair = (formData.get('pair') as string) || '';
    const date = (formData.get('date') as string) || '';
    const pnl = parseFloat(formData.get('pnl') as string);
    const rr = (formData.get('rr') as string) || '';
    const lotSize = (formData.get('lotSize') as string) || '';
    const notes = (formData.get('notes') as string) || '';
    const screenshot = formData.get('screenshot') as File | null;
    const week = (formData.get('week') as string) || '';

    if (!pair || !date || isNaN(pnl) || !week) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const trades = await readTrades();
    const tradeIndex = trades.findIndex((t) => t.id === id);
    if (tradeIndex === -1) {
      return NextResponse.json({ error: 'Trade not found' }, { status: 404 });
    }

    let screenshotPath = trades[tradeIndex].screenshot;
    let warning: string | undefined;

    if (screenshot && screenshot.size > 0) {
      const saved = await saveScreenshot(screenshot);
      if (saved.url) {
        screenshotPath = saved.url;
      }
      warning = saved.warning;
    }

    trades[tradeIndex] = {
      ...trades[tradeIndex],
      accountId: trades[tradeIndex].accountId || 'acc_1',
      pair,
      date,
      pnl,
      rr,
      lotSize,
      notes,
      screenshot: screenshotPath,
      week,
    };

    await writeTrades(trades);

    return NextResponse.json(
      { trade: trades[tradeIndex], storageMode, ...(warning ? { warning } : {}) },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error updating trade:', error);
    return NextResponse.json({ error: 'Failed to update trade' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode });
  }

  try {
    const { id } = await params;
    const trades = await readTrades();

    const initialLength = trades.length;
    const updatedTrades = trades.filter((t) => t.id !== id);

    if (updatedTrades.length === initialLength) {
      return NextResponse.json({ error: 'Trade not found' }, { status: 404 });
    }

    await writeTrades(updatedTrades);
    return NextResponse.json({
      success: true,
      storageMode,
      message: 'Trade deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting trade:', error);
    return NextResponse.json({ error: 'Failed to delete trade' }, { status: 500 });
  }
}
