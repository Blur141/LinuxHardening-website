import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AreaView } from '@/components/views';
import { areaName, areas, findArea } from '@/data/areas';
import { findSystem, systems } from '@/data/systems';

type Props = { params: Promise<{ distro: string; version: string; area: string }> };

export const dynamicParams = false;
export const generateStaticParams = () =>
  systems.flatMap((s) => areas.map((a) => ({ distro: s.distro, version: s.slug, area: a.id })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const s = findSystem(p.distro, p.version);
  const a = findArea(p.area);
  return s && a ? { title: `${areaName(a, s)} on ${s.name}`, description: a.summary } : {};
}

export default async function Page({ params }: Props) {
  const p = await params;
  const s = findSystem(p.distro, p.version);
  const a = findArea(p.area);
  if (!s || !a) notFound();
  return <AreaView s={s} a={a} />;
}
