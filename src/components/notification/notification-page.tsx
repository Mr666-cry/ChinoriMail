'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bell, Trash2, CheckCheck, Calendar, User, Loader2 } from 'lucide-react';
import { ref, onValue, update, remove, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t } from '@/lib/store';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface UserNotification {
  id: string;
  title: string;
  body: string;
  from: string;
  type: string;
  read: boolean;
  createdAt: number;
}

function formatDate(ts: number, lang: string): string {
  if (!ts) return '-';
  const d = new Date(ts);
  return d.toLocaleDateString(lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NotificationPage() {
  const user = useAppStore((s) => s.user);
  const lang = user?.language || 'id';
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(() => {
    if (!user) return;
    const unsub = onValue(ref(db, `userNotifications/${user.username}`), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: UserNotification[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          list.push({
            id,
            title: (v.title as string) || '',
            body: (v.body as string) || '',
            from: (v.from as string) || '',
            type: (v.type as string) || 'system',
            read: (v.read as boolean) || false,
            createdAt: (v.createdAt as number) || 0,
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setNotifications(list);
      } else {
        setNotifications([]);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  useEffect(() => { return fetchNotifications(); }, [fetchNotifications]);

  const markAsRead = useCallback(async (notif: UserNotification) => {
    if (notif.read) return;
    await update(ref(db, `userNotifications/${user?.username}/${notif.id}`), { read: true });
  }, [user]);

  const deleteNotif = useCallback(async (notifId: string) => {
    await remove(ref(db, `userNotifications/${user?.username}/${notifId}`));
    toast.success(t(lang, 'deletedNotif'));
  }, [user, lang]);

  const clearAll = useCallback(async () => {
    if (!user) return;
    const snap = await get(ref(db, `userNotifications/${user.username}`));
    if (snap.exists()) {
      const data = snap.val();
      const updates: Record<string, null> = {};
      Object.keys(data).forEach((key) => {
        updates[key] = null;
      });
      await update(ref(db, `userNotifications/${user.username}`), updates);
      toast.success(t(lang, 'allNotifCleared'));
    }
  }, [user, lang]);

  const getTypeBadgeColor = (type: string) => {
    switch (type) {
      case 'purchase': return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'ban': return 'bg-red-500/10 text-red-500 border-red-500/20';
      case 'channel': return 'bg-primary/10 text-primary border-primary/20';
      default: return 'bg-secondary text-secondary-foreground';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bell className="w-6 h-6 text-primary" />
            {t(lang, 'notifPage')}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{t(lang, 'notifDesc')}</p>
        </div>
        {notifications.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="gap-2 shrink-0 text-destructive hover:text-destructive"
            onClick={clearAll}
          >
            <Trash2 className="w-4 h-4" />
            {t(lang, 'clearAll')}
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3 text-muted-foreground">
          <Bell className="w-12 h-12 opacity-40" />
          <p className="text-sm">{t(lang, 'noNotifications')}</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[70vh] overflow-y-auto">
          {notifications.map((notif) => (
            <Card
              key={notif.id}
              className={cn(
                'cursor-pointer transition-colors hover:bg-secondary/30',
                !notif.read && 'border-primary/40 bg-primary/[0.02]'
              )}
              onClick={() => markAsRead(notif)}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className={cn('text-sm font-medium truncate', !notif.read && 'font-bold')}>
                        {notif.title}
                      </p>
                      <Badge variant="outline" className={cn('shrink-0 text-[10px] px-1.5 py-0', getTypeBadgeColor(notif.type))}>
                        {notif.type}
                      </Badge>
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{notif.body}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(notif.createdAt, lang)}
                      </span>
                      {notif.from && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {notif.from}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    {!notif.read && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => { e.stopPropagation(); markAsRead(notif); }}
                      >
                        <CheckCheck className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={(e) => { e.stopPropagation(); deleteNotif(notif.id); }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
