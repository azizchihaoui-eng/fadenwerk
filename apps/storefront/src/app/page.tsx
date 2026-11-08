import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { HomePage } from '@/components/home/HomePage';
import { DEPARTMENT_COOKIE, isDepartment } from '@/lib/site';

// "/" has the same content as one department page, so it names itself as the canonical address
export const metadata: Metadata = { alternates: { canonical: '/' } };

/** "/" shows the department the shopper chose last (women by default). */
export default async function Home() {
  const saved = (await cookies()).get(DEPARTMENT_COOKIE)?.value;
  return <HomePage department={isDepartment(saved) ? saved : 'women'} />;
}
