import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/site";
import type { Lang } from "@/lib/types";
import { SectionView } from "@/workspaces/crypto-intelligence/components/SectionView";
import { getSection, SECTIONS } from "@/workspaces/crypto-intelligence/config/sections";

type Props = { params: Promise<{ lang: Lang; section: string }> };

export const generateStaticParams = () => SECTIONS.map((s) => ({ section: s.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, section } = await params;
  const found = getSection(section);
  return found ? pageMeta(lang, `/crypto-intelligence/${section}`, found) : {};
}

export default async function CryptoPage({ params }: Props) {
  const found = getSection((await params).section);
  if (!found) notFound();
  return <SectionView slug={found.slug} />;
}
