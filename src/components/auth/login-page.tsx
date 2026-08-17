'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Mail, Lock, LogIn, Bot, ArrowRight, UserPlus, CheckCircle2, Sun, Moon, User, AlertTriangle } from 'lucide-react';
import { ref, get, onValue } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, SITE_NAME, type UserData, type WebsiteMode } from '@/lib/store';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { MaintenanceScreen, DownScreen } from '@/components/shared/special-screens';

type AuthTab = 'login' | 'register';

export default function LoginPage() {
  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [websiteMode, setWebsiteMode] = useState<WebsiteMode>('normal');

  // Login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { setUser } = useAppStore();
  const { theme, setTheme } = useTheme();

  // Language
  const lang = useAppStore((s) => 'id' as const);

  // Register state
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState(false);

  // Listen to website mode
  useEffect(() => {
    const unsub = onValue(ref(db, 'websiteStatus/mode'), (snap) => {
      setWebsiteMode((snap.val() as WebsiteMode) || 'normal');
    });
    return () => unsub();
  }, []);

  if (websiteMode === 'maintenance') return <MaintenanceScreen />;
  if (websiteMode === 'down') return <DownScreen />;

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setError(t(lang, 'enterUsername') + ' & ' + t(lang, 'enterPassword'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const snap = await get(ref(db, `users/${username.trim().toLowerCase()}`));
      if (!snap.exists()) {
        setError('Akun tidak ditemukan. Silakan daftar terlebih dahulu!');
        setLoading(false);
        return;
      }
      const data = snap.val() as UserData;
      if (data.banned) {
        setUser(data);
        setLoading(false);
        return;
      }
      if (data.password !== password) {
        setError('Password salah!');
        setLoading(false);
        return;
      }
      if (data.twoFactorEnabled && data.twoFactorCode) {
        useAppStore.getState().setPendingUser(data);
        useAppStore.getState().setAppView('two-factor');
        setLoading(false);
        return;
      }
      setUser(data);
    } catch {
      setError('Gagal terhubung ke server');
    }
    setLoading(false);
  };

  const handleRegister = async () => {
    setRegError('');
    setRegSuccess(false);

    if (!regUsername.trim() || !regPassword.trim()) {
      setRegError(t(lang, 'enterUsername') + ' & ' + t(lang, 'enterPassword'));
      return;
    }
    if (regUsername.trim().length < 3) {
      setRegError('Username minimal 3 karakter');
      return;
    }
    if (!/^[a-z0-9_]+$/.test(regUsername.trim().toLowerCase())) {
      setRegError('Username hanya boleh huruf kecil, angka, dan underscore');
      return;
    }
    if (regPassword.length < 4) {
      setRegError('Password minimal 4 karakter');
      return;
    }
    if (regPassword !== regConfirm) {
      setRegError('Password tidak cocok!');
      return;
    }

    setRegLoading(true);
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: regUsername.trim().toLowerCase(), password: regPassword }),
      });
      const data = await res.json();
      if (data.success) {
        setRegSuccess(true);
        toast.success('Akun berhasil dibuat! Silakan login.');
        setUsername(regUsername.trim().toLowerCase());
        setPassword(regPassword);
        setTimeout(() => {
          setActiveTab('login');
          setRegUsername('');
          setRegPassword('');
          setRegConfirm('');
          setRegSuccess(false);
        }, 1500);
      } else {
        setRegError(data.error || 'Gagal membuat akun');
      }
    } catch {
      setRegError('Gagal terhubung ke server');
    }
    setRegLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative font-sans">
      {/* Decorative gradient orbs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />

      <Card className="w-full max-w-md border-2 border-purple-500/30 shadow-2xl shadow-purple-500/10 relative z-10">
        <CardHeader className="text-center space-y-2 pb-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-2">
            <Mail className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold bg-gradient-to-r from-purple-500 to-violet-400 bg-clip-text text-transparent">
            {SITE_NAME}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {activeTab === 'login'
              ? t(lang, 'login')
              : t(lang, 'register')}
          </CardDescription>

          {/* Tab Switcher */}
          <div className="flex gap-1 p-1 bg-secondary rounded-lg mt-3">
            <button
              onClick={() => { setActiveTab('login'); setError(''); }}
              className={cn(
                'flex-1 py-2 rounded-md text-sm font-medium transition-all',
                activeTab === 'login'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <span className="flex items-center justify-center gap-1.5">
                <LogIn className="w-3.5 h-3.5" /> {t(lang, 'login')}
              </span>
            </button>
            <button
              onClick={() => { setActiveTab('register'); setRegError(''); setRegSuccess(false); }}
              className={cn(
                'flex-1 py-2 rounded-md text-sm font-medium transition-all',
                activeTab === 'register'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <span className="flex items-center justify-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5" /> {t(lang, 'register')}
              </span>
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* LOGIN TAB */}
          {activeTab === 'login' && (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t(lang, 'username')}</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder={t(lang, 'enterUsername')}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="pl-10"
                    onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t(lang, 'password')}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder={t(lang, 'enterPassword')}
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
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    {t(lang, 'login')}...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <LogIn className="w-4 h-4" /> {t(lang, 'login')}
                  </span>
                )}
              </Button>

              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
                <div className="relative flex justify-center text-xs"><span className="bg-card px-2 text-muted-foreground">atau</span></div>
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
            </>
          )}

          {/* REGISTER TAB */}
          {activeTab === 'register' && (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t(lang, 'username')}</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Minimal 3 karakter (huruf kecil, angka, _)"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value.toLowerCase())}
                    className="pl-10"
                    onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">Hanya huruf kecil, angka, dan underscore. Contoh: john_doe123</p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t(lang, 'password')}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder="Minimal 4 karakter"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="pl-10"
                    onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t(lang, 'confirmPassword')}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="password"
                    placeholder={t(lang, 'confirmPassword')}
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    className="pl-10"
                    onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                  />
                </div>
              </div>

              {regError && (
                <p className="text-sm text-destructive text-center bg-destructive/10 p-2 rounded-lg">{regError}</p>
              )}

              {regSuccess && (
                <div className="flex items-center gap-2 text-sm text-green-500 text-center justify-center bg-green-500/10 p-2.5 rounded-lg">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Pembuatan akun berhasil! Mengalihkan ke login...</span>
                </div>
              )}

              <Button
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                onClick={handleRegister}
                disabled={regLoading || regSuccess}
              >
                {regLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Mendaftar...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4" /> {t(lang, 'register')}
                  </span>
                )}
              </Button>

              <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                <div className="flex items-start gap-2 text-xs text-yellow-500">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>
                    Simpan baik-baik data login Anda. Kami tidak menyediakan fitur reset password langsung di website kecuali dari admin{' '}
                    <a href="https://t.me/SamuVloezz" target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">@SamuVloezz</a>
                  </p>
                </div>
              </div>
            </>
          )}

          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="w-full flex items-center justify-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
