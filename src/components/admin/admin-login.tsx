'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Shield, Lock, LogIn, Mail, ArrowLeft } from 'lucide-react';
import { useAppStore, t, SITE_NAME } from '@/lib/store';
import { toast } from 'sonner';

export default function AdminLogin() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const { setAdminLoggedIn, setAppView } = useAppStore();
  const lang = 'id' as const;

  const handleLogin = async () => {
    if (!code.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (data.success) {
        setAdminLoggedIn(true);
      } else {
        toast.error(data.error || 'Kode akses salah');
      }
    } catch {
      toast.error('Gagal terhubung ke server');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative font-sans">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />

      <Card className="w-full max-w-md border-2 border-purple-500/30 shadow-2xl shadow-purple-500/10 relative z-10">
        <CardHeader className="text-center space-y-2 pb-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-2">
            <Shield className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">
            {SITE_NAME} {t(lang, 'admin')}
          </CardTitle>
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <Mail className="w-3.5 h-3.5" />
            <span className="text-xs">Administrator Panel</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Kode Akses</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="password"
                placeholder="Masukkan kode akses"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="pl-10"
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              />
            </div>
          </div>
          <Button className="w-full" onClick={handleLogin} disabled={loading}>
            {loading ? (
              <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <LogIn className="w-4 h-4 mr-2" />
            )}
            {loading ? 'Memverifikasi...' : 'Masuk Admin'}
          </Button>
          <button
            onClick={() => setAppView('login')}
            className="w-full flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke login pengguna
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
