import type { Metadata } from "next";
import { CardMaker } from "./CardMaker";

const title = "My year in the graveyard · Job hunt recap";
const description = "Turn four counts into an anonymous job hunt card. Free, made in your browser, with no sign-up.";
export const metadata: Metadata = {
  title, description,
  openGraph: { title, description },
  twitter: { title, description, card: "summary_large_image" },
};

export default function WrappedPage() {
  return <CardMaker currentYear={new Date().getUTCFullYear()} />;
}
