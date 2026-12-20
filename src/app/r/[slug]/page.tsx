import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { RESOURCES, getResourceBySlug } from "@/lib/resources";
import { ResourceViewer } from "@/components/ResourceViewer";

export function generateStaticParams() {
  return RESOURCES.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resource = getResourceBySlug(slug);
  if (!resource) {
    return { title: "المورد غير موجود | أنس القيسي" };
  }
  return {
    title: `${resource.title} | أنس القيسي`,
    description: resource.subtitle,
  };
}

export default async function ResourceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resource = getResourceBySlug(slug);
  if (!resource) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/r"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#13294B] transition-colors"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>العودة إلى كل الموارد</span>
        </Link>
      </div>

      <ResourceViewer resource={resource} />
    </div>
  );
}
