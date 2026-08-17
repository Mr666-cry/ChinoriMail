'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { FileText, Plus, Trash2, Pencil, CheckCircle2, XCircle } from 'lucide-react';
import { ref, onValue, push, set, remove } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type EmailTemplate, type Language } from '@/lib/store';
import { toast } from 'sonner';

export default function AdminTemplates() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const fetchTemplates = useCallback(() => {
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

  useEffect(() => { return fetchTemplates(); }, [fetchTemplates]);

  const saveTemplate = async () => {
    if (!subject.trim()) { toast.error(t(lang, 'subjectRequired')); return; }
    if (editId) {
      await set(ref(db, `emailTemplates/${editId}`), { name, target, subject, body, createdBy: 'admin', createdAt: Date.now() });
      toast.success(t(lang, 'templateUpdated'));
    } else {
      const newRef = push(ref(db, 'emailTemplates'));
      await set(newRef, { name: name || subject.substring(0, 30), target, subject, body, createdBy: 'admin', createdAt: Date.now() });
      toast.success(t(lang, 'templateAdded'));
    }
    resetForm(); setShowForm(false);
  };

  const deleteTemplate = async (id: string) => {
    await remove(ref(db, `emailTemplates/${id}`));
    toast.success(t(lang, 'templateDeleted'));
  };

  const startEdit = (tmpl: EmailTemplate) => {
    setEditId(tmpl.id); setName(tmpl.name); setTarget(tmpl.target); setSubject(tmpl.subject); setBody(tmpl.body); setShowForm(true);
  };

  const resetForm = () => { setEditId(null); setName(''); setTarget(''); setSubject(''); setBody(''); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><FileText className="w-6 h-6 text-primary" /> {t(lang, 'templates')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t(lang, 'templateMgmtDesc')}</p>
        </div>
        <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }}><Plus className="w-4 h-4 mr-1" />{t(lang, 'newTemplate')}</Button>
      </div>

      {templates.length > 0 ? (
        <div className="space-y-2">
          {templates.map((tmpl) => (
            <Card key={tmpl.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{tmpl.name || t(lang, 'noTemplate')}</p>
                    {tmpl.target && <p className="text-xs text-muted-foreground mt-0.5">{t(lang, 'target')}: {tmpl.target}</p>}
                    <p className="text-xs text-primary mt-1 truncate">{tmpl.subject}</p>
                    {tmpl.body && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{tmpl.body.substring(0, 120)}...</p>}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(tmpl)}><Pencil className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteTemplate(tmpl.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-4">
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noTemplates')}</p>
          </CardContent>
        </Card>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editId ? t(lang, 'edit') : t(lang, 'newTemplate')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t(lang, 'templateName')}</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t(lang, 'templateName')} /></div>
            <div className="space-y-1"><Label>{t(lang, 'target')}</Label><Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder={t(lang, 'enterEmail')} /></div>
            <div className="space-y-1"><Label>{t(lang, 'subject')}</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t(lang, 'enterSubject')} /></div>
            <div className="space-y-1"><Label>{t(lang, 'messageBody')}</Label><Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={t(lang, 'enterMessage')} rows={8} className="font-mono text-sm" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>{t(lang, 'cancel')}</Button>
            <Button onClick={saveTemplate}><CheckCircle2 className="w-4 h-4 mr-1" />{t(lang, 'save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}