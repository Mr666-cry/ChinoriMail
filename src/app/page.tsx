'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { usePathname } from 'next/navigation';
import { onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, type WebsiteMode, type MainTab, type AdminTab } from '@/lib/store';
import { Toaster } from 'sonner';
import { ThemeProvider } from 'next-themes';
import {
  Home, Mail, Server, User, LogOut, Shield, LayoutDashboard,
  Users, Globe, FileText, Settings, Menu, X, ChevronLeft
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

import LoginPage from '@/components/auth/login-page';
import DashboardPage from '@/components/dashboard/dashboard-page';
import EmailReportPage from '@/components/email/email-report-page';
import SenderManagementPage from '@/components/sender/sender-management-page';
import AccountPage from '@/components/account/account-page';
import AdminLogin from '@/components/admin/admin-login';
import AdminDashboard from '@/components/admin/admin-dashboard';
import AdminGlobalSenders from '@/components/admin/admin-global-senders';
import AdminUsers from '@/components/admin/admin-users';
import AdminEmails from '@/components/admin/admin-emails';
import AdminTemplates from '@/components/admin/admin-templates';
import AdminMode from '@/components/admin/admin-mode';
import { MaintenanceScreen, DownScreen } from '@/components/shared/special-screens';

function RoleBadge({ role }: { role: string }) {
  const config: Record<string, string> = {
    developer: 'developer-title text-[10px] px-1.5 py-0.5 rounded font-bold',
    high_management: 'bg-purple-600/20 text-purple-400 text-[10px] px-1.5 py-0.5 rounded font-semibold',
    admin: 'bg-yellow-500/20 text-yellow-400 text-[10px] px-1.5 py-0.5 rounded font-semibold',
    moderator: 'bg-emerald-800/30 text-emerald-500 text-[10px] px-1.5 py-0.5 rounded font-semibold',
  };
  const labels: Record<string, string> = {
    developer: 'DEVELOPER', high_management: 'HIGH MGMT', admin: 'ADMIN', moderator: 'MOD',
  };
  if (!config[role]) return null;
  return <span className={config[role]}>{labels[role]}</span>;
}

const mainTabs: { key: MainTab; label: string; icon: typeof Home }[] = [
  { key: 'beranda', label: 'Beranda', icon: Home },
  { key: 'email-report', label: 'Email Report', icon: Mail },
  { key: 'kelola-sender', label: 'Kelola Sender', icon: Server },
  { key: 'akun', label: 'Akun', icon: User },
];

const adminTabs: { key: AdminTab; label: string; icon: typeof Home }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'global-senders', label: 'Sender Global', icon: Server },
  { key: 'users', label: 'Pengguna', icon: Users },
  { key: 'emails', label: 'List Email', icon: Globe },
  { key: 'templates', label: 'Template', icon: FileText },
  { key: 'mode', label: 'Mode Website', icon: Settings },
];

function AppContent() {
  const pathname = usePathname();
  const {
    appView, user, isAdminLoggedIn, mainTab, adminTab,
    setMainTab, setAdminTab, logout, adminLogout, setAppView, setWebsiteMode
  } = useAppStore();
  const [websiteMode, setLocalWebsiteMode] = useState<WebsiteMode>('normal');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // Check if admin URL
  useEffect(() => {
    if (pathname === '/admin' && !isAdminLoggedIn) {
      setAppView('admin-login');
    }
  }, [pathname, isAdminLoggedIn, setAppView]);

  // Listen to website mode
  useEffect(() => {
    const unsub = onValue(ref(db, 'websiteStatus/mode'), (snap) => {
      const mode = (snap.val() as WebsiteMode) || 'normal';
      setLocalWebsiteMode(mode);
      setWebsiteMode(mode);
    });
    return () => unsub();
  }, [setWebsiteMode]);

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  // Website mode screens (only for non-admin views)
  if (appView !== 'admin-login' && appView !== 'admin' && websiteMode !== 'normal') {
    if (websiteMode === 'maintenance') return <MaintenanceScreen />;
    if (websiteMode === 'down') return <DownScreen />;
  }

  // Login page
  if (appView === 'login') return <LoginPage />;

  // Admin login
  if (appView === 'admin-login') return <AdminLogin />;

  // Admin panel
  if (appView === 'admin' && isAdminLoggedIn) {
    const renderAdminContent = () => {
      switch (adminTab) {
        case 'dashboard': return <AdminDashboard />;
        case 'global-senders': return <AdminGlobalSenders />;
        case 'users': return <AdminUsers />;
        case 'emails': return <AdminEmails />;
        case 'templates': return <AdminTemplates />;
        case 'mode': return <AdminMode />;
        default: return <AdminDashboard />;
      }
    };

    return (
      <div className="min-h-screen flex bg-background">
        {/* Sidebar overlay for mobile */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Admin Sidebar */}
        <aside className={cn(
          'fixed top-0 left-0 z-50 h-full w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300 md:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}>
          <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              <span className="font-bold text-sm">Admin Panel</span>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8 md:hidden" onClick={() => setSidebarOpen(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>
          <ScrollArea className="flex-1 py-2">
            <nav className="space-y-1 px-2">
              {adminTabs.map(tab => {
                const Icon = tab.icon;
                const isActive = adminTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => { setAdminTab(tab.key); setSidebarOpen(false); }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      isActive ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </ScrollArea>
          <div className="p-3 border-t border-sidebar-border space-y-2">
            <button
              onClick={() => { adminLogout(); setAppView('login'); }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
            >
              <LogOut className="w-4 h-4" /> Logout Admin
            </button>
            <button
              onClick={() => { adminLogout(); setAppView('login'); }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> Ke Login User
            </button>
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 md:ml-64 flex flex-col min-h-screen">
          <header className="sticky top-0 z-30 flex items-center gap-3 px-4 py-3 bg-background/80 backdrop-blur-sm border-b border-border">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
            <h1 className="font-semibold text-sm">{adminTabs.find(t => t.key === adminTab)?.label || 'Admin'}</h1>
          </header>
          <main className="flex-1 p-4 md:p-6">
            {renderAdminContent()}
          </main>
          <footer className="mt-auto border-t border-border p-4 text-center text-xs text-muted-foreground">
            Mail Reporter Admin Panel &copy; {new Date().getFullYear()} · Developed by @SamuVloezz
          </footer>
        </div>
      </div>
    );
  }

  // Main user app
  if (appView === 'main' && user) {
    const renderContent = () => {
      switch (mainTab) {
        case 'beranda': return <DashboardPage />;
        case 'email-report': return <EmailReportPage />;
        case 'kelola-sender': return <SenderManagementPage />;
        case 'akun': return <AccountPage />;
        default: return <DashboardPage />;
      }
    };

    return (
      <div className="min-h-screen flex bg-background">
        {/* Mobile overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* User Sidebar */}
        <aside className={cn(
          'fixed top-0 left-0 z-50 h-full w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300 md:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}>
          <div className="flex items-center gap-3 p-4 border-b border-sidebar-border">
            <Avatar className="w-9 h-9">
              {user.profilePic ? <AvatarImage src={user.profilePic} /> : null}
              <AvatarFallback className="text-xs font-bold bg-primary text-primary-foreground">
                {(user.displayName || user.username).substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold truncate">{user.displayName || user.username}</p>
                {user.role !== 'user' && <RoleBadge role={user.role} />}
              </div>
              <p className="text-[10px] text-muted-foreground">@{user.username}</p>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8 md:hidden" onClick={() => setSidebarOpen(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <ScrollArea className="flex-1 py-2">
            <nav className="space-y-1 px-2">
              {mainTabs.map(tab => {
                const Icon = tab.icon;
                const isActive = mainTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => { setMainTab(tab.key); setSidebarOpen(false); }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      isActive ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </ScrollArea>

          <div className="p-3 border-t border-sidebar-border">
            <button
              onClick={logout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 md:ml-64 flex flex-col min-h-screen">
          <header className="sticky top-0 z-30 flex items-center gap-3 px-4 py-3 bg-background/80 backdrop-blur-sm border-b border-border">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
            <h1 className="font-semibold text-sm">{mainTabs.find(t => t.key === mainTab)?.label || 'Mail Reporter'}</h1>
          </header>
          <main className="flex-1 p-4 md:p-6 max-w-4xl">
            {renderContent()}
          </main>
          <footer className="mt-auto border-t border-border p-4 text-center text-xs text-muted-foreground">
            Mail Reporter &copy; {new Date().getFullYear()} · Developed by <a href="https://t.me/SamuVloezz" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">@SamuVloezz</a>
          </footer>
        </div>
      </div>
    );
  }

  return <LoginPage />;
}

export default function Page() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <AppContent />
      <Toaster richColors position="top-right" />
    </ThemeProvider>
  );
}
