'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Users, Plus, Trash2, UserCog, Loader2, Ban, ShieldCheck, Wallet } from 'lucide-react';
import { ref, onValue, push, set, remove, update, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type UserData, type UserRole, type Language } from '@/lib/store';
import { RoleBadge } from '@/components/shared/app-shell';
import { toast } from 'sonner';

const ALL_ROLES: UserRole[] = ['user', 'premium', 'staff', 'moderator', 'admin', 'high_management', 'developer'];

export default function AdminUsers() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [users, setUsers] = useState<UserData[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [showBan, setShowBan] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [newBalance, setNewBalance] = useState('0');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('user');
  const [editBalance, setEditBalance] = useState('');
  const [editProfilePic, setEditProfilePic] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banAdminName, setBanAdminName] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(() => {
    const unsub = onValue(ref(db, 'users'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: UserData[] = [];
        Object.entries(data).forEach(([, val]: [string, unknown]) => {
          list.push(val as UserData);
        });
        setUsers(list);
      } else {
        setUsers([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchUsers(); }, [fetchUsers]);

  const createUser = async () => {
    if (!newUsername.trim() || !newPassword.trim()) { toast.error(t(lang, 'usernamePasswordRequired')); return; }
    setSaving(true);
    const userRef = ref(db, `users/${newUsername.trim().toLowerCase()}`);
    const snap = await get(userRef);
    if (snap.exists()) { toast.error(t(lang, 'usernameExists')); setSaving(false); return; }
    await set(userRef, {
      username: newUsername.trim().toLowerCase(),
      password: newPassword,
      displayName: newUsername.trim(),
      balance: parseInt(newBalance) || 0,
      role: newRole,
      profilePic: '',
      language: 'id',
      twoFactorEnabled: false,
      twoFactorCode: '',
      createdAt: Date.now(),
      banned: false,
      banReason: '',
      bannedBy: '',
      lastSendTime: 0,
    });
    setNewUsername(''); setNewPassword(''); setNewRole('user'); setNewBalance('0');
    setShowCreate(false); setSaving(false);
    toast.success(t(lang, 'userCreated'));
  };

  const openManage = (u: UserData) => {
    setSelectedUser(u);
    setEditDisplayName(u.displayName || '');
    setEditPassword('');
    setEditRole(u.role);
    setEditBalance(String(u.balance || 0));
    setEditProfilePic(u.profilePic || '');
    setShowManage(true);
  };

  const saveManage = async () => {
    if (!selectedUser) return;
    setSaving(true);
    const updates: Record<string, unknown> = {
      displayName: editDisplayName.trim() || selectedUser.username,
      role: editRole,
      balance: parseInt(editBalance) || 0,
      profilePic: editProfilePic,
    };
    if (editPassword.trim()) updates.password = editPassword;
    await update(ref(db, `users/${selectedUser.username}`), updates);
    setShowManage(false); setSaving(false);
    toast.success(t(lang, 'accountUpdated'));
  };

  const openBan = (u: UserData) => {
    setSelectedUser(u);
    setBanReason('');
    setBanAdminName('');
    setShowBan(true);
  };

  const submitBan = async () => {
    if (!selectedUser) return;
    const adminName = banAdminName.trim() || t(lang, 'defaultAdminName');
    const updates: Record<string, unknown> = {
      banned: true,
      banReason: banReason.trim(),
      bannedBy: adminName,
    };
    await update(ref(db, `users/${selectedUser.username}`), updates);
    const notifRef = push(ref(db, `userNotifications/${selectedUser.username}`));
    await set(notifRef, {
      title: t(lang, 'banUser'),
      body: `${t(lang, 'banReason')}: ${banReason.trim()}`,
      from: adminName,
      type: 'ban' as const,
      createdAt: Date.now(),
      read: false,
    });
    setShowBan(false);
    toast.success(t(lang, 'banSuccess'));
  };

  const unbanUser = async (u: UserData) => {
    await update(ref(db, `users/${u.username}`), { banned: false, banReason: '', bannedBy: '' });
    toast.success(t(lang, 'unbanSuccess'));
  };

  const deleteUser = async (username: string) => {
    await remove(ref(db, `users/${username}`));
    await remove(ref(db, `senders/${username}`));
    toast.success(t(lang, 'accountDeleted'));
  };

  const deleteAllUsers = async () => {
    await remove(ref(db, 'users'));
    toast.success(t(lang, 'allUsersDeleted'));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Users className="w-6 h-6 text-primary" /> {t(lang, 'users')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{users.length} {t(lang, 'registeredUsers')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="destructive" size="sm" onClick={deleteAllUsers} disabled={!users.length}>
            <Trash2 className="w-4 h-4 mr-1" />{t(lang, 'deleteAll')}
          </Button>
          <Button size="sm" onClick={() => { setNewUsername(''); setNewPassword(''); setNewRole('user'); setNewBalance('0'); setShowCreate(true); }}>
            <Plus className="w-4 h-4 mr-1" />{t(lang, 'createNewAccount')}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          {users.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noResults')}</p>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {users.map((u) => (
                <div key={u.username} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 border border-border">
                  <Avatar className="w-9 h-9 shrink-0">
                    {u.profilePic ? <AvatarImage src={u.profilePic} alt={u.username} /> : null}
                    <AvatarFallback className="text-xs font-bold bg-primary/20 text-primary">{(u.displayName || u.username).substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium truncate">{u.displayName || u.username}</p>
                      <RoleBadge role={u.role} />
                      {u.banned && <span className="text-xs text-red-500 font-semibold flex items-center gap-1"><Ban className="w-3 h-3" />BANNED</span>}
                    </div>
                    <p className="text-xs text-muted-foreground">@{u.username} <Wallet className="w-3 h-3 inline mx-0.5" />Rp.{(u.balance || 0).toLocaleString('id-ID')}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {u.banned ? (
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => unbanUser(u)} title="Unban">
                        <ShieldCheck className="w-4 h-4 text-green-500" />
                      </Button>
                    ) : (
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openBan(u)} title={t(lang, 'banUser')}>
                        <Ban className="w-4 h-4 text-destructive" />
                      </Button>
                    )}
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
          <DialogHeader><DialogTitle>{t(lang, 'createNewAccount')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t(lang, 'username')}</Label><Input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder={t(lang, 'enterUsername')} /></div>
            <div className="space-y-1"><Label>{t(lang, 'password')}</Label><Input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder={t(lang, 'enterPassword')} /></div>
            <div className="space-y-1">
              <Label>{t(lang, 'role')}</Label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as UserRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>{t(lang, 'balance')} (Rp)</Label><Input type="number" value={newBalance} onChange={(e) => setNewBalance(e.target.value)} placeholder="0" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>{t(lang, 'cancel')}</Button>
            <Button onClick={createUser} disabled={saving}>{saving ? t(lang, 'saving') : t(lang, 'submit')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Dialog */}
      <Dialog open={showManage} onOpenChange={setShowManage}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t(lang, 'manageAccount')}: @{selectedUser?.username}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t(lang, 'username')}</Label><Input value={selectedUser?.username || ''} disabled className="bg-muted" /></div>
            <div className="space-y-1"><Label>{t(lang, 'nameDisplay')}</Label><Input value={editDisplayName} onChange={(e) => setEditDisplayName(e.target.value)} /></div>
            <div className="space-y-1"><Label>{t(lang, 'newPassOptional')}</Label><Input value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder={t(lang, 'enterPassword')} /></div>
            <div className="space-y-1">
              <Label>{t(lang, 'role')}</Label>
              <Select value={editRole} onValueChange={(v) => setEditRole(v as UserRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>{t(lang, 'balance')} (Rp)</Label><Input type="number" value={editBalance} onChange={(e) => setEditBalance(e.target.value)} /></div>
            <div className="space-y-1"><Label>{t(lang, 'profilePicUrl')}</Label><Input value={editProfilePic} onChange={(e) => setEditProfilePic(e.target.value)} placeholder="https://..." /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowManage(false)}>{t(lang, 'cancel')}</Button>
            <Button onClick={saveManage} disabled={saving}>{saving ? t(lang, 'saving') : t(lang, 'save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ban Dialog */}
      <Dialog open={showBan} onOpenChange={setShowBan}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t(lang, 'banUser')}: @{selectedUser?.username}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>{t(lang, 'reason')}</Label>
              <Textarea value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder={t(lang, 'reason')} rows={4} />
            </div>
            <div className="space-y-1">
              <Label>{t(lang, 'adminName')}</Label>
              <Input value={banAdminName} onChange={(e) => setBanAdminName(e.target.value)} placeholder={t(lang, 'defaultAdminName')} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBan(false)}>{t(lang, 'cancel')}</Button>
            <Button variant="destructive" onClick={submitBan}>{t(lang, 'submit')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}