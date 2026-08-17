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
    const { channelId, name, target, subject, body, imageUrl, fileUrl, isFree, price } = await req.json();

    if (!channelId?.trim() || !name?.trim()) {
      return NextResponse.json({ error: 'Channel ID and method name are required' }, { status: 400 });
    }

    // Verify channel exists
    const channelSnap = await get(ref(db, `channels/${channelId}`));
    if (!channelSnap.exists()) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 });
    }

    const channelData = channelSnap.val() as Record<string, unknown>;
    if (channelData.banned) {
      return NextResponse.json({ error: 'Channel is banned' }, { status: 403 });
    }

    const newRef = push(ref(db, `channels/${channelId}/methods`));
    await set(newRef, {
      name: name.trim(),
      target: (target || '').trim(),
      subject: (subject || '').trim(),
      body: (body || '').trim(),
      imageUrl: (imageUrl || '').trim(),
      fileUrl: (fileUrl || '').trim(),
      isFree: !!isFree,
      price: typeof price === 'number' ? price : 0,
      uploadedAt: Date.now(),
    });

    return NextResponse.json({ success: true, message: 'Method added', methodId: newRef.key });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
