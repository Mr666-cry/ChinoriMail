'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Settings, CheckCircle2, Wrench, Skull } from 'lucide-react';
import { ref, set, onValue } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type WebsiteMode, type Language } from '@/lib/store';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const modes: { key: WebsiteMode; icon: typeof CheckCircle2; color: string; ringColor: string }[] = [
  { key: 'normal', icon: CheckCircle2, color: 'text-green-500', ringColor: 'ring-green-500 border-green-500/30' },
  { key: 'maintenance', icon: Wrench, color: 'text-yellow-500', ringColor: 'ring-yellow-500 border-yellow-500/30' },
  { key: 'down', icon: Skull, color: 'text-red-500', ringColor: 'ring-red-500 border-red-500/30' },
];

export default function AdminMode() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [currentMode, setCurrentMode] = useState<WebsiteMode>('normal');

  const fetchMode = useCallback(() => {
    const unsub = onValue(ref(db, 'websiteStatus/mode'), (snap) => {
      setCurrentMode((snap.val() as WebsiteMode) || 'normal');
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchMode(); }, [fetchMode]);

  const setMode = async (mode: WebsiteMode) => {
    await set(ref(db, 'websiteStatus/mode'), mode);
    setCurrentMode(mode);
    toast.success(`${t(lang, 'modeChanged')} ${t(lang, mode)}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Settings className="w-6 h-6 text-primary" /> {t(lang, 'websiteMode')}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'settings')}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {modes.map((m) => {
          const Icon = m.icon;
          const isActive = currentMode === m.key;
          return (
            <Card
              key={m.key}
              className={cn('cursor-pointer transition-all hover:scale-[1.02]', isActive && `ring-2 ${m.ringColor}`)}
              onClick={() => setMode(m.key)}
            >
              <CardContent className="p-6 text-center space-y-3">
                <div className="mx-auto w-12 h-12 rounded-full bg-current/10 flex items-center justify-center">
                  <Icon className={`w-6 h-6 ${m.color}`} />
                </div>
                <h3 className="font-bold text-lg">{t(lang, m.key)}</h3>
                <p className="text-xs text-muted-foreground">{t(lang, `${m.key}Desc`)}</p>
                {isActive && <p className={`text-xs font-semibold ${m.color}`}>* {t(lang, 'modeActive')}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}