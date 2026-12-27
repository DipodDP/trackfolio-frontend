"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loading } from "@/v2/components/bits";
import { type Answer, lacking, Orders, Skipped } from "@/v2/components/Orders";
import { OnMoon } from "@/v2/components/Sputnik";
import { useApp } from "@/v2/lib/app";

/** The trades one by one. */
export default function TradesPage() {
  const { data } = useApp(), router = useRouter();
  const [done, setDone] = useState<Answer[]>([]); // of this visit
  if (!data) return <Loading />;
  if (data.plan.trades.length || done.some((d) => d.made))
    return <Orders data={data} done={done} onAnswer={(answer) => setDone((all) => [...all.filter((d) => d.made || d.figi !== answer.figi), answer])} onClose={() => { window.scrollTo({ top: 0 }); router.push("/v2"); }} />;
  return (
    <div className="mx-auto max-w-xl text-center">
      <OnMoon mood="rest" />
      <h1 className="ask mt-4">На сегодня всё</h1>
      <p className="num mt-1 text-text-secondary">{lacking(data) || "Сделок нет"}</p>
      <Skipped className="mt-2" />
      <Link href="/v2" className="btn-outline mt-4 !bg-card">В центр управления</Link>
    </div>
  );
}
