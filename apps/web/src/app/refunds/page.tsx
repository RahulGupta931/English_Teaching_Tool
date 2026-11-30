import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refund Policy", description: "When and how you can get a refund for a Rakkoon plan." };

export default function Page() {
  return <LegalPage slug="refunds" />;
}
