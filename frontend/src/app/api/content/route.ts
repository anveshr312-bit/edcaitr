import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import defaultContent from '../../../data/siteContent.json';

export const dynamic = 'force-dynamic';

function getContentFilePath() {
  const possiblePaths = [
    path.join(process.cwd(), 'src/data/siteContent.json'),
    path.join(process.cwd(), 'frontend/src/data/siteContent.json'),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return possiblePaths[0];
}

export async function GET() {
  try {
    const filePath = getContentFilePath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      return NextResponse.json(JSON.parse(data));
    }
  } catch (err) {
    console.error('Error reading siteContent.json:', err);
  }
  return NextResponse.json(defaultContent);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid content payload' }, { status: 400 });
    }

    const payload = {
      summit: body.summit || defaultContent.summit,
      speakers: Array.isArray(body.speakers) ? body.speakers : defaultContent.speakers,
      investors: Array.isArray(body.investors) ? body.investors : defaultContent.investors,
      lastUpdated: new Date().toISOString(),
    };

    const serialized = JSON.stringify(payload, null, 2);

    const filePath = getContentFilePath();
    try {
      fs.writeFileSync(filePath, serialized, 'utf8');
    } catch (e) {
      console.warn('Could not write to siteContent.json:', e);
    }

    try {
      const publicDir = path.dirname(PUBLIC_CONTENT_PATH);
      if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
      }
      fs.writeFileSync(PUBLIC_CONTENT_PATH, serialized, 'utf8');
    } catch (e) {
      console.warn('Could not write to public/data/siteContent.json:', e);
    }

    return NextResponse.json({ ok: true, message: 'Content saved successfully', data: payload });
  } catch (err: any) {
    console.error('Failed to update site content:', err);
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}
