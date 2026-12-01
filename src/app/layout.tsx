import './globals.css';
import { cookies } from 'next/headers';
import { Inter, Outfit } from 'next/font/google';
import Navbar from '@/components/Navbar';
import { LanguageProvider } from '@/components/LanguageProvider';
import { ThemeProvider } from '@/components/ThemeProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit' });

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // the server must send the chosen language: with lang="tr" CSS upper-cases English "i" as "İ"
  const language = (await cookies()).get('nexus-lang')?.value === 'en' ? 'en' : 'tr';

  return (
    <html lang={language} suppressHydrationWarning>
      <body className={`${inter.variable} ${outfit.variable} antialiased`}>
        <ThemeProvider>
          <LanguageProvider initialLanguage={language}>
            <Navbar />
            <main className="min-h-screen">
              {children}
            </main>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
