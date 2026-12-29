import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

const getNotesFilePath = () => path.join(process.cwd(), 'data', 'notes.json');

async function readNotes(): Promise<Record<string, any>> {
  const filePath = getNotesFilePath();
  try {
    const data = await fs.readFile(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      await fs.writeFile(filePath, JSON.stringify({}, null, 2));
      return {};
    }
    console.error('Error reading notes:', error);
    return {};
  }
}

async function writeNotes(notes: Record<string, any>): Promise<void> {
  const filePath = getNotesFilePath();
  await fs.writeFile(filePath, JSON.stringify(notes, null, 2));
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const week = searchParams.get('week');
    const accountId = searchParams.get('accountId') || 'acc_1';
    const notes = await readNotes();

    if (week) {
      const key = `${accountId}:${week}`;
      const note = notes[key] || (accountId === 'acc_1' ? notes[week] : null) || null;
      return NextResponse.json({ note });
    }

    // Filter notes for specific accountId
    const accountNotes: Record<string, any> = {};
    for (const [key, val] of Object.entries(notes)) {
      if (key.startsWith(`${accountId}:`)) {
        const actualWeek = key.split(':')[1];
        accountNotes[actualWeek] = val;
      } else if (!key.includes(':') && accountId === 'acc_1') {
        accountNotes[key] = val;
      }
    }

    return NextResponse.json({ notes: accountNotes });
  } catch (error) {
    console.error('Error handling GET /api/notes:', error);
    return NextResponse.json({ error: 'Failed to retrieve notes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { week, content, mistakes, wins, rulesAdherence, tags, accountId = 'acc_1' } = body;

    if (!week) {
      return NextResponse.json({ error: 'Week is required' }, { status: 400 });
    }

    const notes = await readNotes();
    const updatedNote = {
      week,
      accountId,
      content: content || '',
      mistakes: mistakes || '',
      wins: wins || '',
      rulesAdherence: rulesAdherence || 'Followed',
      tags: Array.isArray(tags) ? tags : [],
      updatedAt: new Date().toISOString(),
    };

    const key = `${accountId}:${week}`;
    notes[key] = updatedNote;
    if (accountId === 'acc_1') {
      notes[week] = updatedNote; // keep legacy key synced for acc_1
    }

    await writeNotes(notes);

    return NextResponse.json({ success: true, note: updatedNote });
  } catch (error) {
    console.error('Error handling POST /api/notes:', error);
    return NextResponse.json({ error: 'Failed to save note' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const week = searchParams.get('week');
    const accountId = searchParams.get('accountId') || 'acc_1';

    if (!week) {
      return NextResponse.json({ error: 'Week is required' }, { status: 400 });
    }

    const notes = await readNotes();
    const key = `${accountId}:${week}`;
    if (notes[key]) {
      delete notes[key];
    }
    if (accountId === 'acc_1' && notes[week]) {
      delete notes[week];
    }
    await writeNotes(notes);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error handling DELETE /api/notes:', error);
    return NextResponse.json({ error: 'Failed to delete note' }, { status: 500 });
  }
}
