import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// Helper to get path to data file
const getDataFilePath = () => path.join(process.cwd(), 'data', 'trades.json');

const getAccountsFilePath = () => path.join(process.cwd(), 'data', 'accounts.json');

async function getActiveAccountId(): Promise<string> {
  try {
    const accPath = getAccountsFilePath();
    const data = await fs.readFile(accPath, 'utf8');
    const parsed = JSON.parse(data);
    return parsed.activeAccountId || 'acc_1';
  } catch {
    return 'acc_1';
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get('accountId');
    const filePath = getDataFilePath();
    const data = await fs.readFile(filePath, 'utf8');
    let trades = JSON.parse(data);

    // Normalize each trade to ensure accountId is present
    trades = trades.map((t: any) => ({
      ...t,
      accountId: t.accountId || 'acc_1',
    }));

    if (accountId && accountId !== 'all') {
      trades = trades.filter((t: any) => t.accountId === accountId);
    }

    return NextResponse.json({ trades });
  } catch (error) {
    console.error('Error reading trades:', error);
    return NextResponse.json({ error: 'Failed to read trades' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    
    // Parse fields
    const pair = formData.get('pair') as string;
    const date = formData.get('date') as string;
    const pnl = parseFloat(formData.get('pnl') as string);
    const rr = formData.get('rr') as string || '';
    const lotSize = formData.get('lotSize') as string || '';
    const notes = formData.get('notes') as string;
    const screenshot = formData.get('screenshot') as File | null;
    const week = formData.get('week') as string;
    let accountId = formData.get('accountId') as string;

    if (!accountId) {
      accountId = await getActiveAccountId();
    }

    if (!pair || !date || isNaN(pnl) || !week) {
        return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    let screenshotPath = '';

    if (screenshot && screenshot.size > 0) {
      const bytes = await screenshot.arrayBuffer();
      const buffer = Buffer.from(bytes);
      
      // Generate unique filename
      const filename = `${Date.now()}-${screenshot.name.replace(/\s/g, '_')}`;
      const uploadDir = path.join(process.cwd(), 'public', 'uploads');
      const filepath = path.join(uploadDir, filename);
      
      await fs.writeFile(filepath, buffer);
      screenshotPath = `/uploads/${filename}`;
    }

    const newTrade = {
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
      createdAt: new Date().toISOString()
    };

    const dataFilePath = getDataFilePath();
    const data = await fs.readFile(dataFilePath, 'utf8');
    const trades = JSON.parse(data);
    
    trades.unshift(newTrade); // Add to beginning
    
    await fs.writeFile(dataFilePath, JSON.stringify(trades, null, 2));

    return NextResponse.json({ trade: newTrade }, { status: 201 });
  } catch (error) {
    console.error('Error saving trade:', error);
    return NextResponse.json({ error: 'Failed to save trade' }, { status: 500 });
  }
}
