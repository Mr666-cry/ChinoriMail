'use client';

export function MaintenanceScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="text-center space-y-6">
        <div className="maintenance-icon inline-block text-8xl">🔧</div>
        <h1 className="text-3xl font-bold text-primary">Website Sedang Maintenance</h1>
        <p className="text-muted-foreground max-w-md mx-auto">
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
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="text-center space-y-6">
        <div className="text-8xl">💀</div>
        <h1 className="text-3xl font-bold text-destructive">Website Down</h1>
        <div className="bg-card border border-border rounded-xl p-6 max-w-sm mx-auto font-mono text-sm text-left space-y-1">
          <p className="text-green-500">$ termux</p>
          <p className="text-muted-foreground">Welcome to Termux!</p>
          <p className="text-green-500">$ mail-reporter --status</p>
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
