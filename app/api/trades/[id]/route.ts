import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const getDataFilePath = () => path.join(process.cwd(), 'data', 'trades.json');

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const formData = await request.formData();
    
    const pair = formData.get('pair') as string;
    const date = formData.get('date') as string;
    const pnl = parseFloat(formData.get('pnl') as string);
    const rr = formData.get('rr') as string || '';
    const lotSize = formData.get('lotSize') as string || '';
    const notes = formData.get('notes') as string;
    const screenshot = formData.get('screenshot') as File | null;
    const week = formData.get('week') as string;

    if (!pair || !date || isNaN(pnl) || !week) {
        return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const dataFilePath = getDataFilePath();
    const data = await fs.readFile(dataFilePath, 'utf8');
    const trades = JSON.parse(data);
    
    const tradeIndex = trades.findIndex((t: any) => t.id === id);
    if (tradeIndex === -1) {
      return NextResponse.json({ error: 'Trade not found' }, { status: 404 });
    }

    // Handle new screenshot upload if provided
    let screenshotPath = trades[tradeIndex].screenshot; // Keep existing by default
    if (screenshot && screenshot.size > 0) {
      const bytes = await screenshot.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const filename = `${Date.now()}-${screenshot.name.replace(/\s/g, '_')}`;
      const uploadDir = path.join(process.cwd(), 'public', 'uploads');
      const filepath = path.join(uploadDir, filename);
      await fs.writeFile(filepath, buffer);
      screenshotPath = `/uploads/${filename}`;
    }

    // Update the trade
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

    await fs.writeFile(dataFilePath, JSON.stringify(trades, null, 2));

    return NextResponse.json({ trade: trades[tradeIndex] }, { status: 200 });
  } catch (error) {
    console.error('Error updating trade:', error);
    return NextResponse.json({ error: 'Failed to update trade' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const dataFilePath = getDataFilePath();
    const data = await fs.readFile(dataFilePath, 'utf8');
    const trades = JSON.parse(data);

    const initialLength = trades.length;
    const updatedTrades = trades.filter((t: any) => t.id !== id);

    if (updatedTrades.length === initialLength) {
      return NextResponse.json({ error: 'Trade not found' }, { status: 404 });
    }

    await fs.writeFile(dataFilePath, JSON.stringify(updatedTrades, null, 2));
    return NextResponse.json({ success: true, message: 'Trade deleted successfully' });
  } catch (error) {
    console.error('Error deleting trade:', error);
    return NextResponse.json({ error: 'Failed to delete trade' }, { status: 500 });
  }
}

