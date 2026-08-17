'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Radio, Users, FileText, ArrowLeft, ShoppingCart, Loader2, Plus } from 'lucide-react';
import { ref, onValue, push, set, get, update, remove } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type ChannelData, type ChannelMethod } from '@/lib/store';
import { toast } from 'sonner';
function formatRp(n: number): string {
  return 'Rp.' + n.toLocaleString('id-ID');
}

export default function ChannelPage() {
  const { user, setUser, showFloating } = useAppStore();
  const lang = user?.language || 'id';
  const [channels, setChannels] = useState<ChannelData[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<ChannelData | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [createPic, setCreatePic] = useState('');
  const [creating, setCreating] = useState(false);
  const [buyingMethodId, setBuyingMethodId] = useState<string | null>(null);

  const fetchChannels = useCallback(() => {
    const unsub = onValue(ref(db, 'channels'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: ChannelData[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          if (v.banned) return;
          const followersArr: string[] = v.followers
            ? Object.keys(v.followers as Record<string, unknown>)
            : [];
          const methodsRaw = v.methods
            ? Object.entries(v.methods as Record<string, unknown>).map(([mid, mv]) => {
                const m = mv as Record<string, unknown>;
                return {
                  id: mid,
                  name: m.name as string,
                  target: (m.target as string) || '',
                  subject: (m.subject as string) || '',
                  body: (m.body as string) || '',
                  imageUrl: (m.imageUrl as string) || '',
                  fileUrl: (m.fileUrl as string) || '',
                  isFree: (m.isFree as boolean) || false,
                  price: (m.price as number) || 0,
                  uploadedAt: (m.uploadedAt as number) || 0,
                };
              })
            : [];
          list.push({
            id,
            owner: v.owner as string,
            name: v.name as string,
            description: (v.description as string) || '',
            profilePic: (v.profilePic as string) || '',
            followers: followersArr,
            methods: methodsRaw,
            banned: false,
            banReason: '',
            bannedBy: '',
            createdAt: (v.createdAt as number) || 0,
          });
        });
        list.sort((a, b) => b.followers.length - a.followers.length);
        setChannels(list);
      } else {
        setChannels([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    return fetchChannels();
  }, [fetchChannels]);

  const isFollowing = (channel: ChannelData) => {
    return user ? channel.followers.includes(user.username) : false;
  };

  const toggleFollow = useCallback(async (channel: ChannelData) => {
    if (!user) return;
    const following = isFollowing(channel);
    const followersRef = ref(db, `channels/${channel.id}/followers/${user.username}`);
    if (following) {
      await remove(followersRef);
    } else {
      await set(followersRef, true);
    }
  }, [user]);

  const openDetail = useCallback((ch: ChannelData) => {
    setSelectedChannel(ch);
    setShowDetail(true);
  }, []);

  const buyMethod = useCallback(async (channelId: string, method: ChannelMethod) => {
    if (!user || buyingMethodId) return;

    if (!method.isFree && user.balance < method.price) {
      showFloating(t(lang, 'insufficientBalance'), 'error');
      return;
    }

    setBuyingMethodId(method.id);
    try {
      let newBalance = user.balance;
      if (!method.isFree) {
        newBalance = user.balance - method.price;
        await update(ref(db, `users/${user.username}`), { balance: newBalance });
      }

      const purchaseRef = push(ref(db, 'purchases'));
      await set(purchaseRef, {
        username: user.username,
        productName: method.name,
        productType: 'channel_method',
        price: method.isFree ? 0 : method.price,
        details: {
          channelId,
          channelName: selectedChannel?.name || '',
          target: method.target,
          subject: method.subject,
          body: method.body,
          imageUrl: method.imageUrl,
          fileUrl: method.fileUrl,
        },
        createdAt: Date.now(),
      });

      const myProductRef = push(ref(db, `myProducts/${user.username}`));
      await set(myProductRef, {
        name: method.name,
        type: 'channel_method',
        channelName: selectedChannel?.name || '',
        channelId,
        target: method.target,
        subject: method.subject,
        body: method.body,
        imageUrl: method.imageUrl,
        fileUrl: method.fileUrl,
        price: method.isFree ? 0 : method.price,
        purchasedAt: Date.now(),
      });

      const snap = await get(ref(db, `users/${user.username}`));
      if (snap.exists()) setUser(snap.val());

      toast.success(t(lang, 'methodPurchased'));
    } catch {
      toast.error(t(lang, 'methodPurchaseFail'));
    } finally {
      setBuyingMethodId(null);
    }
  }, [user, buyingMethodId, lang, selectedChannel, showFloating, setUser]);

  const handleCreateChannel = useCallback(async () => {
    if (!user || !createName.trim()) return;
    setCreating(true);
    try {
      const newRef = push(ref(db, 'channels'));
      await set(newRef, {
        owner: user.username,
        name: createName.trim(),
        description: createDesc.trim(),
        profilePic: createPic.trim(),
        followers: {},
        methods: {},
        banned: false,
        banReason: '',
        bannedBy: '',
        createdAt: Date.now(),
      });
      setShowCreate(false);
      setCreateName('');
      setCreateDesc('');
      setCreatePic('');
      toast.success(t(lang, 'channelUpdated'));
    } catch {
      toast.error(t(lang, 'purchaseFail'));
    } finally {
      setCreating(false);
    }
  }, [user, createName, createDesc, createPic, lang]);

  if (showDetail && selectedChannel) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" className="gap-2" onClick={() => setShowDetail(false)}>
          <ArrowLeft className="w-4 h-4" />
          {t(lang, 'backToList')}
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <Avatar className="w-12 h-12">
                {selectedChannel.profilePic ? <AvatarImage src={selectedChannel.profilePic} alt={selectedChannel.name} /> : null}
                <AvatarFallback className="bg-primary text-primary-foreground font-bold">
                  {selectedChannel.name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <CardTitle className="text-lg truncate">{selectedChannel.name}</CardTitle>
                <p className="text-xs text-muted-foreground">{t(lang, 'channelOwner')}: {selectedChannel.owner}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant="secondary" className="gap-1">
                  <Users className="w-3 h-3" />
                  {selectedChannel.followers.length}
                </Badge>
                <Button
                  variant={isFollowing(selectedChannel) ? 'outline' : 'default'}
                  size="sm"
                  onClick={() => toggleFollow(selectedChannel)}
                >
                  {isFollowing(selectedChannel) ? t(lang, 'unfollow') : t(lang, 'follow')}
                </Button>
              </div>
            </div>
          </CardHeader>
          {selectedChannel.description && (
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{selectedChannel.description}</p>
            </CardContent>
          )}
        </Card>

        <div>
          <h2 className="text-base font-semibold flex items-center gap-2 mb-4">
            <FileText className="w-4 h-4 text-primary" />
            {t(lang, 'channelMethods')} ({selectedChannel.methods.length})
          </h2>

          {selectedChannel.methods.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">{t(lang, 'noResults')}</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {selectedChannel.methods.map((method) => (
                <Card key={method.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium truncate">{method.name}</p>
                          {method.isFree ? (
                            <Badge variant="secondary" className="text-green-500">{t(lang, 'free')}</Badge>
                          ) : (
                            <Badge variant="outline">{formatRp(method.price)}</Badge>
                          )}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        disabled={buyingMethodId === method.id}
                        onClick={() => buyMethod(selectedChannel.id, method)}
                        className="shrink-0 gap-1"
                      >
                        {buyingMethodId === method.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ShoppingCart className="w-4 h-4" />
                        )}
                        {t(lang, 'buy')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Radio className="w-6 h-6 text-primary" />
            {t(lang, 'channelPage')}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{t(lang, 'channelPageDesc')}</p>
        </div>
        <Button size="sm" className="gap-2 shrink-0" onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4" />
          {t(lang, 'createChannel')}
        </Button>
      </div>

      {channels.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3 text-muted-foreground">
          <Radio className="w-12 h-12 opacity-40" />
          <p className="text-sm">{t(lang, 'noChannelsUser')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {channels.map((channel) => (
            <Card key={channel.id} className="cursor-pointer hover:border-primary/50 transition-colors relative" onClick={() => openDetail(channel)}>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <Avatar className="w-10 h-10 shrink-0">
                    {channel.profilePic ? <AvatarImage src={channel.profilePic} alt={channel.name} /> : null}
                    <AvatarFallback className="bg-primary text-primary-foreground text-sm font-bold">
                      {channel.name.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base truncate">{channel.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">{t(lang, 'channelOwner')}: {channel.owner}</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {channel.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">{channel.description}</p>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {channel.followers.length}
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      {channel.methods.length} {t(lang, 'methodsCount')}
                    </span>
                  </div>
                  <Button
                    variant={isFollowing(channel) ? 'outline' : 'default'}
                    size="sm"
                    onClick={(e) => { e.stopPropagation(); toggleFollow(channel); }}
                  >
                    {isFollowing(channel) ? t(lang, 'unfollow') : t(lang, 'follow')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Radio className="w-5 h-5 text-primary" />
              {t(lang, 'createChannel')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t(lang, 'channelName')}</Label>
              <Input value={createName} onChange={(e) => setCreateName(e.target.value)} placeholder={t(lang, 'channelName')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t(lang, 'channelDescription')}</Label>
              <Textarea value={createDesc} onChange={(e) => setCreateDesc(e.target.value)} placeholder={t(lang, 'channelDescription')} />
            </div>
            <div className="space-y-1.5">
              <Label>{t(lang, 'channelProfilePicUrl')}</Label>
              <Input value={createPic} onChange={(e) => setCreatePic(e.target.value)} placeholder="https://example.com/pic.jpg" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>{t(lang, 'cancel')}</Button>
            <Button onClick={handleCreateChannel} disabled={creating || !createName.trim()}>
              {creating ? t(lang, 'saving') : t(lang, 'submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
