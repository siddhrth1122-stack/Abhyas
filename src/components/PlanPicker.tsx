"use client";

import { BigButton } from "@/components/BigButton";
import { PLAN_KEYS } from "@/lib/businessTypes";
import { t } from "@/lib/copy";
import type { Lang, PlanKey } from "@/lib/types";

// PlanPicker (design.md R2-3, AC-33): Lite, Starter, Growth as single-choice BigButtons, fixed English text. No payment.
export function PlanPicker({ lang, value, onChange }: { lang: Lang; value: PlanKey; onChange: (plan: PlanKey) => void }) {
  return (
    <div className="flex flex-col gap-2" role="group">
      {PLAN_KEYS.map((plan) => (
        <BigButton
          key={plan}
          label={t(`plan.${plan}`, lang)}
          subtitle={t(`plan.${plan}Sub`, lang)}
          checked={value === plan}
          onClick={() => onChange(plan)}
        />
      ))}
    </div>
  );
}
