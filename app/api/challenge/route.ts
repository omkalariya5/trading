import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const getChallengeFilePath = () => path.join(process.cwd(), 'data', 'challenge.json');

export async function GET() {
  try {
    const filePath = getChallengeFilePath();
    const data = await fs.readFile(filePath, 'utf8');
    const challenge = JSON.parse(data);
    return NextResponse.json(challenge);
  } catch (error) {
    console.error('Error reading challenge settings:', error);
    // Return defaults if file fails
    return NextResponse.json({
      initialBalance: 5000,
      maxDailyLossPercent: 5,
      maxOverallLossPercent: 10,
      profitTargetPercent: 8
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    
    const initialBalance = parseFloat(body.initialBalance);
    const maxDailyLossPercent = parseFloat(body.maxDailyLossPercent);
    const maxOverallLossPercent = parseFloat(body.maxOverallLossPercent);
    const profitTargetPercent = parseFloat(body.profitTargetPercent);

    if (isNaN(initialBalance) || isNaN(maxDailyLossPercent) || isNaN(maxOverallLossPercent) || isNaN(profitTargetPercent)) {
        return NextResponse.json({ error: 'Invalid settings data' }, { status: 400 });
    }

    const challenge = {
      initialBalance,
      maxDailyLossPercent,
      maxOverallLossPercent,
      profitTargetPercent
    };

    const filePath = getChallengeFilePath();
    await fs.writeFile(filePath, JSON.stringify(challenge, null, 2));

    // Also update the active account in accounts.json
    try {
      const accountsFilePath = path.join(process.cwd(), 'data', 'accounts.json');
      const accData = await fs.readFile(accountsFilePath, 'utf8');
      const parsed = JSON.parse(accData);
      if (parsed.activeAccountId && Array.isArray(parsed.accounts)) {
        const activeIdx = parsed.accounts.findIndex((a: any) => a.id === parsed.activeAccountId);
        if (activeIdx !== -1) {
          parsed.accounts[activeIdx] = {
            ...parsed.accounts[activeIdx],
            initialBalance,
            maxDailyLossPercent,
            maxOverallLossPercent,
            profitTargetPercent,
          };
          await fs.writeFile(accountsFilePath, JSON.stringify(parsed, null, 2));
        }
      }
    } catch (e) {
      console.error('Error syncing accounts.json from challenge POST:', e);
    }

    return NextResponse.json({ challenge }, { status: 200 });
  } catch (error) {
    console.error('Error saving challenge:', error);
    return NextResponse.json({ error: 'Failed to save challenge settings' }, { status: 500 });
  }
}
