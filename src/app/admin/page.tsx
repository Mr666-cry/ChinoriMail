'use client';

import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import AppShell from '@/components/shared/app-shell';

export default function AdminPage() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <AppShell />
      <Toaster richColors position="top-right" />
    </ThemeProvider>
  );
}