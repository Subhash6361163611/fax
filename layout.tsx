import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fax Automation Dashboard',
  description: 'Monitor and manage faxes from RingCentral',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

