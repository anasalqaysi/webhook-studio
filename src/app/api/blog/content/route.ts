import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  getFirestoreAdmin,
  isFirebaseConfigured,
} from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const DEFAULT_BLOG_URL = "https://anasalqaysi.me";

interface RemoteContentItem {
  kind: "blog" | "go";
  slug: string;
  title: string;
  category: string;
  type?: string;
  date: string;
  url: string;
}

export async function GET() {
  const blogUrl = (process.env.BLOG_URL?.trim() || DEFAULT_BLOG_URL).replace(
    /\/+$/,
    ""
  );
  const apiKey = process.env.AUTOMATION_API_KEY?.trim() ?? "";

  try {
    const headers: Record<string, string> = {};
    if (apiKey) headers["x-api-key"] = apiKey;

    const [indexRes, hiddenSet] = await Promise.all([
      fetch(`${blogUrl}/api/content-index`, {
        method: "GET",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }),
      (async () => {
        if (!isFirebaseConfigured()) return new Set<string>();
        const db = getFirestoreAdmin();
        const doc = await db
          .collection(COLLECTIONS.BLOG_SETTINGS)
          .doc("visibility")
          .get();
        const data = doc.data() as { hidden?: unknown } | undefined;
        return new Set<string>(
          Array.isArray(data?.hidden) ? data.hidden.map(String) : []
        );
      })(),
    ]);

    if (!indexRes.ok) {
      return NextResponse.json(
        {
          error: `تعذر جلب فهرس المدونة من ${blogUrl} (رمز ${indexRes.status}).`,
          blogUrl,
          articles: [],
          guides: [],
        },
        { status: 502 }
      );
    }

    const json = (await indexRes.json()) as {
      articles?: RemoteContentItem[];
      guides?: RemoteContentItem[];
    };

    const articles = (json.articles ?? []).map((item) => ({
      ...item,
      key: `blog:${item.slug}`,
      visible: !hiddenSet.has(`blog:${item.slug}`),
    }));

    const guides = (json.guides ?? []).map((item) => ({
      ...item,
      key: `go:${item.slug}`,
      visible: !hiddenSet.has(`go:${item.slug}`),
    }));

    return NextResponse.json({ blogUrl, articles, guides });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "تعذر الاتصال بالمدونة لجلب المقالات والشروحات.",
        blogUrl,
        articles: [],
        guides: [],
      },
      { status: 500 }
    );
  }
}
