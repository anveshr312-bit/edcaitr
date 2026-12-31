import { NextResponse } from 'next/server';
import QRCode from 'qrcode';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = (searchParams.get('token') ?? '').trim();

  if (!token || token.length > 200) {
    return NextResponse.json({ error: 'Invalid QR token.' }, { status: 400 });
  }

  try {
    const pngBuffer = await QRCode.toBuffer(token, {
      type: 'png',
      width: 320,
      margin: 2,
      color: { dark: '#111318', light: '#FFFFFF' },
    });

    return new NextResponse(new Uint8Array(pngBuffer), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to generate QR image.' }, { status: 500 });
  }
}
