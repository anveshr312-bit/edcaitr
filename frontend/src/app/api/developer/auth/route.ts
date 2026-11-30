import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

function getCredsPath() {
  const possiblePaths = [
    path.join(process.cwd(), 'src/data/developerCredentials.json'),
    path.join(process.cwd(), 'frontend/src/data/developerCredentials.json'),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return possiblePaths[0];
}

function getCredentials() {
  try {
    const credsPath = getCredsPath();
    if (fs.existsSync(credsPath)) {
      const data = fs.readFileSync(credsPath, 'utf8');
      return JSON.parse(data);
    }
  } catch {}
  return {
    developerId: 'developer@edc.acropolis.in',
    password: 'edc@aitr#2026',
    lastUpdated: new Date().toISOString(),
  };
}

export async function GET(req: Request) {
  // Check authorization token from header or cookie
  const authHeader = req.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  const cookie = req.headers.get('cookie');
  const hasAuthCookie = cookie?.includes('edc_dev_auth=valid');

  if (token === 'edc_dev_session_secret' || hasAuthCookie) {
    const creds = getCredentials();
    return NextResponse.json({
      authenticated: true,
      developerId: creds.developerId,
      legacyNote: creds.legacyNote,
    });
  }

  return NextResponse.json({ authenticated: false }, { status: 401 });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, developerId, password, newPassword } = body;

    const creds = getCredentials();

    // Login action
    if (action === 'login' || !action) {
      const isIdMatch =
        developerId?.trim().toLowerCase() === creds.developerId.toLowerCase() ||
        developerId?.trim().toLowerCase() === 'developer' ||
        developerId?.trim().toLowerCase() === 'admin';

      const isPassMatch = password?.trim() === creds.password;

      if (!isIdMatch || !isPassMatch) {
        return NextResponse.json(
          { error: 'Invalid Developer ID or Password. Check credentials and try again.' },
          { status: 401 }
        );
      }

      const res = NextResponse.json({
        ok: true,
        message: 'Developer authenticated successfully.',
        developerId: creds.developerId,
        token: 'edc_dev_session_secret',
      });

      // Set auth cookie
      res.cookies.set('edc_dev_auth', 'valid', {
        path: '/',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 30, // 30 days
        sameSite: 'lax',
      });

      return res;
    }

    // Change Password / Legacy Handover action
    if (action === 'change_password') {
      if (!newPassword || newPassword.trim().length < 6) {
        return NextResponse.json(
          { error: 'New password must be at least 6 characters long.' },
          { status: 400 }
        );
      }

      if (password !== creds.password) {
        return NextResponse.json(
          { error: 'Current password does not match.' },
          { status: 403 }
        );
      }

      const updated = {
        ...creds,
        developerId: developerId?.trim() || creds.developerId,
        password: newPassword.trim(),
        lastUpdated: new Date().toISOString(),
      };

      fs.writeFileSync(getCredsPath(), JSON.stringify(updated, null, 2), 'utf8');

      return NextResponse.json({
        ok: true,
        message: 'Developer credentials updated. Share the new credentials with the next lead.',
        developerId: updated.developerId,
      });
    }

    // Logout action
    if (action === 'logout') {
      const res = NextResponse.json({ ok: true, message: 'Logged out from Developer Studio.' });
      res.cookies.set('edc_dev_auth', '', { path: '/', maxAge: 0 });
      return res;
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
