import { EmptyState } from "@/components/feedback/empty-state";
import { ServerErrorState } from "@/components/feedback/error-state";
import { Logo } from "@/components/layout/logo";
import { PageHeader } from "@/components/layout/page-header";
import { MediaCard } from "@/components/media/media-card";
import { MediaGrid } from "@/components/media/media-grid";
import { MediaRow } from "@/components/media/media-row";
import { Pagination } from "@/components/media/pagination";
import { RatingBadge } from "@/components/media/rating-badge";
import { GridSkeleton } from "@/components/media/skeletons";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormAlert, FormField } from "@/features/account/form-field";
import { Preferences } from "@/features/account/preferences";
import { TITLES, toSummary } from "@/mocks/data";

const VARIANTS = ["play", "default", "secondary", "outline", "ghost", "destructive", "link"] as const;
const TOKENS = ["bg-background", "bg-card", "bg-accent", "bg-primary", "bg-destructive", "bg-time", "bg-film", "bg-show", "bg-play"];
const FIELDS = ["bg-background", "field-film", "field-show", "dark bg-background text-foreground"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="page-gutter space-y-5">
      <h2 className="heading-section">{title}</h2>
      {children}
    </section>
  );
}

/** Internal component catalogue. The page.dev.tsx extension keeps it out of the production build. */
export default function UiPage() {
  const titles = TITLES.map((entry) => toSummary(entry, "it"));
  return (
    <div className="relative isolate space-y-16">
      <PageHeader title="Components" intro="Internal page: change theme and language from the bar at the top.">
        <div className="mt-6 flex items-center gap-4">
          <Logo />
        </div>
      </PageHeader>
      <Section title="Colours">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TOKENS.map((token) => (
            <li key={token} className="space-y-1 text-sm">
              <div className={`h-16 rounded-lg border ${token}`} />
              {token}
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Buttons">
        {FIELDS.map((field) => (
          <div key={field} className={`space-y-3 rounded-2xl p-5 ${field}`}>
            {[false, true].map((disabled) => (
              <div key={String(disabled)} className="flex flex-wrap gap-3">
                {VARIANTS.map((variant) => (
                  <Button key={variant} variant={variant} disabled={disabled}>
                    {variant}
                  </Button>
                ))}
              </div>
            ))}
          </div>
        ))}
        <Progress value={40} aria-label="Progress" className="max-w-60" />
      </Section>
      <Section title="Forms">
        <div className="grid max-w-3xl gap-5 sm:grid-cols-2">
          <FormField label="Field" hint="Hint" />
          <FormField label="With an error" error="Required field." />
          <FormField label="Password" type="password" />
          <Select defaultValue="1">
            <SelectTrigger aria-label="Choice" className="self-end">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">First</SelectItem>
              <SelectItem value="2">Second</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <FormAlert message="Error for the whole form." />
      </Section>
      <Section title="Panels">
        <Preferences />
        <div className="rounded-2xl bg-card p-6">
          Panel <RatingBadge value={8.4} />
        </div>
      </Section>
      <MediaRow title="MediaRow" seeAllHref="/movies">
        {titles.map((media) => (
          <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} />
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
      <Section title="States">
        <GridSkeleton />
        <EmptyState figure="heart" title="EmptyState" text="No content." action={<Button>Action</Button>} />
        <ServerErrorState />
        <ServerErrorState isMain />
      </Section>
    </div>
  );
}
