"use client";

import { Compass, Sparkles } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedTabs } from "@/src/components/moonys/ui/AnimatedTabs";
import { ConstellationStarMapHub } from "@/src/components/moonys/ui/ConstellationStarMapHub";
import { AstralPetsHub } from "./AstralPetsHub";

export type ObservatoryTabId = "constellation" | "pets";

export function ConstellationObservatoryTabs({
  initialProfile,
  initialTab = "constellation",
}: {
  initialProfile: LiveUserProfile;
  initialTab?: ObservatoryTabId;
}) {
  const [activeTab, setActiveTab] = useState<ObservatoryTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleTabChange = useCallback((nextTab: ObservatoryTabId) => {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextTab === "pets") {
        url.searchParams.set("tab", "pets");
      } else {
        url.searchParams.delete("tab");
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <AnimatedTabs
          layoutId="constellation-observatory-top-switcher"
          activeId={activeTab}
          onChange={handleTabChange}
          items={[
            {
              id: "constellation",
              label: "Bản Đồ Chòm Sao",
              icon: <Compass size={14} strokeWidth={1.75} />,
            },
            {
              id: "pets",
              label: "Hái Sao Linh Thú",
              icon: <Sparkles size={14} strokeWidth={1.75} />,
            },
          ]}
        />
      </div>

      {activeTab === "pets" ? (
        <AstralPetsHub initialProfile={initialProfile} />
      ) : (
        <ConstellationStarMapHub initialProfile={initialProfile} />
      )}
    </div>
  );
}
