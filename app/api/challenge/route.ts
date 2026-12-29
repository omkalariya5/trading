import { NextResponse } from 'next/server';
import {
  DEFAULT_CHALLENGE,
  getStorageMode,
  readChallenge,
  writeChallenge,
} from '@/lib/storage';

export async function GET() {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ ...DEFAULT_CHALLENGE, storageMode });
  }

  try {
    const challenge = await readChallenge();
    return NextResponse.json(challenge);
  } catch (error) {
    console.error('Error reading challenge settings:', error);
    return NextResponse.json(DEFAULT_CHALLENGE);
  }
}

export async function POST(request: Request) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode });
  }

  try {
    const body = await request.json();

    const initialBalance = parseFloat(body.initialBalance);
    const maxDailyLossPercent = parseFloat(body.maxDailyLossPercent);
    const maxOverallLossPercent = parseFloat(body.maxOverallLossPercent);
    const profitTargetPercent = parseFloat(body.profitTargetPercent);

    if (
      isNaN(initialBalance) ||
      isNaN(maxDailyLossPercent) ||
      isNaN(maxOverallLossPercent) ||
      isNaN(profitTargetPercent)
    ) {
      return NextResponse.json({ error: 'Invalid settings data' }, { status: 400 });
    }

    const challenge = {
      initialBalance,
      maxDailyLossPercent,
      maxOverallLossPercent,
      profitTargetPercent,
    };

    await writeChallenge(challenge);
    return NextResponse.json({ challenge, storageMode }, { status: 200 });
  } catch (error) {
    console.error('Error saving challenge:', error);
    return NextResponse.json(
      { error: 'Failed to save challenge settings' },
      { status: 500 }
    );
  }
}
