import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import defaultContent from '../../../data/siteContent.json';

export const dynamic = 'force-dynamic';

const CONTENT_FILE = path.join(process.cwd(), 'src', 'data', 'siteContent.json');
const PUBLIC_FILE = path.join(process.cwd(), 'public', 'data', 'siteContent.json');

export async function GET() {
  try {
    if (fs.existsSync(CONTENT_FILE)) {
      const data = fs.readFileSync(CONTENT_FILE, 'utf8');
      return NextResponse.json(JSON.parse(data), {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      });
    }
  } catch (err) {
    console.error('Error reading siteContent.json:', err);
  }
  return NextResponse.json(defaultContent, {
    headers: {
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid content payload' }, { status: 400 });
    }

    const payload = {
      ...defaultContent,
      ...body,
      lastUpdated: new Date().toISOString(),
    };

    const serialized = JSON.stringify(payload, null, 2);

    try {
      if (fs.existsSync(path.dirname(CONTENT_FILE))) {
        fs.writeFileSync(CONTENT_FILE, serialized, 'utf8');
      }
    } catch (e) {
      console.warn('Could not write to siteContent.json:', e);
    }

    try {
      const publicDir = path.dirname(PUBLIC_FILE);
      if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
      }
      fs.writeFileSync(PUBLIC_FILE, serialized, 'utf8');
    } catch (e) {
      console.warn('Could not write to public/data/siteContent.json:', e);
    }

    return NextResponse.json({ ok: true, message: 'Content saved successfully', data: payload });
  } catch (err: any) {
    console.error('Failed to update site content:', err);
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}

