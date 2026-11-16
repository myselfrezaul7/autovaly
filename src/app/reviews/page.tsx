import { getArticlesByCategory } from "@/lib/content";
import type { Metadata } from "next";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import BreadcrumbJsonLd from "@/components/BreadcrumbJsonLd";
import ItemListJsonLd from "@/components/ItemListJsonLd";
import EditorialClientHub from "@/components/EditorialClientHub";

export const metadata: Metadata = { 
  title: "Expert Car Reviews 2026 — In-Depth Tests & Ratings", 
  description: "Honest, in-depth car reviews from professional automotive journalists. Performance tests, interior analysis, and final verdicts for every major model.",
  openGraph: {
    title: "Expert Car Reviews 2026 — In-Depth Tests & Ratings",
    description: "Honest, in-depth car reviews from professional automotive journalists. Performance tests, interior analysis, and final verdicts for every major model.",
    url: "https://autovaly.com/reviews",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Autovaly" }],
  },
  alternates: { canonical: "/reviews" }
};

export default function ReviewsPage() {
  const articles = getArticlesByCategory("Review");

  const crumbs = [
    { name: "Home", url: "/" },
    { name: "Reviews", url: "/reviews" }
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
          heading="In-Depth Reviews"
          subtitle="Honest, instrumented road tests, charging curve evaluations, interior analysis, and final verdicts from professional automotive journalists."
          badgeText="Road Tests & Verdicts"
          showCategoryFilter={false}
        />
      </div>
    </main>
  );
}
