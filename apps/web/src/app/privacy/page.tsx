import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy", description: "What Rakkoon collects, why, and the choices you have." };

export default function Page() {
  return <LegalPage slug="privacy" />;
}
