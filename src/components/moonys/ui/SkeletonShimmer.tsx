"use client";

import React from "react";

export interface SkeletonShimmerProps {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * SkeletonShimmer — Frosted glass skeleton block with continuous 105deg diagonal
 * specular light sweep (1.1s linear infinite, GPU-composited translate3d).
 */
export function SkeletonShimmer({
  width = "100%",
  height = 24,
  radius = 16,
  className = "",
  style,
}: SkeletonShimmerProps) {
  return (
    <div
      aria-hidden="true"
      className={`mapp-v2-skeleton ${className}`.trim()}
      style={{
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
    />
  );
}

export function DashboardOverviewSkeleton() {
  return (
    <div className="mapp-v2-overview-grid" aria-busy="true" aria-label="Đang đồng bộ dữ liệu...">
      <div className="mapp-v2-glass-panel" style={{ padding: 22, display: "grid", gap: 16 }}>
        <SkeletonShimmer width="46%" height={14} radius={8} />
        <SkeletonShimmer width="78%" height={40} radius={12} />
        <SkeletonShimmer width="58%" height={22} radius={999} />
        <SkeletonShimmer width="100%" height={46} radius={14} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 4 }}>
          <SkeletonShimmer height={40} radius={12} />
          <SkeletonShimmer height={40} radius={12} />
        </div>
      </div>

      <div className="mapp-v2-stat-quad">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="mapp-v2-glass-panel"
            style={{ padding: 18, display: "grid", gap: 14 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <SkeletonShimmer width="54%" height={13} radius={7} />
              <SkeletonShimmer width={32} height={32} radius={10} />
            </div>
            <SkeletonShimmer width="70%" height={28} radius={10} />
            <SkeletonShimmer width="48%" height={14} radius={7} />
          </div>
        ))}
      </div>

      <div className="mapp-v2-glass-panel" style={{ padding: 22, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <SkeletonShimmer width="48%" height={15} radius={8} />
          <SkeletonShimmer width={64} height={22} radius={999} />
        </div>
        <SkeletonShimmer width="100%" height={158} radius={14} />
        <SkeletonShimmer width="100%" height={56} radius={13} />
      </div>
    </div>
  );
}

export function DashboardGoalsSkeleton() {
  return (
    <div style={{ display: "grid", gap: 18 }} aria-busy="true" aria-label="Đang tải tiến độ...">
      <div className="mapp-v2-glass-panel" style={{ padding: 22, display: "grid", gap: 14 }}>
        <SkeletonShimmer width="32%" height={14} radius={8} />
        <div className="mapp-v2-kpi-row">
          <SkeletonShimmer height={64} radius={14} />
          <SkeletonShimmer height={64} radius={14} />
          <SkeletonShimmer height={64} radius={14} />
        </div>
      </div>
      <div className="mapp-v2-rings-grid">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="mapp-v2-glass-panel"
            style={{ padding: 20, display: "grid", justifyItems: "center", gap: 12 }}
          >
            <SkeletonShimmer width={108} height={108} radius={999} />
            <SkeletonShimmer width="72%" height={15} radius={8} />
            <SkeletonShimmer width="54%" height={12} radius={6} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardAnalyticsSkeleton() {
  return (
    <div style={{ display: "grid", gap: 18 }} aria-busy="true" aria-label="Đang tải thống kê...">
      <div className="mapp-v2-kpi-row">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="mapp-v2-glass-panel"
            style={{ padding: 18, display: "grid", gap: 12 }}
          >
            <SkeletonShimmer width="48%" height={13} radius={7} />
            <SkeletonShimmer width="68%" height={28} radius={10} />
            <SkeletonShimmer width="42%" height={12} radius={6} />
          </div>
        ))}
      </div>
      <div className="mapp-v2-analytics-grid">
        <div className="mapp-v2-glass-panel" style={{ padding: 22, display: "grid", gap: 14 }}>
          <SkeletonShimmer width="42%" height={16} radius={8} />
          <SkeletonShimmer width="100%" height={200} radius={14} />
        </div>
        <div className="mapp-v2-glass-panel" style={{ padding: 22, display: "grid", gap: 14 }}>
          <SkeletonShimmer width="52%" height={16} radius={8} />
          <SkeletonShimmer width="100%" height={200} radius={14} />
        </div>
      </div>
    </div>
  );
}
