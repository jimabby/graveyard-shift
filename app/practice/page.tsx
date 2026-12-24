import type { Metadata } from "next";
import Practice from "./Practice";

const title = "Hiro Practice · 60-second interview questions";
const description = "Try an interview question aloud, then compare with an English example and optional Chinese notes. No microphone or account required.";
export const metadata: Metadata = { title, description, openGraph: { title, description }, twitter: { title, description } };

export default function PracticePage() {
  return <Practice />;
}
