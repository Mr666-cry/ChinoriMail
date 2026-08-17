'use client';

import { useEffect, useState, useSyncExternalStore, lazy, Suspense, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { onValue, ref } from 'firebase/database';
import { db } from '@/lib/firebase';
import { useAppStore, t, SITE_NAME, type WebsiteMode, type MainTab, type AdminTab, type UserRole, type Language } from '@/lib/store';
import {
  Home, Mail, Server, User, LogOut, Shield, LayoutDashboard,
  Users, Globe, FileText, Settings, Menu, X, ChevronLeft,
  Store, Radio, Package, Bell, Headphones,
  Ban, ShieldCheck, Loader2, Send, Phone as PhoneIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Toaster } from 'sonner';
import { cn } from '@/lib/utils';

// Lazy load page components for performance
const LoginPage = lazy(() => import('@/components/auth/login-page'));
const DashboardPage = lazy(() => import('@/components/dashboard/dashboard-page'));
const EmailReportPage = lazy(() => import('@/components/email/email-report-page'));
const SenderManagementPage = lazy(() => import('@/components/sender/sender-management-page'));
const AccountPage = lazy(() => import('@/components/account/account-page'));
const StorePage = lazy(() => import('@/components/store/store-page'));
const ChannelPage = lazy(() => import('@/components/channel/channel-page'));
const MyProductsPage = lazy(() => import('@/components/my-products/my-products-page'));
const NotificationPage = lazy(() => import('@/components/notification/notification-page'));
const SupportPage = lazy(() => import('@/components/support/support-page'));

const AdminLogin = lazy(() => import('@/components/admin/admin-login'));
const AdminDashboard = lazy(() => import('@/components/admin/admin-dashboard'));
const AdminGlobalSenders = lazy(() => import('@/components/admin/admin-global-senders'));
const AdminUsers = lazy(() => import('@/components/admin/admin-users'));
const AdminEmails = lazy(() => import('@/components/admin/admin-emails'));
const AdminTemplates = lazy(() => import('@/components/admin/admin-templates'));
const AdminMode = lazy(() => import('@/components/admin/admin-mode'));
const AdminNotifications = lazy(() => import('@/components/admin/admin-notifications'));
const AdminStore = lazy(() => import('@/components/admin/admin-store'));
const AdminChannels = lazy(() => import('@/components/admin/admin-channels'));
const AdminSupport = lazy(() => import('@/components/admin/admin-support'));

import { MaintenanceScreen, DownScreen } from '@/components/shared/special-screens';

// ---------- RoleBadge ----------
export function RoleBadge({ role }: { role: UserRole }) {
  const config: Record<string, string> = {
    premium: 'role-badge role-premium',
    staff: 'role-badge role-staff',
    moderator: 'role-badge role-moderator',
    admin: 'role-badge role-admin',
    high_management: 'role-badge role-high_management',
    developer: 'role-badge role-developer',
  };
  const labels: Record<string, string> = {
    premium: 'PREMIUM',
    staff: 'STAFF',
    moderator: 'MODERATOR',
    admin: 'ADMIN',
    high_management: 'HIGH MGMT',
    developer: 'DEVELOPER',
  };
  const cls = config[role];
  if (!cls) return null;
  return <span className={cls}>{labels[role]}</span>;
}

// ---------- Tab definitions ----------
export const mainTabs: { key: MainTab; labelKey: string; icon: typeof Home }[] = [
  { key: 'beranda', labelKey: 'dashboard', icon: Home },
  { key: 'email-report', labelKey: 'emailReport', icon: Mail },
  { key: 'kelola-sender', labelKey: 'senderManagement', icon: Server },
  { key: 'toko', labelKey: 'store', icon: Store },
  { key: 'channel', labelKey: 'channel', icon: Radio },
  { key: 'akun', labelKey: 'account', icon: User },
];

export const adminTabs: { key: AdminTab; labelKey: string; icon: typeof Home }[] = [
  { key: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
  { key: 'global-senders', labelKey: 'senderGlobal', icon: Server },
  { key: 'users', labelKey: 'users', icon: Users },
  { key: 'emails', labelKey: 'emails', icon: Globe },
  { key: 'templates', labelKey: 'templates', icon: FileText },
  { key: 'mode', labelKey: 'websiteMode', icon: Settings },
  { key: 'notifications', labelKey: 'notifications', icon: Bell },
  { key: 'store', labelKey: 'store', icon: Store },
  { key: 'channels', labelKey: 'channel', icon: Radio },
  { key: 'support', labelKey: 'supportCs', icon: Headphones },
];

// Bottom nav tabs (mobile only) - 5 items
const bottomNavItems: { key: MainTab; labelKey: string; icon: typeof Home }[] = [
  { key: 'beranda', labelKey: 'dashboard', icon: Home },
  { key: 'email-report', labelKey: 'emailReport', icon: Mail },
  { key: 'toko', labelKey: 'store', icon: Store },
  { key: 'channel', labelKey: 'channel', icon: Radio },
  { key: 'akun', labelKey: 'account', icon: User },
];

// ---------- Spinner ----------
function Spinner() {
  return (
    <div className="flex items-center justify-center min-h-[40vh]">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
    </div>
  );
}

// ---------- App Shell ----------
export default function AppShell() {
  const pathname = usePathname();
  const {
    appView, user, isAdminLoggedIn, mainTab, adminTab,
    setMainTab, setAdminTab, logout, adminLogout, setAppView, setWebsiteMode,
    pendingUser, setPendingUser, setUser,
    showFloatingNotif, floatingNotifMsg, floatingNotifType, floatingNotifAction, floatingNotifActionLabel,
    hideFloating,
  } = useAppStore();
  const [websiteMode, setLocalWebsiteMode] = useState<WebsiteMode>('normal');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorError, setTwoFactorError] = useState('');
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const lang: Language = user?.language || 'id';

  // Check if admin URL -> force admin-login view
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

  // Listen to notification count
  useEffect(() => {
    if (!user || appView !== 'main') return;
    const unsub = onValue(ref(db, `notifications`), (snap) => {
      const data = snap.val();
      if (!data) { setNotifCount(0); return; }
      let count = 0;
      for (const key of Object.keys(data)) {
        const n = data[key];
        if (!n.read && (n.targetUsers === 'all' || (Array.isArray(n.targetUsers) && n.targetUsers.includes(user.username)))) {
          count++;
        }
      }
      setNotifCount(count);
    });
    return () => unsub();
  }, [user, appView]);

  // Reset 2FA state when entering 2FA view (handled inline in handlers)

  const handleTwoFactorVerify = useCallback(() => {
    if (!pendingUser) return;
    if (twoFactorCode.length !== 6) {
      setTwoFactorError('Kode harus 6 digit');
      return;
    }
    setTwoFactorLoading(true);
    if (twoFactorCode === pendingUser.twoFactorCode) {
      setUser(pendingUser);
      setPendingUser(null);
      setTwoFactorLoading(false);
    } else {
      setTwoFactorError('Kode verifikasi salah!');
      setTwoFactorLoading(false);
    }
  }, [pendingUser, twoFactorCode, setUser, setPendingUser]);

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background font-sans">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  // Website mode screens (only for non-admin views)
  if (appView !== 'admin-login' && appView !== 'admin' && websiteMode !== 'normal') {
    if (websiteMode === 'maintenance') return <MaintenanceScreen />;
    if (websiteMode === 'down') return <DownScreen />;
  }

  // Login page
  if (appView === 'login') {
    return (
      <>
        <Suspense fallback={<Spinner />}><LoginPage /></Suspense>
        <Toaster richColors position="top-right" />
      </>
    );
  }

  // Admin login
  if (appView === 'admin-login') {
    return (
      <>
        <Suspense fallback={<Spinner />}><AdminLogin /></Suspense>
        <Toaster richColors position="top-right" />
      </>
    );
  }

  // Banned view
  if (appView === 'banned' && user) {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center p-4 bg-background font-sans">
          <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-md w-full text-center space-y-6 relative z-10">
            <div className="mx-auto w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center">
              <Ban className="w-10 h-10 text-destructive" />
            </div>
            <h1 className="text-2xl font-bold text-destructive">{t(lang, 'youAreBanned')}</h1>
            <div className="bg-card border border-border rounded-xl p-4 space-y-2 text-left">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground font-medium">{t(lang, 'banReason')}:</span>
                <span className="text-destructive font-semibold">{user.banReason || '-'}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground font-medium">{t(lang, 'bannedBy')}:</span>
                <span className="font-semibold">{user.bannedBy || '-'}</span>
              </div>
            </div>
            <Button variant="destructive" className="w-full" onClick={logout}>
              <LogOut className="w-4 h-4 mr-2" /> {t(lang, 'logout')}
            </Button>
          </div>
        </div>
        <Toaster richColors position="top-right" />
      </>
    );
  }

  // Two-factor verification
  if (appView === 'two-factor') {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center p-4 bg-background font-sans">
          <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-sm w-full relative z-10 space-y-6 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <ShieldCheck className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-xl font-bold">{t(lang, 'twoFactorTitle')}</h1>
            <p className="text-sm text-muted-foreground">{t(lang, 'twoFactorDesc')}</p>
            <Input
              maxLength={6}
              placeholder="000000"
              value={twoFactorCode}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                setTwoFactorCode(val);
                setTwoFactorError('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleTwoFactorVerify()}
              className="text-center text-2xl tracking-[0.5em] font-mono"
              autoFocus
            />
            {twoFactorError && (
              <p className="text-sm text-destructive bg-destructive/10 p-2 rounded-lg">{twoFactorError}</p>
            )}
            <Button className="w-full" onClick={handleTwoFactorVerify} disabled={twoFactorLoading || twoFactorCode.length !== 6}>
              {twoFactorLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4 mr-2" />
              )}
              {t(lang, 'verify')}
            </Button>
            <p className="text-[11px] text-muted-foreground">{t(lang, 'twoFactorWarning')}</p>
            <button
              onClick={() => { setPendingUser(null); setAppView('login'); }}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {t(lang, 'cancel')}
            </button>
          </div>
        </div>
        <Toaster richColors position="top-right" />
      </>
    );
  }

  // ---------- ADMIN PANEL ----------
  if (appView === 'admin' && isAdminLoggedIn) {
    const renderAdminContent = () => {
      switch (adminTab) {
        case 'dashboard': return <Suspense fallback={<Spinner />}><AdminDashboard /></Suspense>;
        case 'global-senders': return <Suspense fallback={<Spinner />}><AdminGlobalSenders /></Suspense>;
        case 'users': return <Suspense fallback={<Spinner />}><AdminUsers /></Suspense>;
        case 'emails': return <Suspense fallback={<Spinner />}><AdminEmails /></Suspense>;
        case 'templates': return <Suspense fallback={<Spinner />}><AdminTemplates /></Suspense>;
        case 'mode': return <Suspense fallback={<Spinner />}><AdminMode /></Suspense>;
        case 'notifications': return <Suspense fallback={<Spinner />}><AdminNotifications /></Suspense>;
        case 'store': return <Suspense fallback={<Spinner />}><AdminStore /></Suspense>;
        case 'channels': return <Suspense fallback={<Spinner />}><AdminChannels /></Suspense>;
        case 'support': return <Suspense fallback={<Spinner />}><AdminSupport /></Suspense>;
        default: return <Suspense fallback={<Spinner />}><AdminDashboard /></Suspense>;
      }
    };

    const activeTab = adminTabs.find((at) => at.key === adminTab);

    return (
      <>
        <div className="min-h-screen flex bg-background font-sans">
          {sidebarOpen && (
            <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />
          )}
          <aside className={cn(
            'fixed top-0 left-0 z-50 h-full w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300 md:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}>
            {/* Logo + Name */}
            <div className="flex items-center gap-2.5 p-4 border-b border-sidebar-border">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Shield className="w-4.5 h-4.5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{SITE_NAME}</p>
                <p className="text-[10px] text-muted-foreground">{t('id', 'admin')}</p>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 md:hidden" onClick={() => setSidebarOpen(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            <ScrollArea className="flex-1 py-2">
              <nav className="space-y-1 px-2">
                {adminTabs.map((tab) => {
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
                      {t('id', tab.labelKey)}
                    </button>
                  );
                })}
              </nav>
            </ScrollArea>
            <div className="p-3 border-t border-sidebar-border space-y-2">
              <button onClick={() => { adminLogout(); setAppView('login'); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors">
                <LogOut className="w-4 h-4" /> {t('id', 'logout')}
              </button>
              <button onClick={() => { adminLogout(); setAppView('login'); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors">
                <ChevronLeft className="w-4 h-4" /> Ke Login User
              </button>
            </div>
          </aside>
          <div className="flex-1 md:ml-64 flex flex-col min-h-screen">
            <header className="sticky top-0 z-30 flex items-center gap-3 px-4 py-3 bg-background/80 backdrop-blur-sm border-b border-border">
              <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(true)}>
                <Menu className="w-5 h-5" />
              </Button>
              <h1 className="font-semibold text-sm">{activeTab ? t('id', activeTab.labelKey) : t('id', 'admin')}</h1>
            </header>
            <main className="flex-1 p-4 md:p-6">{renderAdminContent()}</main>
            <footer className="mt-auto border-t border-border p-4 text-center text-xs text-muted-foreground">
              {SITE_NAME} {t('id', 'admin')} &copy; {new Date().getFullYear()} · Developed by <a href="https://t.me/SamuVloezz" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">@SamuVloezz</a>
            </footer>
          </div>
        </div>
        <Toaster richColors position="top-right" />
      </>
    );
  }

  // ---------- MAIN USER APP ----------
  if (appView === 'main' && user) {
    const renderContent = () => {
      switch (mainTab) {
        case 'beranda': return <Suspense fallback={<Spinner />}><DashboardPage /></Suspense>;
        case 'email-report': return <Suspense fallback={<Spinner />}><EmailReportPage /></Suspense>;
        case 'kelola-sender': return <Suspense fallback={<Spinner />}><SenderManagementPage /></Suspense>;
        case 'toko': return <Suspense fallback={<Spinner />}><StorePage /></Suspense>;
        case 'channel': return <Suspense fallback={<Spinner />}><ChannelPage /></Suspense>;
        case 'my-products': return <Suspense fallback={<Spinner />}><MyProductsPage /></Suspense>;
        case 'notifikasi': return <Suspense fallback={<Spinner />}><NotificationPage /></Suspense>;
        case 'support-cs': return <Suspense fallback={<Spinner />}><SupportPage /></Suspense>;
        case 'akun': return <Suspense fallback={<Spinner />}><AccountPage /></Suspense>;
        default: return <Suspense fallback={<Spinner />}><DashboardPage /></Suspense>;
      }
    };

    const activeMainTab = mainTabs.find((tb) => tb.key === mainTab);
    const headerTitle = activeMainTab ? t(lang, activeMainTab.labelKey) : SITE_NAME;

    return (
      <>
        <div className="min-h-screen flex bg-background font-sans">
          {/* Mobile overlay */}
          {sidebarOpen && (
            <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />
          )}

          {/* SIDEBAR (md+ only) */}
          <aside className={cn(
            'fixed top-0 left-0 z-50 h-full w-64 bg-sidebar border-r border-sidebar-border transition-transform duration-300 md:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}>
            {/* Logo + ChimoriMail name + User avatar */}
            <div className="flex items-center gap-2.5 p-4 border-b border-sidebar-border">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Mail className="w-4.5 h-4.5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{SITE_NAME}</p>
                <div className="flex items-center gap-1.5">
                  <p className="text-[10px] text-muted-foreground truncate">@{user.username}</p>
                  {user.role !== 'user' && <RoleBadge role={user.role} />}
                </div>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 md:hidden" onClick={() => setSidebarOpen(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <ScrollArea className="flex-1 py-2">
              {/* User info card */}
              <div className="px-3 pb-3 mb-1">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-sidebar-accent/50">
                  <Avatar className="w-10 h-10">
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
                </div>
              </div>

              {/* Nav links */}
              <nav className="space-y-1 px-2">
                {mainTabs.map((tab) => {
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
                      {t(lang, tab.labelKey)}
                    </button>
                  );
                })}

                {/* Extra nav items not in main tabs but accessible from sidebar */}
                <div className="pt-2 mt-2 border-t border-sidebar-border">
                  <button
                    onClick={() => { setMainTab('my-products'); setSidebarOpen(false); }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      mainTab === 'my-products' ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                    )}
                  >
                    <Package className="w-4 h-4" /> {t(lang, 'myProducts')}
                  </button>
                  <button
                    onClick={() => { setMainTab('notifikasi'); setSidebarOpen(false); }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      mainTab === 'notifikasi' ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                    )}
                  >
                    <Bell className="w-4 h-4" /> {t(lang, 'notifications')}
                    {notifCount > 0 && (
                      <span className="ml-auto text-[10px] bg-destructive text-destructive-foreground rounded-full px-1.5 py-0.5 font-bold">
                        {notifCount > 99 ? '99+' : notifCount}
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => { setMainTab('support-cs'); setSidebarOpen(false); }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      mainTab === 'support-cs' ? 'bg-primary text-primary-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                    )}
                  >
                    <Headphones className="w-4 h-4" /> {t(lang, 'supportCs')}
                  </button>
                </div>
              </nav>
            </ScrollArea>

            {/* Contact developer section */}
            <div className="p-3 border-t border-sidebar-border space-y-1">
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider px-2 mb-2">{t(lang, 'contactDev')}</p>
              <a
                href="https://wa.me/6285717364406"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
              >
                <PhoneIcon className="w-4 h-4 text-green-500" /> 6285717364406
              </a>
              <a
                href="https://t.me/SamuVloezz"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
              >
                <Send className="w-4 h-4 text-sky-500" /> @SamuVloezz
              </a>
              <button
                onClick={logout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-destructive hover:bg-sidebar-accent transition-colors mt-2"
              >
                <LogOut className="w-4 h-4" /> {t(lang, 'logout')}
              </button>
            </div>
          </aside>

          {/* Main content area */}
          <div className="flex-1 md:ml-64 flex flex-col min-h-screen">
            {/* Header with notification bell */}
            <header className="sticky top-0 z-30 flex items-center gap-3 px-4 py-3 bg-background/80 backdrop-blur-sm border-b border-border">
              <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSidebarOpen(true)}>
                <Menu className="w-5 h-5" />
              </Button>
              <div className="flex items-center gap-2 flex-1">
                <Mail className="w-4 h-4 text-primary md:hidden" />
                <h1 className="font-semibold text-sm truncate">{headerTitle}</h1>
              </div>
              {/* Notification bell */}
              <button
                onClick={() => setMainTab('notifikasi')}
                className="relative p-2 rounded-lg hover:bg-secondary transition-colors"
                aria-label={t(lang, 'notifications')}
              >
                <Bell className="w-5 h-5 text-muted-foreground" />
                {notifCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] bg-destructive text-destructive-foreground rounded-full font-bold px-1">
                    {notifCount > 99 ? '99+' : notifCount}
                  </span>
                )}
              </button>
            </header>

            {/* Floating notification */}
            {showFloatingNotif && (
              <div className={cn(
                'floating-notif-enter mx-4 mt-3 px-4 py-3 rounded-xl border flex items-center gap-3 z-20',
                floatingNotifType === 'error' ? 'bg-destructive/10 border-destructive/30 text-destructive' :
                floatingNotifType === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-400' :
                'bg-primary/10 border-primary/30 text-primary'
              )}>
                <p className="flex-1 text-sm font-medium truncate">{floatingNotifMsg}</p>
                {floatingNotifActionLabel && floatingNotifAction && (
                  <button
                    onClick={() => {
                      if (floatingNotifAction === 'goto-notif') setMainTab('notifikasi');
                      if (floatingNotifAction === '/toko') setMainTab('toko');
                      hideFloating();
                    }}
                    className="text-xs font-semibold underline shrink-0"
                  >
                    {floatingNotifActionLabel}
                  </button>
                )}
                <button onClick={hideFloating} className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Page content - with bottom padding for mobile nav */}
            <main className="flex-1 p-4 md:p-6 pb-24 md:pb-6">{renderContent()}</main>

            {/* Footer - md only (hidden on mobile where bottom nav is) */}
            <footer className="hidden md:block mt-auto border-t border-border p-4 text-center text-xs text-muted-foreground">
              {SITE_NAME} &copy; {new Date().getFullYear()} · Developed by <a href="https://t.me/SamuVloezz" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">@SamuVloezz</a>
            </footer>
          </div>

          {/* BOTTOM NAV (mobile only) */}
          <nav className="bottom-nav fixed bottom-0 left-0 right-0 z-50 md:hidden bg-card/90 border-t border-border pb-safe">
            <div className="flex items-center justify-around h-14">
              {bottomNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = mainTab === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => setMainTab(item.key)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors',
                      isActive ? 'text-primary' : 'text-muted-foreground'
                    )}
                  >
                    <Icon className={cn('w-5 h-5', isActive && 'text-primary')} />
                    <span className="text-[10px] font-medium">{t(lang, item.labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
        <Toaster richColors position="top-right" />
      </>
    );
  }

  // Fallback
  return (
    <>
      <Suspense fallback={<Spinner />}><LoginPage /></Suspense>
      <Toaster richColors position="top-right" />
    </>
  );
}
