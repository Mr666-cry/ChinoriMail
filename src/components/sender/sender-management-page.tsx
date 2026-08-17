'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Server, Plus, Trash2, TestTube, Pencil,
  CheckCircle2, XCircle, Loader2, ShieldCheck
} from 'lucide-react';
import { ref, onValue, push, set, remove } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type Language, type SenderAccount } from '@/lib/store';
import { toast } from 'sonner';

export default function SenderManagementPage() {
  const { user } = useAppStore();
  const lang: Language = user?.language || 'id';

  const [senders, setSenders] = useState<SenderAccount[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [addTab, setAddTab] = useState<'manual' | 'mass'>('manual');
  const [manualEmail, setManualEmail] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [massText, setMassText] = useState(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('senderDraft') || '';
    return '';
  });
  const [testing, setTesting] = useState<string | 'all' | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editCode, setEditCode] = useState('');

  // Save draft to localStorage on change
  useEffect(() => {
    if (massText) {
      localStorage.setItem('senderDraft', massText);
    }
  }, [massText]);

  // Fetch senders
  useEffect(() => {
    if (!user) return;
    const senderRef = ref(db, `senders/${user.username}`);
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
        setSenders(list);
      } else {
        setSenders([]);
      }
    });
    return () => unsub();
  }, [user]);

  const testSingle = useCallback(async (email: string, appCode: string, id: string) => {
    setTesting(id);
    try {
      const res = await fetch('/api/test-sender', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, appCode }),
      });
      const data = await res.json();
      await set(ref(db, `senders/${user?.username}/${id}/status`), data.success ? 'active' : 'error');
      toast[data.success ? 'success' : 'error'](
        `${email} - ${data.success ? t(lang, 'connectionOk') : `${data.error}`}`
      );
    } catch {
      toast.error(t(lang, 'testFailed'));
    }
    setTesting(null);
  }, [user, lang]);

  const testAll = useCallback(async () => {
    setTesting('all');
    for (const s of senders) {
      await testSingle(s.email, s.appCode, s.id);
    }
    setTesting(null);
  }, [senders, testSingle]);

  const deleteSingle = useCallback(async (id: string) => {
    await remove(ref(db, `senders/${user?.username}/${id}`));
    toast.success(t(lang, 'accountDeleted'));
  }, [user, lang]);

  const deleteAll = useCallback(async () => {
    await remove(ref(db, `senders/${user?.username}`));
    setSenders([]);
    toast.success(t(lang, 'allDeleted'));
  }, [user, lang]);

  const addManual = useCallback(async () => {
    if (!manualEmail.trim() || !manualCode.trim()) {
      toast.error(t(lang, 'fieldsRequired'));
      return;
    }
    const newRef = push(ref(db, `senders/${user?.username}`));
    await set(newRef, {
      email: manualEmail.trim(),
      appCode: manualCode.trim(),
      status: 'active',
      addedAt: Date.now(),
    });
    setManualEmail('');
    setManualCode('');
    setShowAdd(false);
    toast.success(t(lang, 'accountAdded'));
  }, [manualEmail, manualCode, user, lang]);

  const addMass = useCallback(async () => {
    const lines = massText.trim().split('\n').filter(l => l.includes(':'));
    if (lines.length === 0) {
      toast.error(t(lang, 'invalidFormat'));
      return;
    }
    for (const line of lines) {
      const [email, ...rest] = line.split(':');
      const appCode = rest.join(':').trim();
      if (email && appCode) {
        const newRef = push(ref(db, `senders/${user?.username}`));
        await set(newRef, { email: email.trim(), appCode, status: 'active', addedAt: Date.now() });
      }
    }
    setMassText('');
    localStorage.removeItem('senderDraft');
    setShowAdd(false);
    toast.success(`${lines.length} ${t(lang, 'accountAdded').toLowerCase()}`);
  }, [massText, user, lang]);

  const startEdit = (s: SenderAccount) => {
    setEditId(s.id);
    setEditEmail(s.email);
    setEditCode(s.appCode);
  };

  const saveEdit = useCallback(async () => {
    if (!editId || !user) return;
    await set(ref(db, `senders/${user.username}/${editId}`), {
      email: editEmail.trim(),
      appCode: editCode.trim(),
      status: 'active',
      addedAt: Date.now(),
    });
    setEditId(null);
    toast.success(t(lang, 'accountUpdated'));
  }, [editId, editEmail, editCode, user, lang]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Server className="w-6 h-6 text-primary" />
            {t(lang, 'senderManagement')}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{t(lang, 'senderMgmtDesc')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={testAll} disabled={testing === 'all' || senders.length === 0}>
            {testing === 'all'
              ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
              : <ShieldCheck className="w-4 h-4 mr-1.5" />
            }
            {t(lang, 'testAll')}
          </Button>
          <Button variant="destructive" size="sm" onClick={deleteAll} disabled={senders.length === 0}>
            <Trash2 className="w-4 h-4 mr-1.5" />
            {t(lang, 'deleteAll')}
          </Button>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            {t(lang, 'addAccount')}
          </Button>
        </div>
      </div>

      {/* Sender List */}
      <Card>
        <CardContent className="p-4">
          {senders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Server className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">{t(lang, 'noSenderDesc')}</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto custom-scrollbar">
              {senders.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30 border border-border hover:bg-secondary/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    {editId === s.id ? (
                      <div className="flex gap-2">
                        <Input
                          value={editEmail}
                          onChange={e => setEditEmail(e.target.value)}
                          className="text-xs"
                          placeholder={t(lang, 'email')}
                        />
                        <Input
                          value={editCode}
                          onChange={e => setEditCode(e.target.value)}
                          className="text-xs"
                          placeholder={t(lang, 'appCode')}
                        />
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <p className="text-sm font-mono truncate">{s.email}</p>
                        <p className="text-xs text-muted-foreground font-mono">
                          {s.appCode.substring(0, 6)}****
                        </p>
                      </div>
                    )}
                  </div>
                  <Badge
                    variant={s.status === 'active' ? 'default' : 'destructive'}
                    className="shrink-0 text-xs"
                  >
                    {s.status === 'active' ? t(lang, 'active') : t(lang, 'errorStatus')}
                  </Badge>
                  <div className="flex gap-1 shrink-0">
                    {editId === s.id ? (
                      <>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={saveEdit}>
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditId(null)}>
                          <XCircle className="w-4 h-4 text-destructive" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => testSingle(s.email, s.appCode, s.id)}
                          disabled={!!testing}
                        >
                          {testing === s.id
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <TestTube className="w-4 h-4" />
                          }
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(s)}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteSingle(s.id)}>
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

      {/* Add Dialog */}
      <Dialog open={showAdd} onOpenChange={(open) => { setShowAdd(open); if (!open) { setMassText(localStorage.getItem('senderDraft') || ''); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t(lang, 'addSenderTitle')}</DialogTitle>
            <DialogDescription className="sr-only">{t(lang, 'addSenderTitle')}</DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="manual" onValueChange={(v) => setAddTab(v as 'manual' | 'mass')} className="w-full">
            <TabsList className="w-full mb-4">
              <TabsTrigger value="manual" className="flex-1">{t(lang, 'manual')}</TabsTrigger>
              <TabsTrigger value="mass" className="flex-1">{t(lang, 'mass')}</TabsTrigger>
            </TabsList>
            <TabsContent value="manual" className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t(lang, 'email')}</Label>
                <Input
                  value={manualEmail}
                  onChange={e => setManualEmail(e.target.value)}
                  placeholder={t(lang, 'enterEmail')}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t(lang, 'appCode')}</Label>
                <Input
                  value={manualCode}
                  onChange={e => setManualCode(e.target.value)}
                  placeholder={t(lang, 'appCode')}
                />
              </div>
            </TabsContent>
            <TabsContent value="mass" className="space-y-1.5">
              <Label>{t(lang, 'format')}</Label>
              <Textarea
                value={massText}
                onChange={e => setMassText(e.target.value)}
                placeholder={`email1@gmail.com:code1\nemail2@gmail.com:code2`}
                rows={8}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">{t(lang, 'draftAutoSaved')}</p>
            </TabsContent>
          </Tabs>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowAdd(false)}>
              {t(lang, 'cancel')}
            </Button>
            <Button onClick={addTab === 'manual' ? addManual : addMass}>
              <Plus className="w-4 h-4 mr-1.5" />
              {addTab === 'manual' ? t(lang, 'save') : t(lang, 'addMass')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
