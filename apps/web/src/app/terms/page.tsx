import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms & Conditions", description: "The rules for using Rakkoon." };

export default function Page() {
  return <LegalPage slug="terms" />;
}
