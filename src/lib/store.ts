import { create } from 'zustand';

export type UserRole = 'user' | 'moderator' | 'admin' | 'high_management' | 'developer';
export type WebsiteMode = 'normal' | 'maintenance' | 'down';
export type Language = 'id' | 'en' | 'zh';
export type AppView = 'login' | 'main' | 'admin-login' | 'admin';
export type MainTab = 'beranda' | 'email-report' | 'kelola-sender' | 'akun';
export type AdminTab = 'dashboard' | 'global-senders' | 'users' | 'emails' | 'templates' | 'mode';

export interface UserData {
  username: string;
  password: string;
  displayName: string;
  balance: number;
  role: UserRole;
  profilePic: string;
  language: Language;
  twoFactorEnabled: boolean;
  createdAt: number;
}

export interface SenderAccount {
  id: string;
  email: string;
  appCode: string;
  status: 'active' | 'inactive' | 'error';
  addedAt: number;
}

export interface ChatMessage {
  id: string;
  username: string;
  displayName: string;
  message: string;
  timestamp: number;
  role: UserRole;
}

export interface EmailTemplate {
  id: string;
  name: string;
  target: string;
  subject: string;
  body: string;
  createdBy: string;
  createdAt: number;
}

export interface EmailLog {
  id: string;
  username: string;
  target: string;
  subject: string;
  count: number;
  senderType: 'global' | 'personal';
  timestamp: number;
}

interface AppState {
  // Auth
  appView: AppView;
  user: UserData | null;
  isAdminLoggedIn: boolean;
  
  // Navigation
  mainTab: MainTab;
  adminTab: AdminTab;
  
  // Website
  websiteMode: WebsiteMode;
  
  // Actions
  setAppView: (view: AppView) => void;
  setUser: (user: UserData | null) => void;
  setAdminLoggedIn: (val: boolean) => void;
  setMainTab: (tab: MainTab) => void;
  setAdminTab: (tab: AdminTab) => void;
  setWebsiteMode: (mode: WebsiteMode) => void;
  logout: () => void;
  adminLogout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  appView: 'login',
  user: null,
  isAdminLoggedIn: false,
  mainTab: 'beranda',
  adminTab: 'dashboard',
  websiteMode: 'normal',
  
  setAppView: (appView) => set({ appView }),
  setUser: (user) => set({ user, appView: user ? 'main' : 'login' }),
  setAdminLoggedIn: (isAdminLoggedIn) => set({ isAdminLoggedIn, appView: isAdminLoggedIn ? 'admin' : 'admin-login' }),
  setMainTab: (mainTab) => set({ mainTab }),
  setAdminTab: (adminTab) => set({ adminTab }),
  setWebsiteMode: (websiteMode) => set({ websiteMode }),
  logout: () => set({ user: null, appView: 'login', mainTab: 'beranda' }),
  adminLogout: () => set({ isAdminLoggedIn: false, appView: 'admin-login', adminTab: 'dashboard' }),
}));