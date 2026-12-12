import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Everland Time Odyssey — ASCII Fireworks', description: 'Full-resolution, full-color ASCII animation reconstructed frame by frame.', metadataBase: new URL('https://fireworks.everland.rhee.life') };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ko"><body>{children}</body></html>; }
