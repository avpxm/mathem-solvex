import React, { Suspense } from "react";
import PrintWorksheetClient from "./PrintWorksheetClient";

export const metadata = {
  title: "Printable PYQ Worksheet & Answer Key | Mathem Solvex",
  description:
    "Generate a clean printable PDF worksheet and answer key from NIMCET, CUET PG, JAMIA, MAH-CET, AMU, and VITMEE previous year questions.",
  alternates: {
    canonical: "https://question.maarula.in/questions/print",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function PrintWorksheetPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: "80px 20px", textAlign: "center", fontWeight: 600 }}>
          Preparing printable PYQ worksheet...
        </div>
      }
    >
      <PrintWorksheetClient />
    </Suspense>
  );
}
