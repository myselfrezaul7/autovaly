import { getArticlesByCategory } from "@/lib/content";
import type { Metadata } from "next";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import ItemListJsonLd from "@/components/ItemListJsonLd";
import EditorialClientHub from "@/components/EditorialClientHub";

export const metadata: Metadata = { 
  title: "Latest Car News 2026 — Breaking Automotive Updates", 
  description: "Breaking car news and automotive industry updates. Coverage of Tesla, BMW, BYD, Porsche, and every major brand. Updated daily by Autovaly.",
  openGraph: {
    title: "Latest Car News 2026 — Breaking Automotive Updates",
    description: "Breaking car news and automotive industry updates. Coverage of Tesla, BMW, BYD, Porsche, and every major brand. Updated daily by Autovaly.",
    url: "https://autovaly.com/news",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Autovaly" }],
  },
  alternates: { canonical: "/news" }
};

export default function NewsPage() {
  const articles = getArticlesByCategory("News");

  const crumbs = [
    { name: "Home", url: "/" },
    { name: "News", url: "/news" }
  ];

  const itemList = articles.map((a, i) => ({
    position: i + 1,
    name: a.title,
    url: `https://autovaly.com/articles/${a.slug}`,
  }));

  return (
    <main id="main-content" className="min-h-screen bg-background text-text-light">
      <BreadcrumbJsonLd crumbs={crumbs} />
      <ItemListJsonLd items={itemList} />
      <div className="container mx-auto px-4 md:px-6 py-12">
        <Breadcrumbs crumbs={crumbs} />
        <EditorialClientHub
          initialArticles={articles}
          heading="Latest News"
          subtitle="Breaking car news, concept debuts, factory rollouts, and global automotive industry updates curated daily by Autovaly."
          badgeText="Breaking Coverage"
          showCategoryFilter={false}
        />
      </div>
    </main>
  );
}
