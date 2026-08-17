'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Server, Mail, CheckCircle2, AlertTriangle, Skull, TrendingUp } from 'lucide-react';
import { ref, onValue } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type EmailLog, type WebsiteMode, type Language } from '@/lib/store';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { format, subDays, startOfDay } from 'date-fns';

const PIE_COLORS = ['#8b5cf6', '#a78bfa'];

export default function AdminDashboard() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [globalSenderCount, setGlobalSenderCount] = useState(0);
  const [websiteMode, setWebsiteMode] = useState<WebsiteMode>('normal');

  const fetchLogs = useCallback(() => {
    const unsub = onValue(ref(db, 'emailLogs'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: EmailLog[] = [];
        Object.entries(data).forEach(([, val]: [string, unknown]) => {
          list.push(val as EmailLog);
        });
        setLogs(list);
      } else {
        setLogs([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchLogs(); }, [fetchLogs]);

  useEffect(() => {
    const unsub = onValue(ref(db, 'users'), (snap) => {
      setTotalUsers(snap.exists() ? Object.keys(snap.val()).length : 0);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onValue(ref(db, 'globalSenders'), (snap) => {
      setGlobalSenderCount(snap.exists() ? Object.keys(snap.val()).length : 0);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onValue(ref(db, 'websiteStatus/mode'), (snap) => {
      setWebsiteMode((snap.val() as WebsiteMode) || 'normal');
    });
    return () => unsub();
  }, []);

  const lineData = Array.from({ length: 7 }, (_, i) => {
    const day = subDays(new Date(), 6 - i);
    const dayStart = startOfDay(day).getTime();
    const dayEnd = dayStart + 86400000;
    const dayLogs = logs.filter((l) => l.timestamp >= dayStart && l.timestamp < dayEnd);
    return {
      name: format(day, 'dd/MM'),
      emails: dayLogs.reduce((a, l) => a + (l.count * (l.totalSent || l.count)), 0),
      sessions: dayLogs.length,
    };
  });

  const globalCount = logs.filter((l) => l.senderType === 'global').length;
  const personalCount = logs.filter((l) => l.senderType === 'personal').length;
  const pieData = [
    { name: t(lang, 'globalSender'), value: globalCount || 0.5 },
    { name: t(lang, 'personalSender'), value: personalCount || 0.5 },
  ];

  const statusConfig: Record<string, { icon: typeof CheckCircle2; color: string; bg: string }> = {
    normal: { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10' },
    maintenance: { icon: AlertTriangle, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
    down: { icon: Skull, color: 'text-red-500', bg: 'bg-red-500/10' },
  };
  const st = statusConfig[websiteMode] || statusConfig.normal;
  const StatusIcon = st.icon;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t(lang, 'dashboard')}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'adminDashboardDesc')}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10"><Users className="w-5 h-5 text-primary" /></div>
              <div>
                <p className="text-2xl font-bold">{totalUsers}</p>
                <p className="text-xs text-muted-foreground">{t(lang, 'users')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10"><Server className="w-5 h-5 text-primary" /></div>
              <div>
                <p className="text-2xl font-bold">{globalSenderCount}</p>
                <p className="text-xs text-muted-foreground">{t(lang, 'senderGlobal')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10"><Mail className="w-5 h-5 text-primary" /></div>
              <div>
                <p className="text-2xl font-bold">{logs.length}</p>
                <p className="text-xs text-muted-foreground">{t(lang, 'totalEmails')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${st.bg}`}><StatusIcon className={`w-5 h-5 ${st.color}`} /></div>
              <div>
                <p className="text-sm font-bold">{t(lang, websiteMode)}</p>
                <p className="text-xs text-muted-foreground">{t(lang, 'statusWebsite')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> {t(lang, 'last7Days')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                <Line type="monotone" dataKey="emails" stroke="#8b5cf6" strokeWidth={2} dot={{ fill: '#8b5cf6' }} name={t(lang, 'emailsSent')} />
                <Line type="monotone" dataKey="sessions" stroke="#a78bfa" strokeWidth={2} dot={{ fill: '#a78bfa' }} name={t(lang, 'sessions')} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t(lang, 'senderUsage')}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}