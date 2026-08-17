'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  Server, Plus, Trash2, TestTube, Pencil, Upload,
  CheckCircle2, XCircle, Loader2, ShieldCheck
} from 'lucide-react';
import { ref, onValue, push, set, remove, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, type SenderAccount } from '@/lib/store';
import { toast } from 'sonner';

export default function SenderManagementPage() {
  const { user } = useAppStore();
  const [senders, setSenders] = useState<SenderAccount[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState<'manual' | 'mass'>('manual');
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

  // Load draft
  useEffect(() => {
    if (massText) localStorage.setItem('senderDraft', massText);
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

  const testSingle = async (email: string, appCode: string, id: string) => {
    setTesting(id);
    try {
      const res = await fetch('/api/test-sender', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, appCode }),
      });
      const data = await res.json();
      // Update status
      await set(ref(db, `senders/${user?.username}/${id}/status`), data.success ? 'active' : 'error');
      toast[data.success ? 'success' : 'error'](data.success ? `${email} - Koneksi berhasil!` : `${email} - Gagal: ${data.error}`);
    } catch {
      toast.error('Gagal test koneksi');
    }
    setTesting(null);
  };

  const testAll = async () => {
    setTesting('all');
    for (const s of senders) {
      await testSingle(s.email, s.appCode, s.id);
    }
    setTesting(null);
  };

  const deleteSingle = async (id: string) => {
    await remove(ref(db, `senders/${user?.username}/${id}`));
    toast.success('Akun dihapus');
  };

  const deleteAll = async () => {
    await remove(ref(db, `senders/${user?.username}`));
    setSenders([]);
    toast.success('Semua akun dihapus');
  };

  const addManual = async () => {
    if (!manualEmail.trim() || !manualCode.trim()) {
      toast.error('Email dan App Code harus diisi');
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
    toast.success('Akun ditambahkan');
  };

  const addMass = async () => {
    const lines = massText.trim().split('\n').filter(l => l.includes(':'));
    if (lines.length === 0) {
      toast.error('Format tidak valid. Gunakan: email:appcode');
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
    toast.success(`${lines.length} akun ditambahkan`);
  };

  const startEdit = (s: SenderAccount) => {
    setEditId(s.id);
    setEditEmail(s.email);
    setEditCode(s.appCode);
  };

  const saveEdit = async () => {
    if (!editId || !user) return;
    await set(ref(db, `senders/${user.username}/${editId}`), {
      email: editEmail.trim(),
      appCode: editCode.trim(),
      status: 'active',
      addedAt: Date.now(),
    });
    setEditId(null);
    toast.success('Akun diperbarui');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Server className="w-6 h-6 text-primary" /> Kelola Sender</h1>
          <p className="text-muted-foreground text-sm mt-1">Kelola akun pengirim email Anda</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={testAll} disabled={testing === 'all' || senders.length === 0}>
            {testing === 'all' ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <ShieldCheck className="w-4 h-4 mr-1" />}
            Tes Semua
          </Button>
          <Button variant="destructive" size="sm" onClick={deleteAll} disabled={senders.length === 0}>
            <Trash2 className="w-4 h-4 mr-1" /> Hapus Semua
          </Button>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4 mr-1" /> Tambah Akun
          </Button>
        </div>
      </div>

      {/* Sender List */}
      <Card>
        <CardContent className="p-4">
          {senders.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">Belum ada akun sender. Tambahkan akun baru.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto custom-scrollbar">
              {senders.map((s) => (
                <div key={s.id} className="flex items-center gap-2 p-3 rounded-lg bg-secondary/50 border border-border">
                  <div className="flex-1 min-w-0">
                    {editId === s.id ? (
                      <div className="flex gap-2">
                        <Input value={editEmail} onChange={e => setEditEmail(e.target.value)} className="text-xs" placeholder="email" />
                        <Input value={editCode} onChange={e => setEditCode(e.target.value)} className="text-xs" placeholder="appcode" />
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-mono truncate">{s.email}</p>
                        <p className="text-xs text-muted-foreground font-mono">{s.appCode.substring(0, 6)}****</p>
                      </>
                    )}
                  </div>
                  <Badge variant={s.status === 'active' ? 'default' : 'destructive'} className="shrink-0">
                    {s.status === 'active' ? 'Aktif' : 'Error'}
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
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(s)}><Pencil className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteSingle(s.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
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
      <Dialog open={showAdd} onOpenChange={(o) => { setShowAdd(o); if (!o) { setMassText(localStorage.getItem('senderDraft') || ''); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Tambah Akun Sender</DialogTitle></DialogHeader>
          <div className="flex gap-2 mb-4">
            <Button variant={addMode === 'manual' ? 'default' : 'outline'} size="sm" onClick={() => setAddMode('manual')} className="flex-1">Manual</Button>
            <Button variant={addMode === 'mass' ? 'default' : 'outline'} size="sm" onClick={() => setAddMode('mass')} className="flex-1">Massal</Button>
          </div>

          {addMode === 'manual' ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Email</Label>
                <Input value={manualEmail} onChange={e => setManualEmail(e.target.value)} placeholder="email@gmail.com" />
              </div>
              <div className="space-y-1">
                <Label>App Code</Label>
                <Input value={manualCode} onChange={e => setManualCode(e.target.value)} placeholder="app kode" />
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <Label>Format: email@gmail.com:appcode (satu per baris)</Label>
              <Textarea
                value={massText} onChange={e => setMassText(e.target.value)}
                placeholder={`email1@gmail.com:code1\nemail2@gmail.com:code2`}
                rows={8}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">Draft disimpan otomatis di browser</p>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Batal</Button>
            <Button onClick={addMode === 'manual' ? addManual : addMass}>
              <Plus className="w-4 h-4 mr-1" /> {addMode === 'manual' ? 'Tambah' : 'Tambah Massal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
