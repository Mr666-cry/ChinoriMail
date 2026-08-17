'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Radio, Trash2, Pencil, Users, FileText, Ban, Eye } from 'lucide-react';
import { ref, onValue, push, set, remove, update, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type ChannelData, type ChannelMethod, type Language } from '@/lib/store';
import { toast } from 'sonner';

export default function AdminChannels() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [channels, setChannels] = useState<ChannelData[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<ChannelData | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showBan, setShowBan] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banAdminName, setBanAdminName] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchChannels = useCallback(() => {
    const unsub = onValue(ref(db, 'channels'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: ChannelData[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          const followers = v.followers ? Object.values(v.followers) : [];
          const methodsRaw = v.methods ? Object.entries(v.methods as Record<string, unknown>).map(([mid, mv]) => {
            const m = mv as Record<string, unknown>;
            return { id: mid, name: m.name as string, target: m.target as string, subject: m.subject as string, body: m.body as string, imageUrl: (m.imageUrl as string) || '', fileUrl: (m.fileUrl as string) || '', isFree: (m.isFree as boolean) || false, price: (m.price as number) || 0, uploadedAt: (m.uploadedAt as number) || 0 };
          }) : [];
          list.push({
            id, owner: v.owner as string, name: v.name as string, description: (v.description as string) || '',
            profilePic: (v.profilePic as string) || '', followers: followers as string[], methods: methodsRaw,
            banned: (v.banned as boolean) || false, banReason: (v.banReason as string) || '', bannedBy: (v.bannedBy as string) || '',
            createdAt: (v.createdAt as number) || 0,
          });
        });
        setChannels(list);
      } else {
        setChannels([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchChannels(); }, [fetchChannels]);

  const openDetail = (ch: ChannelData) => {
    setSelectedChannel(ch);
    setShowDetail(true);
  };

  const openBan = (ch: ChannelData) => {
    setSelectedChannel(ch);
    setBanReason('');
    setBanAdminName('');
    setShowBan(true);
  };

  const openEdit = (ch: ChannelData) => {
    setSelectedChannel(ch);
    setEditName(ch.name);
    setEditDesc(ch.description || '');
    setShowEdit(true);
  };

  const submitBan = async () => {
    if (!selectedChannel) return;
    const adminName = banAdminName.trim() || t(lang, 'defaultAdminName');
    await update(ref(db, `channels/${selectedChannel.id}`), {
      banned: true, banReason: banReason.trim(), bannedBy: adminName,
    });
    const notifRef = push(ref(db, `userNotifications/${selectedChannel.owner}`));
    await set(notifRef, {
      title: t(lang, 'banChannel'),
      body: `${t(lang, 'banReason')}: ${banReason.trim()}`,
      from: adminName, type: 'channel', createdAt: Date.now(), read: false,
    });
    setShowBan(false);
    toast.success(t(lang, 'banChannelSuccess'));
  };

  const saveEdit = async () => {
    if (!selectedChannel) return;
    setSaving(true);
    await update(ref(db, `channels/${selectedChannel.id}`), { name: editName.trim(), description: editDesc.trim() });
    setShowEdit(false); setSaving(false);
    toast.success(t(lang, 'channelUpdated'));
  };

  const deleteMethod = async (channelId: string, methodId: string) => {
    await remove(ref(db, `channels/${channelId}/methods/${methodId}`));
    toast.success(t(lang, 'methodDeleted'));
  };

  const deleteChannel = async (id: string) => {
    await remove(ref(db, `channels/${id}`));
    toast.success(t(lang, 'channelDeleted'));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Radio className="w-6 h-6 text-primary" /> {t(lang, 'channel')}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'channelMgmtDesc')}</p>
      </div>

      {channels.length > 0 ? (
        <div className="space-y-2">
          {channels.map((ch) => (
            <Card key={ch.id} className={ch.banned ? 'border-red-500/30' : ''}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium truncate">{ch.name}</p>
                      {ch.banned && <Badge variant="destructive" className="text-xs">BANNED</Badge>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                      <span>@{ch.owner}</span>
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" />{ch.followers.length}</span>
                      <span className="flex items-center gap-1"><FileText className="w-3 h-3" />{ch.methods.length} {t(lang, 'methodsCount')}</span>
                    </div>
                    {ch.banned && ch.banReason && <p className="text-xs text-red-400 mt-0.5">{ch.banReason}</p>}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openDetail(ch)}><Eye className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(ch)}><Pencil className="w-4 h-4" /></Button>
                    {!ch.banned && (
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openBan(ch)}><Ban className="w-4 h-4 text-destructive" /></Button>
                    )}
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteChannel(ch.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-4">
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noChannels')}</p>
          </CardContent>
        </Card>
      )}

      {/* Channel Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{t(lang, 'channelDetails')}: {selectedChannel?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            <div className="text-sm space-y-1">
              <p><span className="text-muted-foreground">{t(lang, 'channelOwner')}:</span> @{selectedChannel?.owner}</p>
              <p><span className="text-muted-foreground">{t(lang, 'followers')}:</span> {selectedChannel?.followers.length}</p>
              <p><span className="text-muted-foreground">{t(lang, 'channel')}:</span> {selectedChannel?.description || '-'}</p>
            </div>
            <div className="border-t pt-3">
              <p className="text-sm font-medium mb-2">{t(lang, 'uploadMethod')} ({selectedChannel?.methods.length})</p>
              {selectedChannel?.methods.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t(lang, 'noResults')}</p>
              ) : (
                <div className="space-y-2">
                  {selectedChannel?.methods.map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-2 rounded-md bg-secondary/50 border border-border">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{m.name}</p>
                        {m.subject && <p className="text-xs text-muted-foreground truncate">{m.subject}</p>}
                      </div>
                      <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => deleteMethod(selectedChannel.id, m.id)}>
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetail(false)}>{t(lang, 'close')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Channel Dialog */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t(lang, 'edit')} {t(lang, 'channel')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t(lang, 'channel')}</Label><Input value={editName} onChange={(e) => setEditName(e.target.value)} /></div>
            <div className="space-y-1"><Label>{t(lang, 'description')}</Label><Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} rows={3} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEdit(false)}>{t(lang, 'cancel')}</Button>
            <Button onClick={saveEdit} disabled={saving}>{saving ? t(lang, 'saving') : t(lang, 'save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ban Channel Dialog */}
      <Dialog open={showBan} onOpenChange={setShowBan}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t(lang, 'banChannel')}: {selectedChannel?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>{t(lang, 'reason')}</Label>
              <Textarea value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder={t(lang, 'reason')} rows={4} />
            </div>
            <div className="space-y-1">
              <Label>{t(lang, 'adminName')}</Label>
              <Input value={banAdminName} onChange={(e) => setBanAdminName(e.target.value)} placeholder={t(lang, 'defaultAdminName')} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBan(false)}>{t(lang, 'cancel')}</Button>
            <Button variant="destructive" onClick={submitBan}>{t(lang, 'submit')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}