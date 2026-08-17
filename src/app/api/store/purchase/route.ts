import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, ref, get, update, push, set } from 'firebase/database';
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
    const { username, productId } = await req.json();

    if (!username?.trim() || !productId?.trim()) {
      return NextResponse.json({ error: 'Username and productId are required' }, { status: 400 });
    }

    const uname = username.trim().toLowerCase();

    // Get user data
    const userSnap = await get(ref(db, `users/${uname}`));
    if (!userSnap.exists()) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const userData = userSnap.val() as Record<string, unknown>;
    const userBalance = (userData.balance as number) || 0;

    // Get product data
    const productSnap = await get(ref(db, `storeProducts/${productId}`));
    if (!productSnap.exists()) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const productData = productSnap.val() as Record<string, unknown>;
    if (productData.active === false) {
      return NextResponse.json({ error: 'Product is not active' }, { status: 400 });
    }

    const price = (productData.price as number) || 0;

    // Check balance
    if (userBalance < price) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 });
    }

    // Deduct balance and apply product effects
    const newBalance = userBalance - price;
    const updates: Record<string, unknown> = { balance: newBalance };

    if (productData.type === 'role' && productData.roleGranted) {
      updates.role = productData.roleGranted;
    }

    if (productData.type === 'global_sender_access') {
      updates.globalSenderAccess = true;
    }

    await update(ref(db, `users/${uname}`), updates);

    // Create purchase record
    const purchaseRef = push(ref(db, 'purchases'));
    await set(purchaseRef, {
      username: uname,
      productName: productData.name,
      productType: productData.type,
      price,
      details: {
        roleGranted: productData.roleGranted || null,
      },
      createdAt: Date.now(),
    });

    return NextResponse.json({ success: true, message: 'Purchase successful', newBalance });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
