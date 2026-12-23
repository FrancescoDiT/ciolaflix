import { notFound } from "next/navigation";

/** Every unknown address under the language shows the "not found" page, already translated. */
export default function UnknownPage() {
  notFound();
}
