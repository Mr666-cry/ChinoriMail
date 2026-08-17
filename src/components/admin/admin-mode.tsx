'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Settings, CheckCircle2, AlertTriangle, Skull, Wrench, MonitorDown } from 'lucide-react';
import { ref, set, onValue } from 'firebase/database';
import { db } from '@/lib/firebase';
import type { WebsiteMode } from '@/lib/store';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const modes: { key: WebsiteMode; label: string; desc: string; icon: typeof CheckCircle2; color: string }[] = [
  { key: 'normal', label: 'Normal', desc: 'Website berjalan normal', icon: CheckCircle2, color: 'text-green-500 border-green-500/30 bg-green-500/5' },
  { key: 'maintenance', label: 'Maintenance', desc: 'Website sedang dalam perbaikan', icon: Wrench, color: 'text-yellow-500 border-yellow-500/30 bg-yellow-500/5' },
  { key: 'down', label: 'Down/Mati', desc: 'Website dimatikan', icon: Skull, color: 'text-red-500 border-red-500/30 bg-red-500/5' },
];

export default function AdminMode() {
  const [currentMode, setCurrentMode] = useState<WebsiteMode>('normal');

  useEffect(() => {
    const unsub = onValue(ref(db, 'websiteStatus/mode'), (snap) => {
      setCurrentMode((snap.val() as WebsiteMode) || 'normal');
    });
    return () => unsub();
  }, []);

  const setMode = async (mode: WebsiteMode) => {
    await set(ref(db, 'websiteStatus/mode'), mode);
    setCurrentMode(mode);
    toast.success(`Mode diubah ke ${mode}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Settings className="w-6 h-6 text-primary" /> Atur Mode Website</h1>
        <p className="text-muted-foreground text-sm mt-1">Atur tampilan website untuk pengguna</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {modes.map((m) => {
          const Icon = m.icon;
          const isActive = currentMode === m.key;
          return (
            <Card
              key={m.key}
              className={cn('cursor-pointer transition-all hover:scale-[1.02]', isActive && 'ring-2 ring-primary border-primary/50', m.color)}
              onClick={() => setMode(m.key)}
            >
              <CardContent className="p-6 text-center space-y-3">
                <div className="mx-auto w-12 h-12 rounded-full bg-current/10 flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-lg">{m.label}</h3>
                <p className="text-xs text-muted-foreground">{m.desc}</p>
                {isActive && <p className="text-xs font-semibold text-primary">● Aktif</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}