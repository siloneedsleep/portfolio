"use client";

import { Code2 } from "lucide-react";
import { motion } from "motion/react";
import { SpotlightSurface } from "@/components/animations/portfolio-motion";

export function SkillPill({
  name,
  index = 0,
}: {
  name: string;
  icon: string;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{
        duration: 0.42,
        delay: Math.min(index * 0.035, 0.28),
        ease: [0.16, 1, 0.3, 1],
      }}
      whileHover={{
        y: -2,
        scale: 1.02,
        transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
      }}
      whileTap={{ scale: 0.98 }}
      className="inline-block"
    >
      <SpotlightSurface className="rounded-full">
        <span className="group inline-flex cursor-default items-center gap-2 rounded-full border bg-card px-3 py-2 text-sm shadow-2xs transition-colors hover:border-primary/50 hover:bg-accent">
          <Code2
            className="relative z-[3] size-4 text-primary transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110"
            aria-hidden="true"
          />
          <span className="relative z-[3]">{name}</span>
        </span>
      </SpotlightSurface>
    </motion.div>
  );
}
