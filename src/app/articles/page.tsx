import { getAllArticles } from "@/lib/content";
import type { Metadata } from "next";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import ItemListJsonLd from "@/components/ItemListJsonLd";
import EditorialClientHub from "@/components/EditorialClientHub";

export const metadata: Metadata = { 
  title: "All Articles", 
  description: "Browse all news, reviews, and features from Autovaly.",
  openGraph: {
    title: "All Articles | Autovaly",
    description: "Browse all news, reviews, and features from Autovaly.",
    url: "https://autovaly.com/articles",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Autovaly" }],
  },
  alternates: { canonical: "/articles" },
};

export default function ArticlesPage() {
  const articles = getAllArticles();

  const crumbs = [
    { name: "Home", url: "/" },
    { name: "Articles", url: "/articles" }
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
          heading="All Articles"
          subtitle="Complete automotive journalism archive: EV benchmarks, track-tested reviews, breaking industry reveals, and head-to-head comparisons."
          badgeText="Editorial Archive"
          showCategoryFilter={true}
        />
      </div>
    </main>
  );
}
