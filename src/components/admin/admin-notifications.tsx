'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Bell, Plus, Trash2, Megaphone, Users } from 'lucide-react';
import { ref, onValue, push, set, remove, get, update } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type Language } from '@/lib/store';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface BannerData {
  title: string;
  body: string;
  active: boolean;
}

interface Notification {
  id: string;
  title: string;
  body: string;
  from: string;
  targetUsers: string;
  createdAt: number;
}

export default function AdminNotifications() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [banner, setBanner] = useState<BannerData>({ title: '', body: '', active: false });
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifFrom, setNotifFrom] = useState('');
  const [notifTarget, setNotifTarget] = useState<'all' | 'specific'>('all');
  const [notifUsername, setNotifUsername] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(() => {
    const unsub1 = onValue(ref(db, 'notifications/banner'), (snap) => {
      if (snap.exists()) {
        const data = snap.val() as BannerData;
        setBanner(data);
      }
    });
    const unsub2 = onValue(ref(db, 'notifications'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: Notification[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          if (id === 'banner') return;
          const v = val as Record<string, unknown>;
          list.push({ id, title: v.title as string, body: v.body as string, from: v.from as string, targetUsers: v.targetUsers as string, createdAt: v.createdAt as number });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setNotifications(list);
      } else {
        setNotifications([]);
      }
    });
    return () => { unsub1(); unsub2(); };
  }, []);

  useEffect(() => { return fetchData(); }, [fetchData]);

  const saveBanner = async () => {
    await set(ref(db, 'notifications/banner'), { title: banner.title, body: banner.body, active: banner.active });
    toast.success(t(lang, 'bannerSaved'));
  };

  const sendNotification = async () => {
    if (!notifTitle.trim() || !notifBody.trim()) return;
    setSaving(true);
    const notifData = {
      title: notifTitle.trim(),
      body: notifBody.trim(),
      from: notifFrom.trim(),
      targetUsers: notifTarget === 'all' ? 'all' : notifUsername.trim(),
      createdAt: Date.now(),
    };

    const newRef = push(ref(db, 'notifications'));
    await set(newRef, notifData);

    if (notifTarget === 'all') {
      const usersSnap = await get(ref(db, 'users'));
      if (usersSnap.exists()) {
        const users = usersSnap.val();
        const updates: Record<string, unknown> = {};
        Object.keys(users).forEach((username) => {
          const userNotifRef = push(ref(db, `userNotifications/${username}`));
          updates[`userNotifications/${username}/${userNotifRef.key}`] = {
            title: notifTitle.trim(),
            body: notifBody.trim(),
            from: notifFrom.trim(),
            type: 'system',
            createdAt: Date.now(),
            read: false,
          };
        });
        if (Object.keys(updates).length > 0) {
          await update(ref(db), updates);
        }
      }
    } else if (notifUsername.trim()) {
      const userNotifRef = push(ref(db, `userNotifications/${notifUsername.trim()}`));
      await set(userNotifRef, {
        title: notifTitle.trim(),
        body: notifBody.trim(),
        from: notifFrom.trim(),
        type: 'system',
        createdAt: Date.now(),
        read: false,
      });
    }

    setNotifTitle(''); setNotifBody(''); setNotifFrom(''); setNotifUsername('');
    setShowCreate(false); setSaving(false);
    toast.success(t(lang, 'notificationSent'));
  };

  const deleteNotification = async (id: string) => {
    await remove(ref(db, `notifications/${id}`));
    toast.success(t(lang, 'notificationDeleted'));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Bell className="w-6 h-6 text-primary" /> {t(lang, 'notifications')}</h1>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 mr-1" />{t(lang, 'createNotification')}</Button>
      </div>

      {/* Banner */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Megaphone className="w-4 h-4" /> {t(lang, 'bannerNotification')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>{t(lang, 'bannerTitle')}</Label>
            <Input value={banner.title} onChange={(e) => setBanner((prev) => ({ ...prev, title: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>{t(lang, 'bannerBody')}</Label>
            <Textarea value={banner.body} onChange={(e) => setBanner((prev) => ({ ...prev, body: e.target.value }))} rows={3} />
          </div>
          <div className="flex items-center justify-between">
            <Label>{t(lang, 'bannerActiveLabel')}</Label>
            <Switch checked={banner.active} onCheckedChange={(checked) => setBanner((prev) => ({ ...prev, active: checked }))} />
          </div>
          <Button onClick={saveBanner} size="sm">{t(lang, 'saveBanner')}</Button>
        </CardContent>
      </Card>

      {/* Sent Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Users className="w-4 h-4" /> {t(lang, 'sentNotifications')}</CardTitle>
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noNotifications')}</p>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="flex items-start justify-between gap-2 p-3 rounded-lg bg-secondary/50 border border-border">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{n.body}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <span>{n.from || '-'}</span>
                      <span>{n.createdAt ? format(n.createdAt, 'dd/MM/yyyy HH:mm') : ''}</span>
                      <span className="text-primary">{n.targetUsers === 'all' ? t(lang, 'allUsers') : `@${n.targetUsers}`}</span>
                    </div>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => deleteNotification(n.id)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Notification Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t(lang, 'createNotification')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t(lang, 'bannerTitle')}</Label><Input value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} /></div>
            <div className="space-y-1"><Label>{t(lang, 'bannerBody')}</Label><Textarea value={notifBody} onChange={(e) => setNotifBody(e.target.value)} rows={4} /></div>
            <div className="space-y-1"><Label>{t(lang, 'fromField')}</Label><Input value={notifFrom} onChange={(e) => setNotifFrom(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>{t(lang, 'target')}</Label>
              <Select value={notifTarget} onValueChange={(v) => setNotifTarget(v as 'all' | 'specific')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t(lang, 'allUsers')}</SelectItem>
                  <SelectItem value="specific">{t(lang, 'specificUser')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {notifTarget === 'specific' && (
              <div className="space-y-1"><Label>{t(lang, 'targetUser')}</Label><Input value={notifUsername} onChange={(e) => setNotifUsername(e.target.value)} placeholder="username" /></div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>{t(lang, 'cancel')}</Button>
            <Button onClick={sendNotification} disabled={saving}>{saving ? t(lang, 'sending') : t(lang, 'submit')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}