import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Code Diff Review — AI-Powered Code Review',
  description: 'AI-Powered Code Review with Risk Analysis',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-github-bg text-github-text font-sans antialiased min-h-screen">
        <div className="bg-animated" />
        {children}
      </body>
    </html>
  );
}
