'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Mail, Lock, LogIn, Bot, ArrowRight } from 'lucide-react';
import { ref, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, type UserData } from '@/lib/store';
import { useTheme } from 'next-themes';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { setUser } = useAppStore();
  const { theme, setTheme } = useTheme();

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setError('Username dan password harus diisi');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const snap = await get(ref(db, `users/${username.trim().toLowerCase()}`));
      if (!snap.exists()) {
        setError('Akun tidak ditemukan. Buat akun via Telegram bot!');
        setLoading(false);
        return;
      }
      const data = snap.val() as UserData;
      if (data.password !== password) {
        setError('Password salah!');
        setLoading(false);
        return;
      }
      setUser(data);
    } catch {
      setError('Gagal terhubung ke server');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative">
      {/* Decorative gradient orbs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />

      <Card className="w-full max-w-md border-2 border-purple-500/30 shadow-2xl shadow-purple-500/10 relative z-10">
        <CardHeader className="text-center space-y-2 pb-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-2">
            <Mail className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-purple-500 to-violet-400 bg-clip-text text-transparent">
            Mail Reporter
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Masuk ke akun Anda
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Username</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Masukkan username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="pl-10"
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="password"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10"
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              />
            </div>
          </div>
          {error && (
            <p className="text-sm text-destructive text-center bg-destructive/10 p-2 rounded-lg">{error}</p>
          )}
          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" /> Masuk...</span>
            ) : (
              <span className="flex items-center gap-2"><LogIn className="w-4 h-4" /> Masuk</span>
            )}
          </Button>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center text-xs"><span className="bg-card px-2 text-muted-foreground">atau buat akun baru</span></div>
          </div>

          <Card className="border-dashed border-purple-500/40 bg-primary/5">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-primary">
                <Bot className="w-4 h-4" />
                <span>Buat Akun via Telegram Bot</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Buat akun melalui bot Telegram kami secara otomatis
              </p>
              <a
                href="https://t.me/Mailreporterbot_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full text-sm font-medium bg-primary/10 text-primary hover:bg-primary/20 rounded-lg py-2.5 px-3 transition-colors"
              >
                <span>Buka Bot Telegram</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </CardContent>
          </Card>

          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
          >
            {theme === 'dark' ? '☀️ Mode Terang' : '🌙 Mode Gelap'}
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
