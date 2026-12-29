import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const filename = searchParams.get('file');

  if (!filename) {
    return new NextResponse('File parameter missing', { status: 400 });
  }

  try {
    // filename is expected to be something like "/uploads/123-ss.png"
    // Since it starts with a slash, we can just join it with 'public'
    // But to be safe on Windows, let's remove the leading slash if it exists
    const cleanFilename = filename.startsWith('/') ? filename.slice(1) : filename;
    const filePath = path.join(process.cwd(), 'public', cleanFilename);
    
    const fileBuffer = await fs.readFile(filePath);
    
    // Determine content type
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
  } catch (error) {
    return new NextResponse('Image not found: ' + filename, { status: 404 });
  }
}
