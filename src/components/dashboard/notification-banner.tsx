'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { X, Megaphone } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BannerData {
  message: string;
  active: boolean;
}

export function NotificationBanner() {
  const [banner, setBanner] = useState<BannerData | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const lastBannerMsg = useRef('');

  useEffect(() => {
    const unsub = onValue(ref(db, 'notifications/banner'), (snap) => {
      if (snap.exists()) {
        const data = snap.val() as BannerData;
        if (data.message !== lastBannerMsg.current) {
          lastBannerMsg.current = data.message;
          setDismissed(false);
          setExiting(false);
        }
        setBanner(data);
      } else {
        setBanner(null);
      }
    });
    return () => unsub();
  }, []);

  const visible = banner?.active && !dismissed;

  const handleDismiss = useCallback(() => {
    setExiting(true);
    setTimeout(() => {
      setDismissed(true);
      setExiting(false);
    }, 300);
  }, []);

  if (!visible || !banner) return null;

  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-2.5 rounded-lg bg-primary/10 border border-primary/20',
        !exiting && 'notif-banner-enter'
      )}
      style={exiting ? {
        animation: 'banner-slide 0.3s ease-in reverse forwards',
        overflow: 'hidden',
      } : undefined}
    >
      <Megaphone className="w-4 h-4 text-primary shrink-0" />
      <p className="flex-1 text-sm text-primary font-medium truncate">{banner.message}</p>
      <button
        onClick={handleDismiss}
        className="p-1 rounded hover:bg-primary/20 shrink-0 transition-colors"
        aria-label="Close"
      >
        <X className="w-3.5 h-3.5 text-primary" />
      </button>
    </div>
  );
}