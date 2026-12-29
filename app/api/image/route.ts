import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filename = searchParams.get('file');

  if (!filename) {
    return new NextResponse('File parameter missing', { status: 400 });
  }

  if (filename.startsWith('http://') || filename.startsWith('https://')) {
    return NextResponse.redirect(filename);
  }

  try {
    const uploadsRoot = path.resolve(process.cwd(), 'public', 'uploads');
    const cleanFilename = path.basename(filename);
    const filePath = path.resolve(uploadsRoot, cleanFilename);

    if (!filePath.startsWith(uploadsRoot + path.sep)) {
      return new NextResponse('Invalid file path', { status: 400 });
    }

    const fileBuffer = await fs.readFile(filePath);

    let contentType = 'image/jpeg';
    if (filePath.endsWith('.png')) contentType = 'image/png';
    else if (filePath.endsWith('.gif')) contentType = 'image/gif';
    else if (filePath.endsWith('.webp')) contentType = 'image/webp';

    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new NextResponse('Image not found: ' + filename, { status: 404 });
  }
}
