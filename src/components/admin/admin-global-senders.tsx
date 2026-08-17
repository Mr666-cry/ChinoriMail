'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Server, Plus, Trash2, TestTube, Pencil, Loader2, CheckCircle2, XCircle, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import { ref, onValue, push, set, remove, update } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type SenderAccount, type Language } from '@/lib/store';
import { toast } from 'sonner';

export default function AdminGlobalSenders() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [senders, setSenders] = useState<SenderAccount[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'mass'>('manual');
  const [manualEmail, setManualEmail] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [massText, setMassText] = useState('');
  const [testing, setTesting] = useState<string | 'all' | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editCode, setEditCode] = useState('');
  const [toggling, setToggling] = useState<string | 'all' | null>(null);

  const fetchSenders = useCallback(() => {
    const unsub = onValue(ref(db, 'globalSenders'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: SenderAccount[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          list.push({ id, email: v.email as string, appCode: v.appCode as string, status: (v.status as SenderAccount['status']) || 'active', addedAt: (v.addedAt as number) || 0 });
        });
        setSenders(list);
      } else {
        setSenders([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchSenders(); }, [fetchSenders]);

  const testSingle = async (email: string, appCode: string, id: string) => {
    setTesting(id);
    try {
      const res = await fetch('/api/test-sender', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, appCode }),
      });
      const data = await res.json();
      await set(ref(db, `globalSenders/${id}/status`), data.success ? 'active' : 'error');
      toast[data.success ? 'success' : 'error'](data.success ? `${email} OK` : `${email}: ${data.error}`);
    } catch {
      toast.error(t(lang, 'testFailed'));
    }
    setTesting(null);
  };

  const testAll = async () => {
    setTesting('all');
    for (const s of senders) { await testSingle(s.email, s.appCode, s.id); }
    setTesting(null);
  };

  const deleteAll = async () => {
    await remove(ref(db, 'globalSenders'));
    setSenders([]);
    toast.success(t(lang, 'allDeleted'));
  };

  const addManual = async () => {
    if (!manualEmail.trim() || !manualCode.trim()) { toast.error(t(lang, 'fieldsRequired')); return; }
    const newRef = push(ref(db, 'globalSenders'));
    await set(newRef, { email: manualEmail.trim(), appCode: manualCode.trim(), status: 'active', addedAt: Date.now() });
    setManualEmail(''); setManualCode(''); setShowAdd(false);
    toast.success(t(lang, 'accountAdded'));
  };

  const addMass = async () => {
    const lines = massText.trim().split('\n').filter((l) => l.includes(':'));
    if (!lines.length) { toast.error(t(lang, 'invalidFormat')); return; }
    for (const line of lines) {
      const [email, ...rest] = line.split(':');
      const appCode = rest.join(':').trim();
      if (email && appCode) {
        const newRef = push(ref(db, 'globalSenders'));
        await set(newRef, { email: email.trim(), appCode, status: 'active', addedAt: Date.now() });
      }
    }
    setMassText(''); setShowAdd(false);
    toast.success(`${lines.length} ${t(lang, 'accountAdded').toLowerCase()}`);
  };

  const saveEdit = async () => {
    if (!editId) return;
    const sender = senders.find((s) => s.id === editId);
    await update(ref(db, `globalSenders/${editId}`), { email: editEmail.trim(), appCode: editCode.trim(), addedAt: sender?.addedAt || Date.now() });
    setEditId(null);
    toast.success(t(lang, 'accountUpdated'));
  };

  const toggleSender = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    await set(ref(db, `globalSenders/${id}/status`), newStatus);
  };

  const deactivateAll = async () => {
    setToggling('all');
    const updates: Record<string, unknown> = {};
    for (const s of senders) {
      updates[`globalSenders/${s.id}/status`] = 'inactive';
    }
    updates['globalSenderStatus'] = 'inactive';
    await update(ref(db), updates);
    setToggling(null);
    toast.success(t(lang, 'allSendersDeactivated'));
  };

  const activateAll = async () => {
    setToggling('all');
    const updates: Record<string, unknown> = {};
    for (const s of senders) {
      updates[`globalSenders/${s.id}/status`] = 'active';
    }
    updates['globalSenderStatus'] = 'active';
    await update(ref(db), updates);
    setToggling(null);
    toast.success(t(lang, 'allSendersActivated'));
  };

  const maskCode = (code: string) => {
    if (!code) return '****';
    return code.substring(0, 6) + '****';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Server className="w-6 h-6 text-primary" /> {t(lang, 'senderGlobal')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t(lang, 'globalSenderMgmtDesc')}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={activateAll} disabled={toggling === 'all' || !senders.length}>
            {toggling === 'all' ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <ToggleRight className="w-4 h-4 mr-1" />}{t(lang, 'activateAll')}
          </Button>
          <Button variant="outline" size="sm" onClick={deactivateAll} disabled={toggling === 'all' || !senders.length}>
            {toggling === 'all' ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <ToggleLeft className="w-4 h-4 mr-1" />}{t(lang, 'deactivateAll')}
          </Button>
          <Button variant="outline" size="sm" onClick={testAll} disabled={testing === 'all' || !senders.length}>
            {testing === 'all' ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <ShieldCheck className="w-4 h-4 mr-1" />}{t(lang, 'testAll')}
          </Button>
          <Button variant="destructive" size="sm" onClick={deleteAll} disabled={!senders.length}>
            <Trash2 className="w-4 h-4 mr-1" />{t(lang, 'deleteAll')}
          </Button>
          <Button size="sm" onClick={() => setShowAdd(true)}><Plus className="w-4 h-4 mr-1" />{t(lang, 'addGlobalSender')}</Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          {senders.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noGlobalSenders')}</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {senders.map((s) => (
                <div key={s.id} className="flex items-center gap-2 p-3 rounded-lg bg-secondary/50 border border-border">
                  <div className="flex-1 min-w-0">
                    {editId === s.id ? (
                      <div className="flex gap-2">
                        <Input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="text-xs" />
                        <Input value={editCode} onChange={(e) => setEditCode(e.target.value)} className="text-xs" />
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-mono truncate">{s.email}</p>
                        <p className="text-xs text-muted-foreground font-mono">{maskCode(s.appCode)}</p>
                      </>
                    )}
                  </div>
                  <Badge variant={s.status === 'active' ? 'default' : 'destructive'} className="shrink-0">
                    {s.status === 'active' ? t(lang, 'active') : t(lang, 'inactive')}
                  </Badge>
                  <div className="flex gap-1 shrink-0">
                    {editId === s.id ? (
                      <>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={saveEdit}><CheckCircle2 className="w-4 h-4 text-green-500" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditId(null)}><XCircle className="w-4 h-4 text-destructive" /></Button>
                      </>
                    ) : (
                      <>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => testSingle(s.email, s.appCode, s.id)} disabled={!!testing}>
                          {testing === s.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <TestTube className="w-4 h-4" />}
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditId(s.id); setEditEmail(s.email); setEditCode(s.appCode); }}><Pencil className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => toggleSender(s.id, s.status)}>
                          {s.status === 'active' ? <ToggleLeft className="w-4 h-4 text-yellow-500" /> : <ToggleRight className="w-4 h-4 text-green-500" />}
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={async () => { await remove(ref(db, `globalSenders/${s.id}`)); toast.success(t(lang, 'accountDeleted')); }}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t(lang, 'addGlobalSender')}</DialogTitle></DialogHeader>
          <Tabs value={addMode} onValueChange={(v) => setAddMode(v as 'manual' | 'mass')}>
            <TabsList className="w-full">
              <TabsTrigger value="manual" className="flex-1">{t(lang, 'manual')}</TabsTrigger>
              <TabsTrigger value="mass" className="flex-1">{t(lang, 'mass')}</TabsTrigger>
            </TabsList>
          </Tabs>
          {addMode === 'manual' ? (
            <div className="space-y-3 mt-3">
              <div className="space-y-1"><Label>{t(lang, 'email')}</Label><Input value={manualEmail} onChange={(e) => setManualEmail(e.target.value)} placeholder={t(lang, 'enterEmail')} /></div>
              <div className="space-y-1"><Label>{t(lang, 'appCode')}</Label><Input value={manualCode} onChange={(e) => setManualCode(e.target.value)} placeholder="app code" /></div>
            </div>
          ) : (
            <div className="space-y-1 mt-3">
              <Label>{t(lang, 'format')}</Label>
              <Textarea value={massText} onChange={(e) => setMassText(e.target.value)} placeholder={`email1@gmail.com:code1\nemail2@gmail.com:code2`} rows={8} className="font-mono text-sm" />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>{t(lang, 'cancel')}</Button>
            <Button onClick={addMode === 'manual' ? addManual : addMass}><Plus className="w-4 h-4 mr-1" />{t(lang, 'addAccount')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}