'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Users, Plus, Trash2, Pencil, UserCog, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { ref, onValue, push, set, remove, update, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import type { UserData, UserRole } from '@/lib/store';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

function RoleBadge({ role }: { role: string }) {
  const config: Record<string, string> = {
    developer: 'developer-title text-xs px-2 py-0.5 rounded-md font-bold',
    high_management: 'bg-purple-600/20 text-purple-400 text-xs px-2 py-0.5 rounded-md font-semibold',
    admin: 'bg-yellow-500/20 text-yellow-400 text-xs px-2 py-0.5 rounded-md font-semibold',
    moderator: 'bg-emerald-800/30 text-emerald-500 text-xs px-2 py-0.5 rounded-md font-semibold',
  };
  const labels: Record<string, string> = { developer: 'DEVELOPER', high_management: 'HIGH MANAGEMENT', admin: 'ADMIN', moderator: 'MODERATOR' };
  if (!config[role]) return null;
  return <span className={config[role]}>{labels[role]}</span>;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [newBalance, setNewBalance] = useState('0');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('user');
  const [editBalance, setEditBalance] = useState('');
  const [editProfilePic, setEditProfilePic] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = onValue(ref(db, 'users'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: UserData[] = [];
        Object.entries(data).forEach(([, val]: [string, unknown]) => {
          list.push(val as UserData);
        });
        setUsers(list);
      }
    });
    return () => unsub();
  }, []);

  const createUser = async () => {
    if (!newUsername.trim() || !newPassword.trim()) { toast.error('Username dan password harus diisi'); return; }
    setSaving(true);
    const userRef = ref(db, `users/${newUsername.trim().toLowerCase()}`);
    const snap = await get(userRef);
    if (snap.exists()) { toast.error('Username sudah ada'); setSaving(false); return; }
    await set(userRef, {
      username: newUsername.trim().toLowerCase(),
      password: newPassword,
      displayName: newUsername.trim(),
      balance: parseInt(newBalance) || 0,
      role: newRole,
      profilePic: '',
      language: 'id',
      twoFactorEnabled: false,
      createdAt: Date.now(),
    });
    setNewUsername(''); setNewPassword(''); setNewRole('user'); setNewBalance('0');
    setShowCreate(false); setSaving(false);
    toast.success('Akun berhasil dibuat');
  };

  const openManage = (u: UserData) => {
    setSelectedUser(u);
    setEditUsername(u.username);
    setEditPassword('');
    setEditRole(u.role);
    setEditBalance(String(u.balance));
    setEditProfilePic(u.profilePic || '');
    setEditDisplayName(u.displayName || '');
    setShowManage(true);
  };

  const saveManage = async () => {
    if (!selectedUser) return;
    setSaving(true);
    const updates: Record<string, unknown> = {
      displayName: editDisplayName.trim() || editUsername,
      role: editRole,
      balance: parseInt(editBalance) || 0,
      profilePic: editProfilePic,
    };
    if (editPassword.trim()) updates.password = editPassword;
    await update(ref(db, `users/${selectedUser.username}`), updates);
    setShowManage(false); setSaving(false);
    toast.success('Akun diperbarui');
  };

  const deleteUser = async (username: string) => {
    await remove(ref(db, `users/${username}`));
    await remove(ref(db, `senders/${username}`));
    toast.success('Akun dihapus');
  };

  const deleteAllUsers = async () => {
    await remove(ref(db, 'users'));
    toast.success('Semua akun dihapus');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Users className="w-6 h-6 text-primary" /> Kelola Pengguna</h1>
          <p className="text-muted-foreground text-sm mt-1">{users.length} pengguna terdaftar</p>
        </div>
        <div className="flex gap-2">
          <Button variant="destructive" size="sm" onClick={deleteAllUsers} disabled={!users.length}><Trash2 className="w-4 h-4 mr-1" />Hapus Semua</Button>
          <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="w-4 h-4 mr-1" />Buat Akun</Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          {users.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">Belum ada pengguna</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto custom-scrollbar">
              {users.map((u) => (
                <div key={u.username} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 border border-border">
                  <Avatar className="w-9 h-9 shrink-0">
                    {u.profilePic ? <AvatarImage src={u.profilePic} /> : null}
                    <AvatarFallback className="text-xs font-bold bg-primary/20 text-primary">{(u.displayName || u.username).substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium truncate">{u.displayName || u.username}</p>
                      {u.role !== 'user' && <RoleBadge role={u.role} />}
                    </div>
                    <p className="text-xs text-muted-foreground">@{u.username} · Rp.{u.balance?.toLocaleString('id-ID')}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openManage(u)}><UserCog className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteUser(u.username)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Buat Akun Baru</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Username</Label><Input value={newUsername} onChange={e => setNewUsername(e.target.value)} placeholder="username" /></div>
            <div className="space-y-1"><Label>Password</Label><Input value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="password" /></div>
            <div className="space-y-1">
              <Label>Role</Label>
              <Select value={newRole} onValueChange={v => setNewRole(v as UserRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="moderator">Moderator</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="high_management">High Management</SelectItem>
                  <SelectItem value="developer">Developer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Saldo (Rp)</Label><Input type="number" value={newBalance} onChange={e => setNewBalance(e.target.value)} placeholder="0" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Batal</Button>
            <Button onClick={createUser} disabled={saving}>{saving ? 'Menyimpan...' : 'Buat Akun'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Dialog */}
      <Dialog open={showManage} onOpenChange={setShowManage}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Kelola Akun: @{selectedUser?.username}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Username</Label><Input value={editUsername} disabled className="bg-muted" /></div>
            <div className="space-y-1"><Label>Nama Tampilan</Label><Input value={editDisplayName} onChange={e => setEditDisplayName(e.target.value)} /></div>
            <div className="space-y-1"><Label>Password Baru (kosongkan jika tidak diubah)</Label><Input value={editPassword} onChange={e => setEditPassword(e.target.value)} placeholder="password baru" /></div>
            <div className="space-y-1">
              <Label>Title/Role</Label>
              <Select value={editRole} onValueChange={v => setEditRole(v as UserRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="moderator">Moderator <span className="text-emerald-500">(hijau tua)</span></SelectItem>
                  <SelectItem value="admin">Admin <span className="text-yellow-400">(kuning)</span></SelectItem>
                  <SelectItem value="high_management">High Management <span className="text-purple-400">(ungu)</span></SelectItem>
                  <SelectItem value="developer">Developer <span className="text-red-400">(ungu-merah menyala)</span></SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Saldo (Rp)</Label><Input type="number" value={editBalance} onChange={e => setEditBalance(e.target.value)} /></div>
            <div className="space-y-1"><Label>URL Foto Profil</Label><Input value={editProfilePic} onChange={e => setEditProfilePic(e.target.value)} placeholder="https://..." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowManage(false)}>Batal</Button>
            <Button onClick={saveManage} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}