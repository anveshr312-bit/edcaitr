import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getUserContext, requireRole } from '../../../lib/auth/authorization';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/svg+xml',
]);

async function uploadToImageKit(file: File, cleanFileName: string): Promise<string | null> {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey || privateKey.includes('your-imagekit')) return null;

  const ikForm = new FormData();
  ikForm.append('file', file);
  ikForm.append('fileName', cleanFileName);
  ikForm.append('folder', '/ecell-aitr/site-content');
  ikForm.append('useUniqueFileName', 'true');

  const authHeader = `Basic ${Buffer.from(`${privateKey}:`).toString('base64')}`;
  const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
    method: 'POST',
    headers: { Authorization: authHeader },
    body: ikForm,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ImageKit upload failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { url?: string };
  return data.url ?? null;
}

export async function POST(req: Request) {
  try {
    const ctx = await getUserContext();
    const authErr = requireRole(ctx, 'core_team');
    if (authErr || !ctx) {
      return NextResponse.json(
        { error: authErr?.message ?? 'Authentication required.' },
        { status: authErr?.code === 'unauthenticated' ? 401 : 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'Image must be 5 MB or smaller.' }, { status: 400 });
    }

    if (file.type && !ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: 'Only PNG, JPG, WebP, AVIF, and SVG images are supported.' },
        { status: 400 }
      );
    }

    const origName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = path.extname(origName) || '.jpg';
    const base = path.basename(origName, ext);
    const cleanFileName = `${base}_${Date.now()}${ext}`;

    // Prefer ImageKit CDN so uploaded images persist across cloud deployments
    const cdnUrl = await uploadToImageKit(file, cleanFileName).catch(() => null);
    if (cdnUrl) {
      return NextResponse.json({
        ok: true,
        url: cdnUrl,
        storage: 'imagekit',
        fileName: cleanFileName,
        size: file.size,
      });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), 'public/uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, cleanFileName);
    fs.writeFileSync(filePath, buffer);

    return NextResponse.json({
      ok: true,
      url: `/uploads/${cleanFileName}`,
      storage: 'local',
      fileName: cleanFileName,
      size: buffer.length,
    });
  } catch (err: unknown) {
    console.error('File upload error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
