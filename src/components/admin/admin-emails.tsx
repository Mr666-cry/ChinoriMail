'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Mail, Trash2 } from 'lucide-react';
import { ref, onValue, remove, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { toast } from 'sonner';
import { format } from 'date-fns';

function censorEmail(email: string) {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.substring(0, Math.min(4, Math.ceil(local.length / 2)));
  const masked = '*'.repeat(Math.max(local.length - visible.length, 3));
  return `${visible}${masked}@${domain}`;
}

interface RegisteredEmail {
  id: string;
  email: string;
  addedAt: number;
  addedBy: string;
}

export default function AdminEmails() {
  const [emails, setEmails] = useState<RegisteredEmail[]>([]);

  useEffect(() => {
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

  const deleteEmail = async (id: string) => {
    await remove(ref(db, `registeredEmails/${id}`));
    toast.success('Email dihapus');
  };

  const deleteAll = async () => {
    await remove(ref(db, 'registeredEmails'));
    setEmails([]);
    toast.success('Semua email dihapus');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Mail className="w-6 h-6 text-primary" /> List Email Terdaftar</h1>
          <p className="text-muted-foreground text-sm mt-1">Email yang terdaftar di sistem (disensor)</p>
        </div>
        <Button variant="destructive" size="sm" onClick={deleteAll} disabled={!emails.length}>
          <Trash2 className="w-4 h-4 mr-1" />Reset Semua
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          {emails.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">Belum ada email terdaftar</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto custom-scrollbar">
              {emails.map((e) => (
                <div key={e.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 border border-border">
                  <div>
                    <p className="text-sm font-mono">{censorEmail(e.email)}</p>
                    <p className="text-xs text-muted-foreground">
                      {e.addedBy && `oleh @${e.addedBy} · `}
                      {e.addedAt && format(e.addedAt, 'dd/MM/yyyy HH:mm')}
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