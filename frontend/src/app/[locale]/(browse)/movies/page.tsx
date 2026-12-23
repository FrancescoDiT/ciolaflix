import { CatalogPage, catalogMetadata } from "@/features/catalog/catalog-page";

export async function generateMetadata({ searchParams }: PageProps<"/[locale]/movies">) {
  return catalogMetadata("movie", await searchParams);
}

export default async function Page({ searchParams }: PageProps<"/[locale]/movies">) {
  return <CatalogPage mediaType="movie" searchParams={await searchParams} />;
}
