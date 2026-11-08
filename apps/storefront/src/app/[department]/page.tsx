import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HomePage } from '@/components/home/HomePage';
import { DEPARTMENTS, isDepartment } from '@/lib/site';

interface Props {
  params: Promise<{ department: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { department } = await params;
  const d = DEPARTMENTS.find((x) => x.slug === department);
  if (!d) return {};
  return {
    title: `${d.possessive} clothing, shoes and accessories`,
    description: `${d.possessive} workwear, tailoring, outdoor and essentials. Free delivery from €60, free returns for 30 days.`,
    alternates: { canonical: `/${d.slug}` },
  };
}

export default async function DepartmentHome({ params }: Props) {
  const { department } = await params;
  if (!isDepartment(department)) notFound();
  return <HomePage department={department} />;
}
