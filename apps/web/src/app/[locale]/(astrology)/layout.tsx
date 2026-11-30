import { AstroNav } from '@/components/astrology/astro-nav';
import type { ReactNode } from 'react';

/** Panchang, kundli, matching, rashifal and festivals share one tab strip. */
export default function AstrologyLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AstroNav />
      {children}
    </>
  );
}
