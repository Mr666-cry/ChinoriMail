'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, Users, Mail, Server, TrendingUp, AlertCircle, CheckCircle2, Skull } from 'lucide-react';
import { ref, onValue, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, type EmailLog, type WebsiteMode, type UserData } from '@/lib/store';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { format, subDays, startOfDay } from 'date-fns';
import { id as idLocale } from 'date-fns/locale/id';

const COLORS = ['#8b5cf6', '#a78bfa', '#c4b5fd', '#6d28d9', '#5b21b6', '#7c3aed'];

export default function AdminDashboard() {
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [globalSenderCount, setGlobalSenderCount] = useState(0);
  const [websiteMode, setWebsiteMode] = useState<WebsiteMode>('normal');

  // Fetch logs
  useEffect(() => {
    const logRef = ref(db, 'emailLogs');
    const unsub = onValue(logRef, (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: EmailLog[] = [];
        Object.entries(data).forEach(([, val]: [string, unknown]) => {
          list.push(val as EmailLog);
        });
        setLogs(list);
      }
    });
    return () => unsub();
  }, []);

  // Fetch users count
  useEffect(() => {
    const unsub = onValue(ref(db, 'users'), (snap) => {
      setTotalUsers(snap.exists() ? Object.keys(snap.val()).length : 0);
    });
    return () => unsub();
  }, []);

  // Fetch global senders count
  useEffect(() => {
    const unsub = onValue(ref(db, 'globalSenders'), (snap) => {
      setGlobalSenderCount(snap.exists() ? Object.keys(snap.val()).length : 0);
    });
    return () => unsub();
  }, []);

  // Fetch website mode
  useEffect(() => {
    const unsub = onValue(ref(db, 'websiteStatus/mode'), (snap) => {
      setWebsiteMode((snap.val() as WebsiteMode) || 'normal');
    });
    return () => unsub();
  }, []);

  // Line chart data - last 7 days
  const lineData = Array.from({ length: 7 }, (_, i) => {
    const day = subDays(new Date(), 6 - i);
    const dayStart = startOfDay(day).getTime();
    const dayEnd = dayStart + 86400000;
    const dayLogs = logs.filter(l => l.timestamp >= dayStart && l.timestamp < dayEnd);
    return {
      name: format(day, 'dd/MM', { locale: idLocale }),
      kirim: dayLogs.reduce((a, l) => a + (l.count * (l.totalSent || l.count)), 0),
      sesi: dayLogs.length,
    };
  });

  // Pie chart - sender type usage
  const globalCount = logs.filter(l => l.senderType === 'global').length;
  const personalCount = logs.filter(l => l.senderType === 'personal').length;
  const pieData = [
    { name: 'Global Sender', value: globalCount || 1 },
    { name: 'Sender Mandiri', value: personalCount || 0 },
  ];

  const statusConfig = {
    normal: { label: 'Normal', icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10' },
    maintenance: { label: 'Maintenance', icon: AlertCircle, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
    down: { label: 'Down/Mati', icon: Skull, color: 'text-red-500', bg: 'bg-red-500/10' },
  };
  const status = statusConfig[websiteMode];
  const StatusIcon = status.icon;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard Admin</h1>
        <p className="text-muted-foreground text-sm mt-1">Monitoring dan statistik website</p>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10"><Users className="w-5 h-5 text-primary" /></div>
              <div><p className="text-2xl font-bold">{totalUsers}</p><p className="text-xs text-muted-foreground">Pengguna</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10"><Server className="w-5 h-5 text-primary" /></div>
              <div><p className="text-2xl font-bold">{globalSenderCount}</p><p className="text-xs text-muted-foreground">Global Sender</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10"><Mail className="w-5 h-5 text-primary" /></div>
              <div><p className="text-2xl font-bold">{logs.length}</p><p className="text-xs text-muted-foreground">Total Kirim</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${status.bg}`}><StatusIcon className={`w-5 h-5 ${status.color}`} /></div>
              <div><p className="text-sm font-bold">{status.label}</p><p className="text-xs text-muted-foreground">Status Website</p></div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Statistik 7 Hari Terakhir</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                <Line type="monotone" dataKey="kirim" stroke="#8b5cf6" strokeWidth={2} dot={{ fill: '#8b5cf6' }} name="Email Terkirim" />
                <Line type="monotone" dataKey="sesi" stroke="#a78bfa" strokeWidth={2} dot={{ fill: '#a78bfa' }} name="Sesi" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Penggunaan Sender</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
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
