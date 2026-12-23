import { FilmIcon } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ServerErrorState } from "@/components/feedback/error-state";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Logo } from "@/components/layout/logo";
import { PageHeader } from "@/components/layout/page-header";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { MediaCard } from "@/components/media/media-card";
import { MediaGrid } from "@/components/media/media-grid";
import { MediaRow } from "@/components/media/media-row";
import { Pagination } from "@/components/media/pagination";
import { RatingBadge } from "@/components/media/rating-badge";
import { GridSkeleton } from "@/components/media/skeletons";
import SpotlightCard from "@/components/react-bits/spotlight-card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormAlert, FormField } from "@/features/account/form-field";
import { AuroraVeil } from "@/features/catalog/aurora-veil";
import { TITLES, toSummary } from "@/mocks/data";

const VARIANTS = ["brand", "default", "secondary", "outline", "ghost", "link"] as const;
const TOKENS = ["bg-background", "bg-card", "bg-secondary", "bg-muted", "bg-accent", "bg-primary", "bg-destructive", "bg-brand"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="page-gutter space-y-5">
      <h2 className="font-display text-3xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** Catalogo interno dei componenti. L'estensione page.dev.tsx lo esclude dalla build di produzione. */
export default function UiPage() {
  const titles = TITLES.map((entry) => toSummary(entry, "it"));
  return (
    <div className="relative isolate space-y-16">
      <AuroraVeil className="h-96" />
      <PageHeader title="Componenti" intro="Pagina interna: cambia tema e lingua dalla barra in alto.">
        <div className="mt-6 flex items-center gap-4">
          <Logo />
          <LocaleSwitch />
          <ThemeToggle />
        </div>
      </PageHeader>
      <Section title="Colori">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TOKENS.map((token) => (
            <li key={token} className="space-y-1 text-sm">
              <div className={`h-16 rounded-lg border ${token}`} />
              {token}
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Pulsanti">
        {[false, true].map((disabled) => (
          <div key={String(disabled)} className="flex flex-wrap gap-3">
            {VARIANTS.map((variant) => (
              <Button key={variant} variant={variant} disabled={disabled}>
                {variant}
              </Button>
            ))}
          </div>
        ))}
      </Section>
      <Section title="Moduli">
        <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
          <FormField label="Campo" hint="Suggerimento" />
          <FormField label="Con errore" error="Campo obbligatorio." />
          <FormField label="Password" type="password" />
          <Select defaultValue="1">
            <SelectTrigger aria-label="Scelta" className="self-end">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Prima</SelectItem>
              <SelectItem value="2">Seconda</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <FormAlert message="Errore dell'intero modulo." />
      </Section>
      <Section title="Pannelli">
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Prima</TabsTrigger>
            <TabsTrigger value="b">Seconda</TabsTrigger>
          </TabsList>
          <TabsContent value="a">
            <SpotlightCard className="p-6">
              Pannello con luce <RatingBadge value={8.4} />
            </SpotlightCard>
          </TabsContent>
          <TabsContent value="b">Seconda scheda</TabsContent>
        </Tabs>
      </Section>
      <MediaRow title="MediaRow" seeAllHref="/movies">
        {titles.map((media) => (
          <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} progress={40} />
        ))}
      </MediaRow>
      <Section title="MediaGrid">
        <MediaGrid>
          {titles.map((media) => (
            <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} />
          ))}
        </MediaGrid>
        <Pagination page={2} totalPages={3} hrefFor={(page) => `/dev/ui?page=${page}`} />
      </Section>
      <Section title="Stati">
        <GridSkeleton />
        <EmptyState icon={FilmIcon} title="EmptyState" text="Nessun contenuto." />
        <ServerErrorState />
      </Section>
    </div>
  );
}
