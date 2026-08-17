'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Package, ChevronDown, ChevronUp, Calendar, FileText, Image as ImageIcon, Link } from 'lucide-react';
import { ref, onValue } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t } from '@/lib/store';
import { cn } from '@/lib/utils';

interface MyProduct {
  id: string;
  name: string;
  type: string;
  channelName?: string;
  channelId?: string;
  target?: string;
  subject?: string;
  body?: string;
  imageUrl?: string;
  fileUrl?: string;
  price: number;
  purchasedAt: number;
}

function formatRp(n: number): string {
  return 'Rp.' + n.toLocaleString('id-ID');
}

function formatDate(ts: number, lang: string): string {
  if (!ts) return '-';
  const d = new Date(ts);
  return d.toLocaleDateString(lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function MyProductsPage() {
  const user = useAppStore((s) => s.user);
  const lang = user?.language || 'id';
  const [products, setProducts] = useState<MyProduct[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchProducts = useCallback(() => {
    if (!user) return;
    const unsub = onValue(ref(db, `myProducts/${user.username}`), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const list: MyProduct[] = [];
        Object.entries(data).forEach(([id, val]: [string, unknown]) => {
          const v = val as Record<string, unknown>;
          list.push({
            id,
            name: (v.name as string) || '',
            type: (v.type as string) || 'other',
            channelName: (v.channelName as string) || '',
            channelId: (v.channelId as string) || '',
            target: (v.target as string) || '',
            subject: (v.subject as string) || '',
            body: (v.body as string) || '',
            imageUrl: (v.imageUrl as string) || '',
            fileUrl: (v.fileUrl as string) || '',
            price: (v.price as number) || 0,
            purchasedAt: (v.purchasedAt as number) || 0,
          });
        });
        list.sort((a, b) => b.purchasedAt - a.purchasedAt);
        setProducts(list);
      } else {
        setProducts([]);
      }
    });
    return () => unsub();
  }, [user]);

  useEffect(() => { return fetchProducts(); }, [fetchProducts]);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Package className="w-6 h-6 text-primary" />
          {t(lang, 'myProductsPage')}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">{t(lang, 'myProductsDesc')}</p>
      </div>

      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3 text-muted-foreground">
          <Package className="w-12 h-12 opacity-40" />
          <p className="text-sm">{t(lang, 'noPurchased')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((product) => {
            const isExpanded = expandedId === product.id;
            return (
              <Card key={product.id}>
                <CardHeader
                  className="pb-3 cursor-pointer select-none"
                  onClick={() => toggleExpand(product.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-base truncate">{product.name}</CardTitle>
                        <Badge variant="outline" className="shrink-0">{product.type === 'channel_method' ? t(lang, 'channelMethods') : product.type}</Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(product.purchasedAt, lang)}
                        </span>
                        {product.price > 0 && (
                          <span className="font-medium text-primary">{formatRp(product.price)}</span>
                        )}
                        {product.price === 0 && (
                          <span className="text-green-500 font-medium">{t(lang, 'free')}</span>
                        )}
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </Button>
                  </div>
                </CardHeader>
                {isExpanded && (
                  <CardContent className="pt-0 space-y-4">
                    {product.channelName && (
                      <div className="text-sm">
                        <span className="text-muted-foreground">{t(lang, 'channelPage')}: </span>
                        <span className="font-medium">{product.channelName}</span>
                      </div>
                    )}

                    {product.target && (
                      <div>
                        <p className="text-sm font-medium mb-1">{t(lang, 'target')}</p>
                        <p className="text-sm text-muted-foreground break-all">{product.target}</p>
                      </div>
                    )}

                    {product.subject && (
                      <div>
                        <p className="text-sm font-medium mb-1">{t(lang, 'subject')}</p>
                        <p className="text-sm text-muted-foreground">{product.subject}</p>
                      </div>
                    )}

                    {product.body && (
                      <div>
                        <p className="text-sm font-medium mb-1">{t(lang, 'methodContent')}</p>
                        <div className="rounded-lg bg-muted p-3 text-sm whitespace-pre-wrap break-all max-h-96 overflow-y-auto">
                          {product.body}
                        </div>
                      </div>
                    )}

                    {product.imageUrl && (
                      <div>
                        <p className="text-sm font-medium mb-1 flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5" />
                          {t(lang, 'photoUrl')}
                        </p>
                        <a
                          href={product.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline break-all"
                        >
                          {product.imageUrl}
                        </a>
                      </div>
                    )}

                    {product.fileUrl && (
                      <div>
                        <p className="text-sm font-medium mb-1 flex items-center gap-1">
                          <Link className="w-3.5 h-3.5" />
                          File URL
                        </p>
                        <a
                          href={product.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline break-all"
                        >
                          {product.fileUrl}
                        </a>
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
