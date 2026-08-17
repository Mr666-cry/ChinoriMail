'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Store, ShoppingCart, Loader2, Crown, Globe, Package } from 'lucide-react';
import { ref, onValue, push, get, update } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, type StoreProduct } from '@/lib/store';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

function formatRp(n: number): string {
  return 'Rp.' + n.toLocaleString('id-ID');
}

export default function StorePage() {
  const { user, setUser, showFloating } = useAppStore();
  const lang = user?.language || 'id';
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const fetchProducts = useCallback(() => {
    const unsub = onValue(ref(db, 'storeProducts'), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: StoreProduct[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          if (v.active !== false) {
            list.push({
              id,
              name: v.name as string,
              description: (v.description as string) || '',
              price: (v.price as number) || 0,
              type: (v.type as StoreProduct['type']) || 'other',
              roleGranted: v.roleGranted as StoreProduct['roleGranted'],
              active: (v.active as boolean) ?? true,
            });
          }
        });
        setProducts(list);
      } else {
        setProducts([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => { return fetchProducts(); }, [fetchProducts]);

  const handleBuy = useCallback(async (product: StoreProduct) => {
    if (!user || buyingId) return;

    if (user.balance < product.price) {
      showFloating(t(lang, 'insufficientBalance'), 'error');
      return;
    }

    setBuyingId(product.id);
    try {
      const newBalance = user.balance - product.price;
      const updates: Record<string, unknown> = { balance: newBalance };

      if (product.type === 'role' && product.roleGranted) {
        updates.role = product.roleGranted;
      }

      if (product.type === 'global_sender_access') {
        updates.globalSenderAccess = true;
      }

      await update(ref(db, `users/${user.username}`), updates);

      const purchaseRef = push(ref(db, 'purchases'));
      await set(purchaseRef, {
        username: user.username,
        productName: product.name,
        productType: product.type,
        price: product.price,
        details: {
          roleGranted: product.roleGranted || null,
        },
        createdAt: Date.now(),
      });

      const snap = await get(ref(db, `users/${user.username}`));
      if (snap.exists()) {
        setUser(snap.val());
      }

      toast.success(t(lang, 'purchaseSuccess'));
    } catch {
      toast.error(t(lang, 'purchaseFail'));
    } finally {
      setBuyingId(null);
    }
  }, [user, buyingId, lang, showFloating, setUser]);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'role': return <Crown className="w-4 h-4 text-yellow-500" />;
      case 'global_sender_access': return <Globe className="w-4 h-4 text-green-500" />;
      default: return <Package className="w-4 h-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Store className="w-6 h-6 text-primary" />
          {t(lang, 'storePage')}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'storeDesc')}</p>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t(lang, 'balance')}:</span>
        <span className="font-bold text-primary">{formatRp(user?.balance || 0)}</span>
      </div>

      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3 text-muted-foreground">
          <Store className="w-12 h-12 opacity-40" />
          <p className="text-sm">{t(lang, 'noProducts')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => (
            <Card key={product.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {getTypeIcon(product.type)}
                    <CardTitle className="text-base">{product.name}</CardTitle>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {product.type === 'role' ? 'Role' : product.type === 'global_sender_access' ? t(lang, 'senderAccess') : 'Other'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col gap-4">
                <p className="text-sm text-muted-foreground flex-1">{product.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-primary">{formatRp(product.price)}</span>
                  <Button
                    size="sm"
                    disabled={buyingId === product.id}
                    onClick={() => handleBuy(product)}
                    className={cn(
                      'gap-2',
                      buyingId === product.id && 'opacity-70'
                    )}
                  >
                    {buyingId === product.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShoppingCart className="w-4 h-4" />
                    )}
                    {buyingId === product.id ? t(lang, 'buying') : t(lang, 'buy')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}