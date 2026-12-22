import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SystemView } from '@/components/views';
import { findSystem, systems } from '@/data/systems';

type Props = { params: Promise<{ distro: string; version: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => systems.map((s) => ({ distro: s.distro, version: s.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const s = findSystem(p.distro, p.version);
  return s ? { title: `${s.name} hardening checklist`, description: `Security checks for ${s.name}, with commands, risks, proof that they worked and how to undo them.` } : {};
}

export default async function Page({ params }: Props) {
  const p = await params;
  const s = findSystem(p.distro, p.version);
  if (!s) notFound();
  return <SystemView s={s} />;
}
