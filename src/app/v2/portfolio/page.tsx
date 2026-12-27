"use client";
import { useState } from "react";
import { Heading, Loading, Segmented } from "@/v2/components/bits";
import { History } from "@/v2/components/History";
import { PortfolioTable } from "@/v2/components/PortfolioTable";
import { useApp } from "@/v2/lib/app";
import { papers, rub } from "@/v2/lib/words";

/** The Positions and Operations pages of the current version on one screen. The shares of the classes stay in Mission Control. */
export default function PortfolioPage() {
  const { data } = useApp();
  const [tab, setTab] = useState<"papers" | "history">("papers");
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <Heading note={`${papers(data.positions.length)} на ${rub(data.total - data.cash)}`}>Портфель</Heading>
      <div className="sm:max-w-xs"><Segmented label="Что показать" value={tab} onChange={setTab} options={[["papers", "Бумаги"], ["history", "История"]]} /></div>
      {tab === "history" ? <History /> : <PortfolioTable data={data} full />}
    </div>
  );
}
