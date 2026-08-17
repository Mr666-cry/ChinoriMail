'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Headphones, Send, ArrowLeft, Calendar, Loader2, ImageIcon } from 'lucide-react';
import { ref, onValue, push, set, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type SupportTicket } from '@/lib/store';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

function formatDate(ts: number, lang: string): string {
  if (!ts) return '-';
  const d = new Date(ts);
  return d.toLocaleDateString(lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getStatusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'open': return 'default';
    case 'replied': return 'secondary';
    case 'closed': return 'destructive';
    default: return 'outline';
  }
}

function getStatusText(status: string, lang: string): string {
  switch (status) {
    case 'open': return t(lang, 'openStatus');
    case 'replied': return t(lang, 'repliedStatus');
    case 'closed': return t(lang, 'closedStatus');
    default: return status;
  }
}

export default function SupportPage() {
  const user = useAppStore((s) => s.user);
  const lang = user?.language || 'id';
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [sending, setSending] = useState(false);

  const fetchTickets = useCallback(() => {
    if (!user) return;
    const unsub = onValue(ref(db, 'supportTickets'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: SupportTicket[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          if (v.username !== user.username) return;
          const repliesRaw = v.replies
            ? Object.values(v.replies as Record<string, unknown>)
            : [];
          const replies = repliesRaw.map((rv) => {
            const r = rv as Record<string, unknown>;
            return {
              from: r.from as string,
              fromName: (r.fromName as string) || '',
              message: (r.message as string) || '',
              isAdmin: (r.isAdmin as boolean) || false,
              createdAt: (r.createdAt as number) || 0,
            };
          });
          list.push({
            id,
            username: v.username as string,
            displayName: (v.displayName as string) || '',
            title: v.title as string,
            description: (v.description as string) || '',
            photoUrl: (v.photoUrl as string) || '',
            status: (v.status as SupportTicket['status']) || 'open',
            replies,
            createdAt: (v.createdAt as number) || 0,
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setTickets(list);
      } else {
        setTickets([]);
      }
    });
    return () => unsub();
  }, [user]);

  useEffect(() => { return fetchTickets(); }, [fetchTickets]);

  const handleSubmit = useCallback(async () => {
    if (!user) return;
    if (!title.trim()) { toast.error(t(lang, 'titleRequired')); return; }
    if (!description.trim()) { toast.error(t(lang, 'descRequired')); return; }
    setSending(true);
    try {
      const newRef = push(ref(db, 'supportTickets'));
      await set(newRef, {
        username: user.username,
        displayName: user.displayName || user.username,
        title: title.trim(),
        description: description.trim(),
        photoUrl: photoUrl.trim(),
        status: 'open',
        replies: {},
        createdAt: Date.now(),
      });
      setTitle('');
      setDescription('');
      setPhotoUrl('');
      toast.success(t(lang, 'ticketCreated'));
    } catch {
      toast.error(t(lang, 'purchaseFail'));
    } finally {
      setSending(false);
    }
  }, [user, title, description, photoUrl, lang]);

  const openDetail = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setShowDetail(true);
  };

  if (showDetail && selectedTicket) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" className="gap-2" onClick={() => setShowDetail(false)}>
          <ArrowLeft className="w-4 h-4" />
          {t(lang, 'backToList')}
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <CardTitle className="text-lg">{selectedTicket.title}</CardTitle>
                <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(selectedTicket.createdAt, lang)}
                  </span>
                  <Badge variant={getStatusVariant(selectedTicket.status)}>
                    {getStatusText(selectedTicket.status, lang)}
                  </Badge>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-1">{t(lang, 'description')}</p>
              <div className="rounded-lg bg-muted p-3 text-sm whitespace-pre-wrap">
                {selectedTicket.description}
              </div>
            </div>

            {selectedTicket.photoUrl && (
              <div>
                <p className="text-sm font-medium mb-2 flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5" />
                  {t(lang, 'photoEvidence')}
                </p>
                <img
                  src={selectedTicket.photoUrl}
                  alt="Evidence"
                  className="max-w-full rounded-lg border"
                />
              </div>
            )}

            <div className="border-t pt-4">
              <p className="text-sm font-medium mb-3">{t(lang, 'reply')} ({selectedTicket.replies.length})</p>
              {selectedTicket.replies.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t(lang, 'noReplies')}</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {selectedTicket.replies.map((reply, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'rounded-lg p-3 text-sm',
                        reply.isAdmin
                          ? 'bg-primary/5 border border-primary/20'
                          : 'bg-muted'
                      )}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{reply.fromName}</span>
                        {reply.isAdmin && (
                          <Badge variant="secondary" className="text-[10px]">Admin</Badge>
                        )}
                        <span className="text-xs text-muted-foreground ml-auto">
                          {formatDate(reply.createdAt, lang)}
                        </span>
                      </div>
                      <p className="text-muted-foreground whitespace-pre-wrap">{reply.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Headphones className="w-6 h-6 text-primary" />
          {t(lang, 'supportPage')}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'supportPageDesc')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Send className="w-4 h-4 text-primary" />
            {t(lang, 'openTicket')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t(lang, 'ticketTitle')}</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(lang, 'ticketTitle')}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t(lang, 'description')}</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(lang, 'description')}
              rows={4}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t(lang, 'photoUrl')}</Label>
            <Input
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://example.com/evidence.jpg"
            />
          </div>
          <Button
            onClick={handleSubmit}
            disabled={sending}
            className="w-full gap-2"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {sending ? t(lang, 'ticketSending') : t(lang, 'sendTicket')}
          </Button>
        </CardContent>
      </Card>

      <div>
        <h2 className="text-base font-semibold mb-3">{t(lang, 'supportTickets')}</h2>
        {tickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Headphones className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-sm">{t(lang, 'noTickets')}</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[50vh] overflow-y-auto">
            {tickets.map((ticket) => (
              <Card
                key={ticket.id}
                className="cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => openDetail(ticket)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{ticket.title}</p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(ticket.createdAt, lang)}
                        </span>
                      </div>
                    </div>
                    <Badge variant={getStatusVariant(ticket.status)} className="shrink-0">
                      {getStatusText(ticket.status, lang)}
                    </Badge>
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
