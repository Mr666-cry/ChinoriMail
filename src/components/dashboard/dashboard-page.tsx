'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Wallet, Send, ExternalLink, ArrowUp } from 'lucide-react';
import { ref, onChildAdded, push, set, serverTimestamp, onValue, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, type ChatMessage, type UserData, type SenderAccount } from '@/lib/store';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale/id';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';

function RoleBadge({ role }: { role: string }) {
  const config: Record<string, string> = {
    developer: 'developer-title text-xs px-2 py-0.5 rounded-md font-bold',
    high_management: 'bg-purple-600/20 text-purple-400 text-xs px-2 py-0.5 rounded-md font-semibold',
    admin: 'bg-yellow-500/20 text-yellow-400 text-xs px-2 py-0.5 rounded-md font-semibold',
    moderator: 'bg-emerald-800/30 text-emerald-500 text-xs px-2 py-0.5 rounded-md font-semibold',
  };
  const labels: Record<string, string> = {
    developer: 'DEVELOPER',
    high_management: 'HIGH MANAGEMENT',
    admin: 'ADMIN',
    moderator: 'MODERATOR',
  };
  if (!config[role]) return null;
  return <span className={config[role]}>{labels[role]}</span>;
}

function formatRupiah(n: number) {
  return 'Rp.' + n.toLocaleString('id-ID');
}

export default function DashboardPage() {
  const { user } = useAppStore();
  const [globalSenders, setGlobalSenders] = useState<SenderAccount[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMsg, setNewMsg] = useState('');
  const [userData, setUserData] = useState<UserData | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const msgLimitRef = useRef(100);

  // Fetch user data for live balance
  useEffect(() => {
    if (!user) return;
    const userRef = ref(db, `users/${user.username}`);
    const unsub = onValue(userRef, (snap) => {
      if (snap.exists()) {
        const d = snap.val() as UserData;
        setUserData(d);
      }
    });
    return () => unsub();
  }, [user]);

  // Fetch global senders count
  useEffect(() => {
    const senderRef = ref(db, 'globalSenders');
    const unsub = onValue(senderRef, (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: SenderAccount[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          list.push({
            id,
            email: v.email as string,
            appCode: v.appCode as string,
            status: (v.status as string) || 'active',
            addedAt: (v.addedAt as number) || 0,
          });
        });
        setGlobalSenders(list);
      } else {
        setGlobalSenders([]);
      }
    });
    return () => unsub();
  }, []);

  // Listen for new chat messages
  useEffect(() => {
    const chatRef = ref(db, 'globalChat');
    const unsub = onChildAdded(chatRef, (snap) => {
      const msg = snap.val() as ChatMessage;
      setMessages((prev) => {
        const updated = [...prev, { ...msg, id: snap.key || '' }];
        // Keep last 100 messages
        if (updated.length > msgLimitRef.current) {
          return updated.slice(-msgLimitRef.current);
        }
        return updated;
      });
    });
    return () => unsub();
  }, []);

  // Load existing messages
  useEffect(() => {
    const chatRef = ref(db, 'globalChat');
    get(chatRef).then((snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: ChatMessage[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          list.push({ ...(val as ChatMessage), id });
        });
        list.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(list.slice(-100));
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'instant' }), 100);
      }
    });
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = useCallback(async () => {
    if (!user || !newMsg.trim()) return;
    const msgData = {
      username: user.username,
      displayName: userData?.displayName || user.username,
      message: newMsg.trim(),
      timestamp: Date.now(),
      role: userData?.role || 'user',
    };
    const chatRef = ref(db, 'globalChat');
    const newMsgRef = push(chatRef);
    await set(newMsgRef, msgData);
    setNewMsg('');
  }, [user, userData, newMsg]);

  const displayName = userData?.displayName || user?.username || 'User';
  const balance = userData?.balance ?? user?.balance ?? 0;
  const activeSenders = globalSenders.filter(s => s.status === 'active').length;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">
          <span className="inline-block animate-[wave_1.5s_ease-in-out]">👋</span> Halo, {displayName}
        </h1>
        <p className="text-muted-foreground mt-1">Selamat Datang di Mail Reporter</p>
      </div>

      {/* Balance Card */}
      <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/10 to-transparent">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="w-5 h-5 text-primary" />
            Saldo Akun
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-1">Saldo kamu saat ini:</p>
          <p className="text-3xl font-bold text-primary">{formatRupiah(balance)}</p>
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Send className="w-4 h-4" />
            <span>Global sender aktif: <strong className="text-foreground">{activeSenders}</strong></span>
          </div>
          <div className="mt-3 p-3 rounded-lg bg-primary/5 border border-primary/10">
            <p className="text-xs text-muted-foreground">
              💰 Top up saldo hanya di Telegram{' '}
              <a href="https://t.me/SamuVloezz" target="blank" className="text-primary font-semibold hover:underline inline-flex items-center gap-1">
                @SamuVloezz <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-muted-foreground"> — Real Developer web ini</span>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Global Chat */}
      <Card className="border-2 border-primary/20">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Send className="w-5 h-5 text-primary" />
            Chat Global
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="h-80 flex flex-col">
            <ScrollArea className="flex-1 p-4 custom-scrollbar">
              <div className="space-y-3">
                {messages.length === 0 && (
                  <p className="text-center text-sm text-muted-foreground py-8">Belum ada pesan. Mulai percakapan!</p>
                )}
                {messages.map((msg) => {
                  const isMe = msg.username === user?.username;
                  return (
                    <div key={msg.id} className={cn('chat-message flex gap-2.5', isMe && 'flex-row-reverse')}>
                      <Avatar className={cn('w-8 h-8 shrink-0', isMe && 'order-1')}>
                        <AvatarFallback className={cn('text-xs font-bold', isMe ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground')}>
                          {(msg.displayName || msg.username).substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className={cn('max-w-[75%] space-y-1', isMe && 'text-right')}>
                        <div className={cn('flex items-center gap-2', isMe && 'justify-end')}>
                          <span className="text-xs font-semibold text-primary">{msg.displayName || msg.username}</span>
                          {msg.role && msg.role !== 'user' && <RoleBadge role={msg.role} />}
                          <span className="text-[10px] text-muted-foreground">
                            {format(msg.timestamp, 'HH:mm', { locale: idLocale })}
                          </span>
                        </div>
                        <div className={cn(
                          'inline-block rounded-2xl px-3.5 py-2 text-sm',
                          isMe
                            ? 'bg-primary text-primary-foreground rounded-tr-md'
                            : 'bg-secondary text-secondary-foreground rounded-tl-md'
                        )}>
                          {msg.message}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>
            <div className="p-3 border-t border-border flex gap-2">
              <Input
                placeholder="Tulis pesan..."
                value={newMsg}
                onChange={(e) => setNewMsg(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                className="flex-1"
              />
              <Button onClick={sendMessage} disabled={!newMsg.trim()} size="icon" className="shrink-0">
                <ArrowUp className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
