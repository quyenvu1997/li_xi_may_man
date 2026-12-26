import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logout } from '@/components/Logout';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="top"><div><Link className="brand" href="/quan-ly">Lì Xì May Mắn</Link><Logout /></div></header>
      {children}
    </>
  );
}
