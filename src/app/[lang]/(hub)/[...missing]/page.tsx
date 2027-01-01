import { notFound } from "next/navigation";

/** Any address no page answers to. Without it Next would show its own page, in English only. */
export default function Missing() {
  notFound();
}
