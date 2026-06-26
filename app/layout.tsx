import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'P2P Drop | Serverless Direct File Sharing',
  description: 'Secure, decentralized, serverless peer-to-peer file sharing via WebRTC QR codes.',
  manifest: '/manifest.json',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
