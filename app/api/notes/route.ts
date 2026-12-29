import { NextResponse } from 'next/server';
import {
  WeeklyNote,
  getStorageMode,
  readNotes,
  writeNotes,
} from '@/lib/storage';

export async function GET(request: Request) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode, notes: {} });
  }

  try {
    const { searchParams } = new URL(request.url);
    const week = searchParams.get('week');
    const accountId = searchParams.get('accountId') || 'acc_1';
    const notes = await readNotes();

    if (week) {
      const key = `${accountId}:${week}`;
      const note = notes[key] || (accountId === 'acc_1' ? notes[week] : null) || null;
      return NextResponse.json({ note, storageMode });
    }

    const accountNotes: Record<string, WeeklyNote> = {};
    for (const [key, val] of Object.entries(notes)) {
      if (key.startsWith(`${accountId}:`)) {
        const actualWeek = key.split(':')[1];
        accountNotes[actualWeek] = val;
      } else if (!key.includes(':') && accountId === 'acc_1') {
        accountNotes[key] = val;
      }
    }

    return NextResponse.json({ notes: accountNotes, storageMode });
  } catch (error) {
    console.error('Error handling GET /api/notes:', error);
    return NextResponse.json({ error: 'Failed to retrieve notes' }, { status: 500 });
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
      week,
      content,
      mistakes,
      wins,
      rulesAdherence,
      tags,
      accountId = 'acc_1',
    } = body;

    if (!week) {
      return NextResponse.json({ error: 'Week is required' }, { status: 400 });
    }

    const notes = await readNotes();
    const updatedNote: WeeklyNote = {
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
      notes[week] = updatedNote;
    }

    await writeNotes(notes);

    return NextResponse.json({ success: true, note: updatedNote, storageMode });
  } catch (error) {
    console.error('Error handling POST /api/notes:', error);
    return NextResponse.json({ error: 'Failed to save note' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const storageMode = getStorageMode();
  if (storageMode === 'local-browser') {
    return NextResponse.json({ storageMode });
  }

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

    return NextResponse.json({ success: true, storageMode });
  } catch (error) {
    console.error('Error handling DELETE /api/notes:', error);
    return NextResponse.json({ error: 'Failed to delete note' }, { status: 500 });
  }
}
