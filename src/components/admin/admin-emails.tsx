'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Globe, Trash2 } from 'lucide-react';
import { ref, onValue, remove } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type Language } from '@/lib/store';
import { toast } from 'sonner';
import { format } from 'date-fns';

function censorEmail(email: string) {
  const atIdx = email.indexOf('@');
  if (atIdx <= 0) return email;
  const local = email.substring(0, atIdx);
  const domain = email.substring(atIdx);
  const visible = local.substring(0, Math.min(4, local.length));
  const masked = '*'.repeat(Math.max(local.length - visible.length, 4));
  return `${visible}${masked}${domain}`;
}

interface RegisteredEmail {
  id: string;
  email: string;
  addedAt: number;
  addedBy: string;
}

export default function AdminEmails() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [emails, setEmails] = useState<RegisteredEmail[]>([]);

  const fetchEmails = useCallback(() => {
    const unsub = onValue(ref(db, 'registeredEmails'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: RegisteredEmail[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          list.push({ ...(val as RegisteredEmail), id });
        });
        setEmails(list);
      } else {
        setEmails([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchEmails(); }, [fetchEmails]);

  const deleteEmail = async (id: string) => {
    await remove(ref(db, `registeredEmails/${id}`));
    toast.success(t(lang, 'emailDeleted'));
  };

  const deleteAll = async () => {
    await remove(ref(db, 'registeredEmails'));
    setEmails([]);
    toast.success(t(lang, 'allEmailsDeleted'));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Globe className="w-6 h-6 text-primary" /> {t(lang, 'registeredEmails')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t(lang, 'censoredEmails')}</p>
        </div>
        <Button variant="destructive" size="sm" onClick={deleteAll} disabled={!emails.length}>
          <Trash2 className="w-4 h-4 mr-1" />{t(lang, 'deleteAll')}
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          {emails.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noEmails')}</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {emails.map((e) => (
                <div key={e.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 border border-border">
                  <div>
                    <p className="text-sm font-mono">{censorEmail(e.email)}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.addedBy ? `@${e.addedBy} · ` : ''}
                      {e.addedAt ? format(e.addedAt, 'dd/MM/yyyy HH:mm') : ''}
                    </p>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => deleteEmail(e.id)}>
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}