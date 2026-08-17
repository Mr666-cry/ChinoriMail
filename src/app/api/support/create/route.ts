import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, ref, push, set, get } from 'firebase/database';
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
    const { username, displayName, title, description, photoUrl } = await req.json();

    if (!username?.trim() || !title?.trim()) {
      return NextResponse.json({ error: 'Username and title are required' }, { status: 400 });
    }

    const uname = username.trim().toLowerCase();

    // Verify user exists
    const userSnap = await get(ref(db, `users/${uname}`));
    if (!userSnap.exists()) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const newRef = push(ref(db, 'supportTickets'));
    await set(newRef, {
      username: uname,
      displayName: (displayName || uname).trim(),
      title: title.trim(),
      description: (description || '').trim(),
      photoUrl: (photoUrl || '').trim(),
      status: 'open',
      replies: {},
      createdAt: Date.now(),
    });

    return NextResponse.json({ success: true, message: 'Ticket created', ticketId: newRef.key });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
