import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, ref, get, set } from 'firebase/database';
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
    const { username, password } = await req.json();

    if (!username?.trim() || !password?.trim()) {
      return NextResponse.json({ error: 'Username dan password harus diisi' }, { status: 400 });
    }

    const uname = username.trim().toLowerCase();

    if (uname.length < 3) {
      return NextResponse.json({ error: 'Username minimal 3 karakter' }, { status: 400 });
    }

    if (password.length < 4) {
      return NextResponse.json({ error: 'Password minimal 4 karakter' }, { status: 400 });
    }

    if (!/^[a-z0-9_]+$/.test(uname)) {
      return NextResponse.json({ error: 'Username hanya boleh huruf kecil, angka, dan underscore' }, { status: 400 });
    }

    const snap = await get(ref(db, `users/${uname}`));
    if (snap.exists()) {
      return NextResponse.json({ error: 'Username sudah digunakan' }, { status: 409 });
    }

    await set(ref(db, `users/${uname}`), {
      username: uname,
      password,
      displayName: uname,
      balance: 0,
      role: 'user',
      profilePic: '',
      language: 'id',
      twoFactorEnabled: false,
      createdAt: Date.now(),
    });

    return NextResponse.json({ success: true, message: 'Akun berhasil dibuat' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
