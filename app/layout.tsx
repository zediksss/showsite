import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { BenchNine } from 'next/font/google'
import './globals.css'

const benchNine = BenchNine({ 
  subsets: ['latin', 'latin-ext'],
  weight: ['300', '400', '700'],
  variable: '--font-bench-nine'
})

export const metadata: Metadata = {
  title: 'Лицейские Квизы',
  description: 'Создано для Лицея 10 г. Перми',
  generator: 'lyceumquiz.vercel.app',
  icons: {
    icon: [
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon-dark-32x32.png',
        type: 'image/svg+xml',
      },
    ],
    apple: '/icon-dark-32x32.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${benchNine.variable} antialiased font-sans`}>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
