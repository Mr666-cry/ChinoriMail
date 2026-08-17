'use client';

import { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  User, Moon, Sun, Shield, LogOut, Camera, Key, Languages,
  MessageCircle, Send, Radio, AlertTriangle, ShieldCheck, Eye, EyeOff
} from 'lucide-react';
import { ref, update, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type Language } from '@/lib/store';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';

const LANG_OPTIONS: { value: Language; label: string }[] = [
  { value: 'id', label: 'Indonesia' },
  { value: 'en', label: 'English' },
  { value: 'zh', label: '\u4e2d\u6587' },
];

function generate2FACode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export default function AccountPage() {
  const { user, setUser, setMainTab, logout } = useAppStore();
  const { theme, setTheme } = useTheme();

  // Use local language state so re-renders happen immediately on change
  const [language, setLanguage] = useState<Language>(() => user?.language || 'id');
  const lang = language;

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(() => user?.twoFactorEnabled || false);
  const [show2FACode, setShow2FACode] = useState(false);
  const [generatedCode, setGeneratedCode] = useState('');
  const [profilePic, setProfilePic] = useState(() => user?.profilePic || '');
  const [displayName, setDisplayName] = useState(() => user?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const saveProfile = useCallback(async () => {
    if (!user) return;
    setSaving(true);
    const updates: Record<string, unknown> = {
      displayName: displayName.trim() || user.username,
      language,
      profilePic,
    };

    // Handle password change
    if (newPassword.trim()) {
      if (newPassword !== confirmPassword) {
        toast.error(t(lang, 'passwordMismatch'));
        setSaving(false);
        return;
      }
      if (newPassword.length < 4) {
        toast.error(t(lang, 'passwordMin'));
        setSaving(false);
        return;
      }
      updates.password = newPassword;
      setNewPassword('');
      setConfirmPassword('');
    }

    await update(ref(db, `users/${user.username}`), updates);

    // Refresh user data from Firebase
    const snap = await get(ref(db, `users/${user.username}`));
    if (snap.exists()) {
      setUser(snap.val());
    }
    setSaving(false);
    toast.success(t(lang, 'profileUpdated'));
  }, [user, displayName, language, profilePic, newPassword, confirmPassword, lang, setUser]);

  const handleEnable2FA = useCallback(async () => {
    if (!user) return;
    const code = generate2FACode();
    setGeneratedCode(code);
    await update(ref(db, `users/${user.username}`), {
      twoFactorEnabled: true,
      twoFactorCode: code,
    });
    setTwoFactorEnabled(true);
    setShow2FACode(true);
    toast.success(t(lang, 'twoFaEnabled'));

    // Refresh user
    const snap = await get(ref(db, `users/${user.username}`));
    if (snap.exists()) setUser(snap.val());
  }, [user, lang, setUser]);

  const handleDisable2FA = useCallback(async () => {
    if (!user) return;
    await update(ref(db, `users/${user.username}`), {
      twoFactorEnabled: false,
      twoFactorCode: '',
    });
    setTwoFactorEnabled(false);
    setShow2FACode(false);
    setGeneratedCode('');
    toast.success(t(lang, 'twoFaDisabled'));

    const snap = await get(ref(db, `users/${user.username}`));
    if (snap.exists()) setUser(snap.val());
  }, [user, lang, setUser]);

  const avatarFallback = (displayName || user?.username || 'U').substring(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <User className="w-6 h-6 text-primary" />
          {t(lang, 'account')}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'accountDesc')}</p>
      </div>

      {/* Profile Picture */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Camera className="w-4 h-4" />
            {t(lang, 'profilePic')}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="w-16 h-16 shrink-0">
            {profilePic ? <AvatarImage src={profilePic} alt="Profile" /> : null}
            <AvatarFallback className="text-xl font-bold bg-primary text-primary-foreground">
              {avatarFallback}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-2">
            <Input
              value={profilePic}
              onChange={e => setProfilePic(e.target.value)}
              placeholder="https://example.com/avatar.jpg"
            />
            <p className="text-xs text-muted-foreground">{t(lang, 'profilePicUrl')}</p>
          </div>
        </CardContent>
      </Card>

      {/* Display Name */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="w-4 h-4" />
            {t(lang, 'displayName')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>{t(lang, 'username')}</Label>
            <Input value={user?.username || ''} disabled className="bg-muted" />
            <p className="text-xs text-muted-foreground">{t(lang, 'usernameFixed')}</p>
          </div>
          <div className="space-y-1.5">
            <Label>{t(lang, 'displayName')}</Label>
            <Input
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              placeholder={t(lang, 'chatDisplay')}
            />
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Key className="w-4 h-4" />
            {t(lang, 'changePassword')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>{t(lang, 'newPassword')}</Label>
            <div className="relative">
              <Input
                type={showNewPw ? 'text' : 'password'}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder={t(lang, 'newPassword')}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNewPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t(lang, 'confirmPassword')}</Label>
            <div className="relative">
              <Input
                type={showConfirmPw ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder={t(lang, 'confirmPassword')}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <Alert className="border-yellow-500/30 bg-yellow-500/5">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            <AlertDescription className="text-xs text-muted-foreground">
              {t(lang, 'twoFactorWarning')}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Theme */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            {t(lang, 'appearance')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">{t(lang, 'darkMode')}</p>
              <p className="text-xs text-muted-foreground">{t(lang, 'darkModeDesc')}</p>
            </div>
            <Switch checked={theme === 'dark'} onCheckedChange={(c) => setTheme(c ? 'dark' : 'light')} />
          </div>
        </CardContent>
      </Card>

      {/* 2FA */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="w-4 h-4" />
            {t(lang, 'twoFactor')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">{t(lang, 'twoFactor')}</p>
              <p className="text-xs text-muted-foreground">{t(lang, 'twoFactorDescAcc')}</p>
            </div>
            <Switch
              checked={twoFactorEnabled}
              onCheckedChange={(checked) => {
                if (checked) handleEnable2FA();
                else handleDisable2FA();
              }}
            />
          </div>

          {/* Show 2FA code once */}
          {show2FACode && generatedCode && (
            <Alert className="border-primary/30 bg-primary/5">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <AlertDescription className="space-y-3">
                <p className="text-sm font-semibold">{t(lang, 'your2faCode')}:</p>
                <div className="flex items-center gap-3">
                  <code className="text-2xl font-mono font-bold tracking-widest text-primary bg-primary/10 px-4 py-2 rounded-lg">
                    {generatedCode}
                  </code>
                </div>
                <p className="text-xs text-destructive flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {t(lang, 'codeShownOnce')}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShow2FACode(false)}
                >
                  {t(lang, 'close')}
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Language */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Languages className="w-4 h-4" />
            {t(lang, 'language')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANG_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-2">
            {t(lang, 'saveChanges')}
          </p>
        </CardContent>
      </Card>

      {/* Contact Developer */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MessageCircle className="w-4 h-4" />
            {t(lang, 'contactDev')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <a
            href="https://wa.me/6285717364406"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-secondary/50 transition-colors"
          >
            <MessageCircle className="w-5 h-5 text-green-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{t(lang, 'whatsapp')}</p>
              <p className="text-xs text-muted-foreground font-mono">6285717364406</p>
            </div>
          </a>
          <a
            href="https://t.me/SamuVloezz"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-secondary/50 transition-colors"
          >
            <Send className="w-5 h-5 text-blue-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{t(lang, 'telegram')}</p>
              <p className="text-xs text-muted-foreground font-mono">@SamuVloezz</p>
            </div>
          </a>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        <Button onClick={saveProfile} disabled={saving} className="flex-1">
          {saving ? t(lang, 'saving') : t(lang, 'saveChanges')}
        </Button>
        <Button
          variant="outline"
          onClick={() => setMainTab('channel')}
          className="flex items-center justify-center gap-2"
        >
          <Radio className="w-4 h-4" />
          {t(lang, 'createChannel')}
        </Button>
        <Button variant="destructive" onClick={logout} className="flex items-center justify-center gap-2">
          <LogOut className="w-4 h-4" />
          {t(lang, 'logout')}
        </Button>
      </div>
    </div>
  );
}
