import { TmdbImage } from "./tmdb-image";

/**
 * Sfondo della parte alta di home e scheda. Le sfumature usano il colore della pagina, quindi il testo sopra resta
 * leggibile nei due temi con qualsiasi immagine.
 */
export function Backdrop({ path }: { path: string | null }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      <TmdbImage path={path} kind="backdrop" sizes="100vw" preload className="object-[center_20%]" />
      <div className="absolute inset-0 bg-background/45 sm:bg-transparent" />
      <div className="absolute inset-0 bg-linear-to-r from-background via-background/75 to-transparent max-sm:hidden" />
      <div className="absolute inset-0 bg-linear-to-t from-background via-background/70 via-35% to-transparent to-75%" />
    </div>
  );
}
