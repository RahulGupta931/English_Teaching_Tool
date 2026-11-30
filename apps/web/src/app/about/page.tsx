import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "About us", description: "What Rakkoon is, who it's for, and how to reach us." };

export default function Page() {
  return <LegalPage slug="about" />;
}
