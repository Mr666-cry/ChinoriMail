'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User, Moon, Sun, Shield, LogOut, Camera, Key, Languages } from 'lucide-react';
import { ref, update, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, type Language } from '@/lib/store';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';

export default function AccountPage() {
  const { user, setUser, logout } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [language, setLanguage] = useState<Language>(() => user?.language || 'id');
  const [twoFactor, setTwoFactor] = useState(() => user?.twoFactorEnabled || false);
  const [profilePic, setProfilePic] = useState(() => user?.profilePic || '');
  const [displayName, setDisplayName] = useState(() => user?.displayName || '');
  const [saving, setSaving] = useState(false);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    const updates: Record<string, unknown> = {
      displayName: displayName.trim() || user.username,
      language,
      twoFactorEnabled: twoFactor,
      profilePic,
    };
    if (newPassword.trim()) {
      if (newPassword !== confirmPassword) {
        toast.error('Password tidak cocok!');
        setSaving(false);
        return;
      }
      if (newPassword.length < 4) {
        toast.error('Password minimal 4 karakter');
        setSaving(false);
        return;
      }
      updates.password = newPassword;
      setNewPassword('');
      setConfirmPassword('');
    }
    await update(ref(db, `users/${user.username}`), updates);
    // Refresh user data
    const snap = await get(ref(db, `users/${user.username}`));
    if (snap.exists()) {
      setUser(snap.val());
    }
    setSaving(false);
    toast.success('Profil diperbarui');
  };

  const langLabels: Record<string, string> = { id: 'Indonesia', en: 'English', zh: '中文' };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><User className="w-6 h-6 text-primary" /> Akun</h1>
        <p className="text-muted-foreground text-sm mt-1">Pengaturan akun Anda</p>
      </div>

      {/* Profile Picture */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Camera className="w-4 h-4" /> Foto Profil</CardTitle></CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="w-16 h-16">
            {profilePic ? <AvatarImage src={profilePic} /> : null}
            <AvatarFallback className="text-xl font-bold bg-primary text-primary-foreground">
              {(displayName || user?.username || 'U').substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-2">
            <Input
              value={profilePic} onChange={e => setProfilePic(e.target.value)}
              placeholder="URL gambar profil"
            />
            <p className="text-xs text-muted-foreground">Masukkan URL gambar untuk foto profil</p>
          </div>
        </CardContent>
      </Card>

      {/* Display Name */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><User className="w-4 h-4" /> Username Tampilan</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>Username (tidak bisa diubah)</Label>
            <Input value={user?.username || ''} disabled className="bg-muted" />
          </div>
          <div className="space-y-1">
            <Label>Nama Tampilan</Label>
            <Input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Nama tampilan di chat" />
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Key className="w-4 h-4" /> Ubah Password</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>Password Baru</Label>
            <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Password baru" />
          </div>
          <div className="space-y-1">
            <Label>Konfirmasi Password</Label>
            <Input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Konfirmasi password" />
          </div>
          <p className="text-xs text-muted-foreground">⚠️ Reset password langsung hanya bisa dari admin @SamuVloezz</p>
        </CardContent>
      </Card>

      {/* Theme */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2">{theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />} Tampilan</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Mode Gelap</p>
              <p className="text-xs text-muted-foreground">Ganti antara mode gelap dan terang</p>
            </div>
            <Switch checked={theme === 'dark'} onCheckedChange={(c) => setTheme(c ? 'dark' : 'light')} />
          </div>
        </CardContent>
      </Card>

      {/* 2FA */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Shield className="w-4 h-4" /> Verifikasi 2 Langkah</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Verifikasi Dua Langkah</p>
              <p className="text-xs text-muted-foreground">Tambahkan keamanan ekstra pada akun Anda</p>
            </div>
            <Switch checked={twoFactor} onCheckedChange={setTwoFactor} />
          </div>
        </CardContent>
      </Card>

      {/* Language */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Languages className="w-4 h-4" /> Bahasa</CardTitle></CardHeader>
        <CardContent>
          <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="id">🇮🇩 Indonesia</SelectItem>
              <SelectItem value="en">🇺🇸 English</SelectItem>
              <SelectItem value="zh">🇨🇳 中文</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-3">
        <Button onClick={saveProfile} disabled={saving} className="flex-1">
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </Button>
        <Button variant="destructive" onClick={logout} className="flex items-center gap-2">
          <LogOut className="w-4 h-4" /> Logout
        </Button>
      </div>
    </div>
  );
}
