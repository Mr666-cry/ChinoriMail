'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Store, Plus, Trash2, Pencil, Package } from 'lucide-react';
import { ref, onValue, push, set, remove, get } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type StoreProduct, type UserRole, type Language } from '@/lib/store';
import { toast } from 'sonner';

const DEFAULT_PRODUCTS = [
  { name: 'Global Sender Access (5 sender)', description: 'Akses 5 global sender', price: 3000, type: 'global_sender_access' as const, roleGranted: undefined },
  { name: 'Premium Role', description: 'Dapatkan role Premium', price: 2000, type: 'role' as const, roleGranted: 'premium' as UserRole },
  { name: 'Staff Role', description: 'Dapatkan role Staff', price: 5000, type: 'role' as const, roleGranted: 'staff' as UserRole },
  { name: 'Admin Role', description: 'Dapatkan role Admin', price: 6000, type: 'role' as const, roleGranted: 'admin' as UserRole },
  { name: 'Moderator Role', description: 'Dapatkan role Moderator', price: 8000, type: 'role' as const, roleGranted: 'moderator' as UserRole },
  { name: 'High Management Role', description: 'Dapatkan role High Management', price: 15000, type: 'role' as const, roleGranted: 'high_management' as UserRole },
];

export default function AdminStore() {
  const lang = useAppStore((s) => s.user?.language || 'id');
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [productType, setProductType] = useState<'role' | 'global_sender_access' | 'other'>('role');
  const [roleGranted, setRoleGranted] = useState<UserRole>('premium');
  const [saving, setSaving] = useState(false);

  const fetchProducts = useCallback(() => {
    const unsub = onValue(ref(db, 'storeProducts'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: StoreProduct[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          list.push({ ...(val as StoreProduct), id });
        });
        setProducts(list);
      } else {
        setProducts([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchProducts(); }, [fetchProducts]);

  const seedDefaults = async () => {
    for (const p of DEFAULT_PRODUCTS) {
      const newRef = push(ref(db, 'storeProducts'));
      await set(newRef, {
        name: p.name,
        description: p.description,
        price: p.price,
        type: p.type,
        roleGranted: p.roleGranted || null,
        active: true,
      });
    }
    toast.success(t(lang, 'seedComplete'));
  };

  const saveProduct = async () => {
    if (!name.trim()) { toast.error(t(lang, 'nameRequired')); return; }
    if (!price.trim()) { toast.error(t(lang, 'priceRequired')); return; }
    setSaving(true);
    const data = {
      name: name.trim(),
      description: description.trim(),
      price: parseInt(price) || 0,
      type: productType,
      roleGranted: productType === 'role' ? roleGranted : null,
      active: true,
    };
    if (editId) {
      await set(ref(db, `storeProducts/${editId}`), data);
      toast.success(t(lang, 'productUpdated'));
    } else {
      const newRef = push(ref(db, 'storeProducts'));
      await set(newRef, data);
      toast.success(t(lang, 'productAdded'));
    }
    resetForm(); setShowForm(false); setSaving(false);
  };

  const deleteProduct = async (id: string) => {
    await remove(ref(db, `storeProducts/${id}`));
    toast.success(t(lang, 'productDeleted'));
  };

  const startEdit = (p: StoreProduct) => {
    setEditId(p.id); setName(p.name); setDescription(p.description || ''); setPrice(String(p.price));
    setProductType(p.type as 'role' | 'global_sender_access' | 'other');
    setRoleGranted(p.roleGranted || 'premium');
    setShowForm(true);
  };

  const resetForm = () => { setEditId(null); setName(''); setDescription(''); setPrice(''); setProductType('role'); setRoleGranted('premium'); };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Store className="w-6 h-6 text-primary" /> {t(lang, 'store')}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t(lang, 'storeMgmtDesc')}</p>
        </div>
        <div className="flex gap-2">
          {products.length === 0 && (
            <Button variant="outline" size="sm" onClick={seedDefaults}><Package className="w-4 h-4 mr-1" />{t(lang, 'seedDefaults')}</Button>
          )}
          <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }}><Plus className="w-4 h-4 mr-1" />{t(lang, 'addTemplate')}</Button>
        </div>
      </div>

      {products.length > 0 ? (
        <div className="space-y-2">
          {products.map((p) => (
            <Card key={p.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium">{p.name}</p>
                      <span className="text-xs text-muted-foreground">{p.type === 'role' ? p.roleGranted : t(lang, 'senderAccess')}</span>
                    </div>
                    {p.description && <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>}
                    <p className="text-xs text-primary mt-1 font-semibold">Rp.{(p.price || 0).toLocaleString('id-ID')}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(p)}><Pencil className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteProduct(p.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-4">
            <p className="text-center text-sm text-muted-foreground py-8">{t(lang, 'noProducts')}</p>
          </CardContent>
        </Card>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editId ? t(lang, 'edit') : t(lang, 'addTemplate')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t(lang, 'productName')}</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1"><Label>{t(lang, 'productDescription')}</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></div>
            <div className="space-y-1"><Label>{t(lang, 'productPrice')}</Label><Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>{t(lang, 'productType')}</Label>
              <Select value={productType} onValueChange={(v) => setProductType(v as 'role' | 'global_sender_access' | 'other')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="role">{t(lang, 'role')}</SelectItem>
                  <SelectItem value="global_sender_access">{t(lang, 'globalSenderAccessType')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {productType === 'role' && (
              <div className="space-y-1">
                <Label>{t(lang, 'grantedRole')}</Label>
                <Select value={roleGranted} onValueChange={(v) => setRoleGranted(v as UserRole)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="premium">premium</SelectItem>
                    <SelectItem value="staff">staff</SelectItem>
                    <SelectItem value="moderator">moderator</SelectItem>
                    <SelectItem value="admin">admin</SelectItem>
                    <SelectItem value="high_management">high_management</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>{t(lang, 'cancel')}</Button>
            <Button onClick={saveProduct} disabled={saving}>{saving ? t(lang, 'saving') : t(lang, 'save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}