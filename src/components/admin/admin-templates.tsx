'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { FileText, Plus, Trash2, Pencil, CheckCircle2, XCircle } from 'lucide-react';
import { ref, onValue, push, set, remove } from 'firebase/database';
import { db } from '@/lib/firebase';
import type { EmailTemplate } from '@/lib/store';
import { toast } from 'sonner';

export default function AdminTemplates() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  useEffect(() => {
    const unsub = onValue(ref(db, 'emailTemplates'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: EmailTemplate[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          list.push({ ...(val as EmailTemplate), id });
        });
        setTemplates(list);
      } else {
        setTemplates([]);
      }
    });
    return () => unsub();
  }, []);

  const saveTemplate = async () => {
    if (!subject.trim()) { toast.error('Subject harus diisi'); return; }
    if (editId) {
      await set(ref(db, `emailTemplates/${editId}`), { name, target, subject, body, createdBy: 'admin', createdAt: Date.now() });
      toast.success('Template diperbarui');
    } else {
      const newRef = push(ref(db, 'emailTemplates'));
      await set(newRef, { name: name || subject.substring(0, 30), target, subject, body, createdBy: 'admin', createdAt: Date.now() });
      toast.success('Template ditambahkan');
    }
    resetForm(); setShowForm(false);
  };

  const deleteTemplate = async (id: string) => {
    await remove(ref(db, `emailTemplates/${id}`));
    toast.success('Template dihapus');
  };

  const startEdit = (t: EmailTemplate) => {
    setEditId(t.id); setName(t.name); setTarget(t.target); setSubject(t.subject); setBody(t.body); setShowForm(true);
  };

  const resetForm = () => { setEditId(null); setName(''); setTarget(''); setSubject(''); setBody(''); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><FileText className="w-6 h-6 text-primary" /> Atur Template Email</h1>
          <p className="text-muted-foreground text-sm mt-1">Buat dan kelola template untuk pengguna</p>
        </div>
        <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }}><Plus className="w-4 h-4 mr-1" />Template Baru</Button>
      </div>

      {/* Template Form */}
      {showForm && (
        <Card className="border-primary/30">
          <CardHeader><CardTitle className="text-base">{editId ? 'Edit Template' : 'Template Baru'}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1"><Label>Nama Template</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Nama template" /></div>
            <div className="space-y-1"><Label>Tujuan</Label><Input value={target} onChange={e => setTarget(e.target.value)} placeholder="email@domain.com (opsional)" /></div>
            <div className="space-y-1"><Label>Subject</Label><Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Subject email" /></div>
            <div className="space-y-1"><Label>Isi Pesan</Label><Textarea value={body} onChange={e => setBody(e.target.value)} placeholder="Isi pesan email..." rows={8} className="font-mono text-sm" /></div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>Batal</Button>
              <Button onClick={saveTemplate}><CheckCircle2 className="w-4 h-4 mr-1" />Simpan</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Template List */}
      {templates.length > 0 && (
        <div className="space-y-3">
          {templates.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{t.name || 'Tanpa Nama'}</p>
                    {t.target && <p className="text-xs text-muted-foreground mt-0.5">Tujuan: {t.target}</p>}
                    <p className="text-xs text-primary mt-1 truncate">{t.subject}</p>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.body?.substring(0, 120)}...</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(t)}><Pencil className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteTemplate(t.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}