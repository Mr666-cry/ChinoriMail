import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, ref, get } from 'firebase/database';
import { initializeApp, getApps } from 'firebase/app';

const firebaseConfig = {
  apiKey: "AIzaSyByXv08gFFtlW5cStMaOjFEkK-EybTFzA8",
  authDomain: "chat-samudev.firebaseapp.com",
  databaseURL: "https://chat-samudev-default-rtdb.firebaseio.com",
  projectId: "chat-samudev",
  storageBucket: "chat-samudev.appspot.com",
  messagingSenderId: "753343096382",
  appId: "1:753343096382:android:5174bd75dce635ff4d936f"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getDatabase(app);

export async function POST(req: NextRequest) {
  try {
    const { username, code } = await req.json();

    if (!username?.trim() || !code?.trim()) {
      return NextResponse.json({ error: 'Username and code are required' }, { status: 400 });
    }

    const uname = username.trim().toLowerCase();
    const inputCode = code.trim();

    const snap = await get(ref(db, `users/${uname}`));
    if (!snap.exists()) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const userData = snap.val() as Record<string, unknown>;
    const storedCode = (userData.twoFactorCode as string) || '';

    if (storedCode === inputCode) {
      return NextResponse.json({ success: true, message: '2FA verification successful' });
    }

    return NextResponse.json({ error: 'Invalid verification code' }, { status: 401 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
