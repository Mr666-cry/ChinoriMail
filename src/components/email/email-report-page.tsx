'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Mail, Send, Server, User, Plus, Trash2, Loader2, CheckCircle2, XCircle, AlertTriangle, Clock } from 'lucide-react';
import { ref, onValue, push, set, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type Language, type EmailTemplate, type SenderAccount, type UserRole } from '@/lib/store';
import { toast } from 'sonner';

const COOLDOWN_MS = 120000;
const PREMIUM_ROLES: UserRole[] = ['premium', 'moderator', 'admin', 'high_management', 'developer', 'staff'];

function isPremium(role: UserRole): boolean {
  return PREMIUM_ROLES.includes(role);
}

export default function EmailReportPage() {
  const { user, showFloating } = useAppStore();
  const lang: Language = user?.language || 'id';

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('normal');
  const [targets, setTargets] = useState<string[]>([]);
  const [newTarget, setNewTarget] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [senderType, setSenderType] = useState<'global' | 'personal'>('global');
  const [globalSenders, setGlobalSenders] = useState<SenderAccount[]>([]);
  const [personalSenders, setPersonalSenders] = useState<SenderAccount[]>([]);
  const [globalSenderStatus, setGlobalSenderStatus] = useState<string>('active');
  const [sendCount, setSendCount] = useState<number>(1);
  const [customCount, setCustomCount] = useState('');
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<{ email: string; success: boolean; error?: string; sent: number }[]>([]);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const cooldownTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const senderLimitShown = useRef(false);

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

  // Fetch global sender status
  useEffect(() => {
    const statusRef = ref(db, 'globalSenderStatus');
    const unsub = onValue(statusRef, (snap) => {
      setGlobalSenderStatus(snap.val() || 'active');
    });
    return () => unsub();
  }, []);

  // Fetch global senders
  useEffect(() => {
    const gRef = ref(db, 'globalSenders');
    const unsub = onValue(gRef, (snap) => {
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
        setGlobalSenders(list.filter(s => s.status === 'active'));
      } else {
        setGlobalSenders([]);
      }
    });
    return () => unsub();
  }, []);

  // Fetch personal senders
  useEffect(() => {
    if (!user) return;
    const pRef = ref(db, `senders/${user.username}`);
    const unsub = onValue(pRef, (snap) => {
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
        setPersonalSenders(list.filter(s => s.status === 'active'));
      } else {
        setPersonalSenders([]);
      }
    });
    return () => unsub();
  }, [user]);

  // Cooldown listener via onValue on user's lastSendTime
  useEffect(() => {
    if (!user) return;
    const userRef = ref(db, `users/${user.username}/lastSendTime`);
    const unsub = onValue(userRef, (snap) => {
      const lastSend = snap.val() as number;
      if (lastSend && !isPremium(user.role)) {
        const remaining = Math.max(0, Math.ceil((COOLDOWN_MS - (Date.now() - lastSend)) / 1000));
        setCooldownRemaining(remaining);
        if (remaining > 0 && !cooldownTimer.current) {
          cooldownTimer.current = setInterval(() => {
            const r = Math.max(0, Math.ceil((COOLDOWN_MS - (Date.now() - lastSend)) / 1000));
            setCooldownRemaining(r);
            if (r <= 0 && cooldownTimer.current) {
              clearInterval(cooldownTimer.current);
              cooldownTimer.current = null;
            }
          }, 1000);
        }
      } else {
        setCooldownRemaining(0);
      }
    });
    return () => {
      unsub();
      if (cooldownTimer.current) {
        clearInterval(cooldownTimer.current);
        cooldownTimer.current = null;
      }
    };
  }, [user]);

  // Sender limit notification for non-premium users
  useEffect(() => {
    if (user && senderType === 'global' && !isPremium(user.role) && globalSenders.length > 1 && !senderLimitShown.current) {
      showFloating(t(lang, 'senderLimit'), 'error', '/toko', t(lang, 'storePage'));
      senderLimitShown.current = true;
    }
    if (senderType === 'personal' || globalSenders.length <= 1) {
      senderLimitShown.current = false;
    }
  }, [user, senderType, globalSenders.length, lang, showFloating]);

  const handleTemplateChange = useCallback((tplId: string) => {
    setSelectedTemplate(tplId);
    if (tplId === 'normal') {
      setTargets([]);
      setSubject('');
      setBody('');
      return;
    }
    const tpl = templates.find(tp => tp.id === tplId);
    if (tpl) {
      setTargets(tpl.target ? [tpl.target] : []);
      setSubject(tpl.subject || '');
      setBody(tpl.body || '');
    }
  }, [templates]);

  const addTarget = () => {
    const trimmed = newTarget.trim();
    if (trimmed && !targets.includes(trimmed)) {
      setTargets(prev => [...prev, trimmed]);
      setNewTarget('');
    }
  };

  const removeTarget = (target: string) => setTargets(prev => prev.filter(x => x !== target));

  const getActiveSenders = (): SenderAccount[] => {
    if (senderType === 'global') {
      if (globalSenderStatus === 'inactive') return [];
      if (!isPremium(user?.role || 'user')) return globalSenders.slice(0, 1);
      return globalSenders;
    }
    return personalSenders;
  };

  const getSendCount = (): number => {
    if (customCount) {
      const n = parseInt(customCount);
      if (n >= 1 && n <= 10) return n;
    }
    return sendCount;
  };

  const isCooldownActive = cooldownRemaining > 0 && !isPremium(user?.role || 'user');
  const activeSenders = getActiveSenders();
  const sendCountVal = getSendCount();
  const globalDisabled = globalSenderStatus === 'inactive';

  const handleSend = async () => {
    if (!user) return;
    if (activeSenders.length === 0) {
      toast.error(t(lang, 'noActiveSender'));
      return;
    }
    if (targets.length === 0) {
      toast.error(t(lang, 'addTargetFirst'));
      return;
    }
    if (!subject.trim() || !body.trim()) {
      toast.error(t(lang, 'subjectBodyRequired'));
      return;
    }

    setSending(true);
    setResults([]);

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
            count: sendCountVal,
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
          count: sendCountVal,
          senderType,
          timestamp: Date.now(),
          totalSent: data.totalSent || 0,
        });
      }
      // Update lastSendTime
      await set(ref(db, `users/${user.username}/lastSendTime`), Date.now());
      toast.success(t(lang, 'emailSent'));
    } catch {
      toast.error(t(lang, 'emailSendFailed'));
    }
    setSending(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Mail className="w-6 h-6 text-primary" />
          {t(lang, 'emailReport')}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'emailReportDesc')}</p>
      </div>

      <Card>
        <CardContent className="p-4 md:p-6 space-y-5">
          {/* Template Selection */}
          <div className="space-y-2">
            <Label>{t(lang, 'template')}</Label>
            <Select value={selectedTemplate} onValueChange={handleTemplateChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t(lang, 'selectTemplate')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">{t(lang, 'normal')}</SelectItem>
                {templates.map(tpl => (
                  <SelectItem key={tpl.id} value={tpl.id}>
                    {tpl.name || tpl.subject?.substring(0, 40)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Targets */}
          <div className="space-y-2">
            <Label>{t(lang, 'target')}</Label>
            <div className="flex gap-2">
              <Input
                placeholder={t(lang, 'enterEmail')}
                value={newTarget}
                onChange={e => setNewTarget(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addTarget()}
              />
              <Button onClick={addTarget} size="icon" variant="outline">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            {targets.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {targets.map(target => (
                  <Badge key={target} variant="secondary" className="gap-1 pr-1">
                    <span className="truncate max-w-48">{target}</span>
                    <button onClick={() => removeTarget(target)} className="ml-1 hover:text-destructive">
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Subject */}
          <div className="space-y-2">
            <Label>{t(lang, 'subject')}</Label>
            <Input
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder={t(lang, 'enterSubject')}
            />
          </div>

          {/* Body */}
          <div className="space-y-2">
            <Label>{t(lang, 'messageBody')}</Label>
            <Textarea
              value={body}
              onChange={e => setBody(e.target.value)}
              placeholder={t(lang, 'enterMessage')}
              rows={10}
              className="font-mono text-sm"
            />
          </div>

          {/* Sender Type */}
          <div className="space-y-2">
            <Label>{t(lang, 'sender')}</Label>
            {globalDisabled && (
              <Alert variant="destructive" className="mb-2">
                <AlertTriangle className="w-4 h-4" />
                <AlertDescription>{t(lang, 'globalSenderDeactivated')}</AlertDescription>
              </Alert>
            )}
            <div className="flex gap-2">
              <Button
                variant={senderType === 'global' ? 'default' : 'outline'}
                onClick={() => setSenderType('global')}
                disabled={globalDisabled}
                className="flex-1 flex items-center gap-2"
              >
                <Server className="w-4 h-4" />
                {t(lang, 'globalSender')}
                <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                  {globalSenders.length}
                </Badge>
              </Button>
              <Button
                variant={senderType === 'personal' ? 'default' : 'outline'}
                onClick={() => setSenderType('personal')}
                className="flex-1 flex items-center gap-2"
              >
                <User className="w-4 h-4" />
                {t(lang, 'personalSender')}
                <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                  {personalSenders.length}
                </Badge>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(lang, 'active')}: <strong className="text-foreground">{activeSenders.length}</strong>
            </p>
          </div>

          {/* Send Count */}
          <div className="space-y-2">
            <Label>{t(lang, 'sendCount')}</Label>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 4, 5].map(n => (
                <Button
                  key={n}
                  variant={sendCountVal === n && !customCount ? 'default' : 'outline'}
                  onClick={() => { setSendCount(n); setCustomCount(''); }}
                  size="sm"
                >
                  {n}X
                </Button>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={customCount}
                  onChange={e => { setCustomCount(e.target.value); if (e.target.value) setSendCount(parseInt(e.target.value)); }}
                  placeholder={t(lang, 'custom')}
                  className="w-24"
                />
                <span className="text-xs text-muted-foreground">{t(lang, 'max10')}</span>
              </div>
            </div>
          </div>

          {/* Cooldown warning */}
          {isCooldownActive && (
            <Alert className="border-yellow-500/50 bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
              <Clock className="w-4 h-4" />
              <AlertDescription>
                {t(lang, 'cooldownActive')} {cooldownRemaining} {t(lang, 'cooldownSeconds')}
              </AlertDescription>
            </Alert>
          )}

          {/* Send Button */}
          <Button
            className="w-full"
            onClick={handleSend}
            disabled={sending || isCooldownActive || activeSenders.length === 0}
            size="lg"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
            {sending ? t(lang, 'sending') : `${t(lang, 'send')} (${sendCountVal}X)`}
          </Button>

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-2">
              <Label>{t(lang, 'sendResults')}</Label>
              <div className="space-y-1.5 max-h-96 overflow-y-auto custom-scrollbar">
                {results.map((r, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm p-2.5 rounded-lg bg-secondary/50">
                    {r.success
                      ? <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                      : <XCircle className="w-4 h-4 text-destructive shrink-0" />
                    }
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
