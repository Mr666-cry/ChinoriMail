 'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Mail, Send, Server, User, Plus, Trash2, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { ref, onValue, push, set, remove, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, type EmailTemplate, type SenderAccount } from '@/lib/store';
import { toast } from 'sonner';

const DEFAULT_TEMPLATES_TARGETS = [
  'support@telegram.org',
  'help@monzo.com',
  'abuse@telegram.org',
];

const DEFAULT_MESSAGE_BODY = `Dear Monzo Security Team,

We have identified several fake Telegram accounts impersonating the Monzo Support Team. These accounts use a name, logo, and identity similar to Monzo Support Services. They are using this fake identity to commit what is called FRAUD.

In order for Telegram to confirm that all of these accounts are Scam or Fake accounts, you can report them directly to Telegram via the following email:
abuse@telegram.org

To the Monzo Service Team, I kindly request that you follow up on the fraud or impersonation carried out in the name of the Monzo Service Team.

Here are the accounts that we have investigated and found to have committed fraud with a large amount:
https://t.me/Official_Monzo_Cs
https://t.me/Official_Monzo_Cs1
https://t.me/Official_Monzo_Cs2

To the Monzo Service Team and Telegram Service, we request that a scam or fake label be placed as soon as possible so that no one else falls victim to this Monzo scam.

After my investigation, many people have lost their money due to falling victim to this scam, with the largest amount being 1,000 USD.

Thank you to the Telegram Service Team and Monzo Service Team for applying the Fake or Scam Label so that no one becomes a victim of this Phishing scam... Thank you.`;

const DEFAULT_SUBJECT = 'Urgent Request: Please Immediately Apply "Scam/Fake" Label to Telegram Accounts Impersonating Monzo';

export default function EmailReportPage() {
  const { user } = useAppStore();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('custom');
  const [targets, setTargets] = useState<string[]>([...DEFAULT_TEMPLATES_TARGETS]);
  const [newTarget, setNewTarget] = useState('');
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [body, setBody] = useState(DEFAULT_MESSAGE_BODY);
  const [senderType, setSenderType] = useState<'global' | 'personal'>('global');
  const [globalSenders, setGlobalSenders] = useState<SenderAccount[]>([]);
  const [personalSenders, setPersonalSenders] = useState<SenderAccount[]>([]);
  const [sendCount, setSendCount] = useState<number>(1);
  const [customCount, setCustomCount] = useState('');
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<{email: string; success: boolean; error?: string; sent: number}[]>([]);

  // Fetch templates
  useEffect(() => {
    const tplRef = ref(db, 'emailTemplates');
    const unsub = onValue(tplRef, (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: EmailTemplate[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          list.push({ ...(val as EmailTemplate), id });
        });
        setTemplates(list);
      }
    });
    return () => unsub();
  }, []);

  // Fetch global senders
  useEffect(() => {
    const ref2 = ref(db, 'globalSenders');
    const unsub = onValue(ref2, (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: SenderAccount[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          list.push({ id, email: v.email as string, appCode: v.appCode as string, status: (v.status as string) || 'active', addedAt: (v.addedAt as number) || 0 });
        });
        setGlobalSenders(list.filter(s => s.status === 'active'));
      }
    });
    return () => unsub();
  }, []);

  // Fetch personal senders
  useEffect(() => {
    if (!user) return;
    const ref2 = ref(db, `senders/${user.username}`);
    const unsub = onValue(ref2, (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: SenderAccount[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          list.push({ id, email: v.email as string, appCode: v.appCode as string, status: (v.status as string) || 'active', addedAt: (v.addedAt as number) || 0 });
        });
        setPersonalSenders(list.filter(s => s.status === 'active'));
      }
    });
    return () => unsub();
  }, [user]);

  const applyTemplate = useCallback((tplId: string) => {
    if (tplId === 'custom') return;
    const tpl = templates.find(t => t.id === tplId);
    if (tpl) {
      if (tpl.target) setTargets([tpl.target]);
      if (tpl.subject) setSubject(tpl.subject);
      if (tpl.body) setBody(tpl.body);
    }
  }, [templates]);

  const handleTemplateChange = (val: string) => {
    setSelectedTemplate(val);
    applyTemplate(val);
  };

  const addTarget = () => {
    if (newTarget.trim() && !targets.includes(newTarget.trim())) {
      setTargets([...targets, newTarget.trim()]);
      setNewTarget('');
    }
  };

  const removeTarget = (t: string) => setTargets(targets.filter(x => x !== t));

  const getActiveSenders = () => senderType === 'global' ? globalSenders : personalSenders;

  const getSendCount = () => {
    if (customCount && parseInt(customCount) >= 1 && parseInt(customCount) <= 10) {
      return parseInt(customCount);
    }
    return sendCount;
  };

  const handleSend = async () => {
    if (!user) return;
    const activeSenders = getActiveSenders();
    if (activeSenders.length === 0) {
      toast.error('Tidak ada sender aktif!');
      return;
    }
    if (targets.length === 0) {
      toast.error('Tambahkan tujuan email!');
      return;
    }
    if (!subject.trim() || !body.trim()) {
      toast.error('Subject dan pesan harus diisi!');
      return;
    }

    setSending(true);
    setResults([]);
    const count = getSendCount();

    try {
      for (const target of targets) {
        const res = await fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: target,
            subject,
            body,
            senders: activeSenders.map(s => ({ email: s.email, appCode: s.appCode })),
            count,
          }),
        });
        const data = await res.json();
        if (data.results) {
          setResults(prev => [...prev, ...data.results]);
        }

        // Log to Firebase
        const logRef = push(ref(db, 'emailLogs'));
        await set(logRef, {
          username: user.username,
          target,
          subject,
          count,
          senderType,
          timestamp: Date.now(),
          totalSent: data.totalSent || 0,
        });
      }
      toast.success('Email berhasil dikirim!');
    } catch {
      toast.error('Gagal mengirim email');
    }
    setSending(false);
  };

  const activeSenders = getActiveSenders();
  const sendCountVal = getSendCount();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Mail className="w-6 h-6 text-primary" /> Email Report</h1>
        <p className="text-muted-foreground text-sm mt-1">Kirim laporan email ke target</p>
      </div>

      {/* Template Selection */}
      <Card>
        <CardHeader><CardTitle className="text-base">Template Pesan</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Select value={selectedTemplate} onValueChange={handleTemplateChange}>
              <SelectTrigger className="flex-1"><SelectValue placeholder="Pilih template..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="custom">Normal / Kosong</SelectItem>
                {templates.map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.name || t.subject?.substring(0, 40)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Targets */}
          <div className="space-y-2">
            <Label>Tujuan Email</Label>
            <div className="flex gap-2">
              <Input placeholder="email@domain.com" value={newTarget} onChange={e => setNewTarget(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTarget()} />
              <Button onClick={addTarget} size="icon" variant="outline"><Plus className="w-4 h-4" /></Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {targets.map(t => (
                <Badge key={t} variant="secondary" className="gap-1 pr-1">
                  {t}
                  <button onClick={() => removeTarget(t)} className="ml-1 hover:text-destructive"><XCircle className="w-3.5 h-3.5" /></button>
                </Badge>
              ))}
            </div>
          </div>

          {/* Subject */}
          <div className="space-y-2">
            <Label>Subject</Label>
            <Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Judul subject email..." />
          </div>

          {/* Body */}
          <div className="space-y-2">
            <Label>Isi Pesan</Label>
            <Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Isi pesan email..." rows={10} className="font-mono text-sm" />
          </div>

          {/* Sender Type */}
          <div className="space-y-2">
            <Label>Pengirim</Label>
            <div className="flex gap-2">
              <Button variant={senderType === 'global' ? 'default' : 'outline'} onClick={() => setSenderType('global')} className="flex-1 flex items-center gap-2">
                <Server className="w-4 h-4" /> Global Sender
              </Button>
              <Button variant={senderType === 'personal' ? 'default' : 'outline'} onClick={() => setSenderType('personal')} className="flex-1 flex items-center gap-2">
                <User className="w-4 h-4" /> Sender Mandiri
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Sender aktif: <strong className="text-foreground">{activeSenders.length}</strong>
            </p>
          </div>

          {/* Send Count */}
          <div className="space-y-2">
            <Label>Jumlah Kiriman</Label>
            <div className="flex flex-wrap gap-2">
              {[1, 4, 5].map(n => (
                <Button key={n} variant={sendCountVal === n && !customCount ? 'default' : 'outline'} onClick={() => { setSendCount(n); setCustomCount(''); }} size="sm">
                  {n}X
                </Button>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  type="number" min={1} max={10} value={customCount} onChange={e => { setCustomCount(e.target.value); if (e.target.value) setSendCount(parseInt(e.target.value)); }}
                  placeholder="Custom" className="w-24"
                />
                <span className="text-xs text-muted-foreground">maks 10</span>
              </div>
            </div>
          </div>

          {/* Send Button */}
          <Button className="w-full" onClick={handleSend} disabled={sending} size="lg">
            {sending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
            {sending ? 'Mengirim...' : `Kirim Email (${sendCountVal}X ke ${targets.length} target)`}
          </Button>

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-2 mt-4">
              <Label>Hasil Pengiriman</Label>
              <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scrollbar">
                {results.map((r, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm p-2 rounded-lg bg-secondary/50">
                    {r.success ? <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" /> : <XCircle className="w-4 h-4 text-destructive shrink-0" />}
                    <span className="flex-1 truncate font-mono text-xs">{r.email}</span>
                    <span className="text-xs text-muted-foreground shrink-0">{r.sent}/{sendCountVal}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
