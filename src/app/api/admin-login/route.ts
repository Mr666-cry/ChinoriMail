import { NextRequest, NextResponse } from 'next/server';

const ADMIN_CODE = process.env.ADMIN_ACCESS_CODE || 'SamXploit#123';

export async function POST(req: NextRequest) {
  try {
    const { code } = await req.json();
    if (code === ADMIN_CODE) {
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ success: false, error: 'Kode akses salah' }, { status: 401 });
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
