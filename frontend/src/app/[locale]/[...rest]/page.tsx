import { notFound } from "next/navigation";

/** Ogni indirizzo sconosciuto sotto la lingua mostra la pagina "non trovata" già tradotta. */
export default function UnknownPage() {
  notFound();
}
