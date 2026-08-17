'use client';

import { Wrench, Skull, Mail } from 'lucide-react';
import { SITE_NAME } from '@/lib/store';

export function MaintenanceScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background font-sans">
      <div className="text-center space-y-6">
        <div className="maintenance-icon inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-2">
          <Wrench className="w-10 h-10 text-primary" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-primary">Website Sedang Maintenance</h1>
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Mail className="w-4 h-4" />
            <span className="font-semibold">{SITE_NAME}</span>
          </div>
        </div>
        <p className="text-muted-foreground max-w-md mx-auto text-sm">
          Kami sedang melakukan pemeliharaan dan perbaikan pada sistem.
          Mohon tunggu beberapa saat, kami akan segera kembali.
        </p>
        <div className="flex items-center justify-center gap-2">
          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
}

export function DownScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background font-sans">
      <div className="text-center space-y-6">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-destructive/10 mb-2">
          <Skull className="w-10 h-10 text-destructive" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-destructive">Website Down</h1>
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Mail className="w-4 h-4" />
            <span className="font-semibold">{SITE_NAME}</span>
          </div>
        </div>
        <div className="bg-card border border-border rounded-xl p-6 max-w-sm mx-auto font-mono text-sm text-left space-y-1">
          <p className="text-green-500">$ termux</p>
          <p className="text-muted-foreground">Welcome to Termux!</p>
          <p className="text-green-500">$ chimorimail --status</p>
          <p className="text-destructive">Error: Server is currently offline</p>
          <p className="text-destructive">Status: DOWN</p>
          <p className="text-green-500">$ <span className="animate-pulse">_</span></p>
        </div>
        <p className="text-muted-foreground text-sm">
          Server sedang tidak aktif. Silakan hubungi admin @SamuVloezz
        </p>
      </div>
    </div>
  );
}
