import { CatalogPage, catalogMetadata } from "@/features/catalog/catalog-page";

export async function generateMetadata({ searchParams }: PageProps<"/[locale]/tv">) {
  return catalogMetadata("tv", await searchParams);
}

export default async function Page({ searchParams }: PageProps<"/[locale]/tv">) {
  return <CatalogPage mediaType="tv" searchParams={await searchParams} />;
}
