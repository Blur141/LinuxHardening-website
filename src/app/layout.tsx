import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Linux Hardening Guide', template: '%s | Linux Hardening Guide' },
  description: 'Security checks for Ubuntu, Debian, RHEL, Rocky, AlmaLinux, Oracle Linux, Fedora and Arch. Each one says what it can break, how to see that it worked and how to undo it.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

const theme = `try{const t=localStorage.getItem('lhg-theme');if(t)document.documentElement.dataset.theme=t}catch{}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body>{children}</body>
    </html>
  );
}
