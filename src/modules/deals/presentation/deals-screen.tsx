"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconPlus } from "@/shared/ui/animated-icons";

interface Stage { id: string; name: string; color: string }
interface Pipeline { id: string; name: string; stages: Stage[] }
interface Deal { id: string; title: string; value: number; currency: string; stageId: string; status: string }

export function DealsScreen() {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [title, setTitle] = useState("");
  const pipeline = pipelines[0];

  async function load() {
    const [pipelineRes, dealRes] = await Promise.all([fetch("/api/pipelines"), fetch("/api/deals")]);
    if (pipelineRes.ok) setPipelines(await pipelineRes.json());
    if (dealRes.ok) setDeals(await dealRes.json());
  }

  useEffect(() => {
    void Promise.all([fetch("/api/pipelines"), fetch("/api/deals")]).then(async ([pipelineRes, dealRes]) => {
      if (pipelineRes.ok) setPipelines(await pipelineRes.json());
      if (dealRes.ok) setDeals(await dealRes.json());
    });
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!pipeline?.stages[0]) return;
    await fetch("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        pipelineId: pipeline.id,
        stageId: pipeline.stages[0].id,
        value: 0,
      }),
    });
    setTitle("");
    await load();
  }

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap gap-2" onSubmit={create}>
        <Input className="max-w-sm" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New deal title" required />
        <Button type="submit" className="nx-icon-host"><IconPlus /> Add deal</Button>
      </form>
      <div className="flex snap-x gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-5 md:overflow-visible">
        {pipeline?.stages.map((stage) => (
          <div
            key={stage.id}
            className="nx-card min-h-64 min-w-[220px] snap-start rounded-[var(--m-radius)] p-3 md:min-w-0"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              const dealId = event.dataTransfer.getData("text/plain");
              void fetch(`/api/deals/${dealId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ stageId: stage.id }),
              }).then(() => load());
            }}
          >
            <p className="mb-2 flex items-center gap-2 font-medium text-[var(--t-1)]">
              <span className="size-2 rounded-full bg-[var(--nx-accent)]" />
              {stage.name}
            </p>
            {deals.filter((deal) => deal.stageId === stage.id).map((deal) => (
              <div
                key={deal.id}
                draggable
                onDragStart={(event) => event.dataTransfer.setData("text/plain", deal.id)}
                className="mb-2 cursor-move rounded-xl border border-[var(--hairline)] bg-[var(--m-card)] p-3 text-sm"
              >
                <p className="font-medium">{deal.title}</p>
                <p className="text-xs text-muted-foreground">{deal.currency} {deal.value} · {deal.status}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
