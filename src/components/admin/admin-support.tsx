'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Headphones, Send, Eye, CheckCircle2, XCircle, ChevronLeft } from 'lucide-react';
import { ref, onValue, push, set, update } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type SupportTicket, type Language } from '@/lib/store';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function AdminSupport() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [replyText, setReplyText] = useState('');

  const fetchTickets = useCallback(() => {
    const unsub = onValue(ref(db, 'supportTickets'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: SupportTicket[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          const repliesRaw = v.replies ? Object.values(v.replies as Record<string, unknown>) : [];
          const replies = repliesRaw.map((rv) => {
            const r = rv as Record<string, unknown>;
            return { from: r.from as string, fromName: r.fromName as string, message: r.message as string, isAdmin: (r.isAdmin as boolean) || false, createdAt: r.createdAt as number };
          });
          list.push({
            id, username: v.username as string, displayName: (v.displayName as string) || '', title: v.title as string,
            description: (v.description as string) || '', photoUrl: (v.photoUrl as string) || '',
            status: (v.status as SupportTicket['status']) || 'open', replies, createdAt: (v.createdAt as number) || 0,
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setTickets(list);
      } else {
        setTickets([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchTickets(); }, [fetchTickets]);

  const openDetail = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setReplyText('');
    setShowDetail(true);
  };

  const sendReply = async () => {
    if (!selectedTicket || !replyText.trim()) return;
    const replyRef = push(ref(db, `supportTickets/${selectedTicket.id}/replies`));
    await set(replyRef, {
      from: 'admin',
      fromName: 'Admin',
      message: replyText.trim(),
      isAdmin: true,
      createdAt: Date.now(),
    });
    await update(ref(db, `supportTickets/${selectedTicket.id}`), { status: 'replied' });
    setReplyText('');
    toast.success(t(lang, 'replySent'));
  };

  const closeTicket = async () => {
    if (!selectedTicket) return;
    await update(ref(db, `supportTickets/${selectedTicket.id}`), { status: 'closed' });
    setShowDetail(false);
    toast.success(t(lang, 'ticketClosed2'));
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-blue-500/10 text-blue-500';
      case 'replied': return 'bg-yellow-500/10 text-yellow-500';
      case 'closed': return 'bg-green-500/10 text-green-500';
      default: return '';
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case 'open': return t(lang, 'openStatus');
      case 'replied': return t(lang, 'repliedStatus');
      case 'closed': return t(lang, 'closedStatus');
      default: return status;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Headphones className="w-6 h-6 text-primary" /> {t(lang, 'supportTickets')}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'supportMgmtDesc')}</p>
      </div>

      {tickets.length > 0 ? (
        <div className="space-y-2">
          {tickets.map((ticket) => (
            <Card key={ticket.id}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium truncate">{ticket.title}</p>
                      <Badge className={statusColor(ticket.status)}>{statusLabel(ticket.status)}</Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                      <span>@{ticket.username} {ticket.displayName ? `(${ticket.displayName})` : ''}</span>
                      <span>{ticket.createdAt ? format(ticket.createdAt, 'dd/MM/yyyy HH:mm') : ''}</span>
                    </div>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => openDetail(ticket)}><Eye className="w-4 h-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-4">
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noTickets')}</p>
          </CardContent>
        </Card>
      )}

      {/* Ticket Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">{t(lang, 'ticketDetail')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[400px] overflow-y-auto">
            <div className="space-y-1">
              <p className="text-base font-semibold">{selectedTicket?.title}</p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>@{selectedTicket?.username}</span>
                <Badge className={statusColor(selectedTicket?.status || 'open')}>{statusLabel(selectedTicket?.status || 'open')}</Badge>
                <span>{selectedTicket?.createdAt ? format(selectedTicket.createdAt, 'dd/MM/yyyy HH:mm') : ''}</span>
              </div>
            </div>

            {selectedTicket?.photoUrl && (
              <div className="rounded-lg overflow-hidden border border-border">
                <img src={selectedTicket.photoUrl} alt="evidence" className="w-full max-h-48 object-cover" />
              </div>
            )}

            <div className="p-3 rounded-lg bg-secondary/50 border border-border">
              <p className="text-sm">{selectedTicket?.description}</p>
            </div>

            {/* Replies */}
            {selectedTicket && selectedTicket.replies.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">{t(lang, 'reply')} ({selectedTicket.replies.length})</p>
                {selectedTicket.replies.map((r, idx) => (
                  <div key={idx} className={`p-3 rounded-lg border border-border ${r.isAdmin ? 'bg-primary/5 border-primary/20' : 'bg-secondary/30'}`}>
                    <div className="flex items-center gap-2 text-xs mb-1">
                      <span className="font-medium">{r.fromName || r.from}</span>
                      {r.isAdmin && <Badge variant="outline" className="text-xs py-0">Admin</Badge>}
                      <span className="text-muted-foreground">{r.createdAt ? format(r.createdAt, 'dd/MM HH:mm') : ''}</span>
                    </div>
                    <p className="text-sm">{r.message}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Reply Input */}
            {selectedTicket?.status !== 'closed' && (
              <div className="flex gap-2">
                <Input value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder={t(lang, 'typeMessage')} className="flex-1" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply(); } }} />
                <Button size="icon" onClick={sendReply} disabled={!replyText.trim()}><Send className="w-4 h-4" /></Button>
              </div>
            )}
          </div>
          <DialogFooter>
            {selectedTicket?.status !== 'closed' && (
              <Button variant="destructive" onClick={closeTicket}><CheckCircle2 className="w-4 h-4 mr-1" />{t(lang, 'closedStatus')}</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}