import { notFound } from "next/navigation";

export { generateMetadata } from "../not-found";

/** Every unknown address under the language shows the "not found" page, already translated. */
export default function UnknownPage() {
  notFound();
}
