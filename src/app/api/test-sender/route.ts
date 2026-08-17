import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST(req: NextRequest) {
  try {
    const { email, appCode } = await req.json();

    if (!email || !appCode) {
      return NextResponse.json({ error: 'Email and app code required' }, { status: 400 });
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: email, pass: appCode },
    });

    await transporter.verify();
    transporter.close();

    return NextResponse.json({ success: true, message: 'Connection successful' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: msg }, { status: 200 });
  }
}
