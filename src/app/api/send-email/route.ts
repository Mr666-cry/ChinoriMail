import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST(req: NextRequest) {
  try {
    const { to, subject, body, senders, count } = await req.json();

    if (!to || !subject || !body || !senders || senders.length === 0) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (!count || count < 1 || count > 10) {
      return NextResponse.json({ error: 'Count must be between 1 and 10' }, { status: 400 });
    }

    const results: { email: string; success: boolean; error?: string; sent: number }[] = [];

    for (const sender of senders) {
      let transporter: nodemailer.Transporter | null = null;
      try {
        transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: sender.email,
            pass: sender.appCode,
          },
        });

        await transporter.verify();

        let successCount = 0;
        for (let i = 0; i < count; i++) {
          try {
            await transporter.sendMail({
              from: `"${sender.email.split('@')[0]}" <${sender.email}>`,
              to,
              subject,
              html: body.replace(/\n/g, '<br>'),
            });
            successCount++;
          } catch {
            // individual send failure
          }
          // small delay between sends
          if (i < count - 1) await new Promise(r => setTimeout(r, 500));
        }

        results.push({ email: sender.email, success: true, sent: successCount });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ email: sender.email, success: false, error: msg, sent: 0 });
      } finally {
        transporter?.close();
      }
    }

    const totalSent = results.reduce((a, r) => a + r.sent, 0);
    return NextResponse.json({ success: true, results, totalSent });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
