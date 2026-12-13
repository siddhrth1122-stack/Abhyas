"use client";

import { useEffect, useRef } from "react";
import { CaptionBubble } from "@/components/CaptionBubble";

export type CaptionItem = {
  key: string;
  speaker: "guest" | "staff";
  label: string;
  text: string;
  translation?: string; // English line under a customer-language guest line (OQ-71)
  interim?: boolean;
  speaking?: boolean;
  onTap?: () => void;
  undoLabel?: string;
  onUndo?: () => void;
};

// Caption list (spec 3.3 S6). PM-14: always scrolls to the newest bubble when one is added or its text changes.
export function CaptionList({ items }: { items: CaptionItem[] }) {
  const endRef = useRef<HTMLDivElement>(null);
  const last = items.at(-1);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [items.length, last?.text]);

  return (
    <div className="flex flex-col gap-3" data-testid="captions">
      {items.map(({ key, ...item }) => (
        <CaptionBubble key={key} {...item} />
      ))}
      <div ref={endRef} />
    </div>
  );
}
