export default function MoonysLeaderboardLoading() {
  return (
    <div
      style={{ maxWidth: 1120, marginInline: "auto", padding: "28px 20px 80px" }}
      aria-busy="true"
      aria-label="Đang tải bảng xếp hạng"
    >
      <div style={{ marginBottom: 18 }}>
        <div className="mapp-skeleton-line" style={{ width: 160, height: 12 }} />
        <div className="mapp-skeleton-line" style={{ width: 280, height: 28, marginTop: 10 }} />
      </div>

      <div className="mapp-grid-3" style={{ marginBottom: 18 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="mapp-glass-card">
            <div
              className="mapp-skeleton-block"
              style={{ width: 54, height: 54, borderRadius: "50%" }}
            />
            <div
              className="mapp-skeleton-line"
              style={{ width: "65%", height: 18, marginTop: 14 }}
            />
            <div
              className="mapp-skeleton-line"
              style={{ width: "48%", height: 22, marginTop: 10 }}
            />
          </div>
        ))}
      </div>

      <div className="mapp-glass-card" style={{ display: "grid", gap: 10 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="mapp-skeleton-block" style={{ height: 54 }} />
        ))}
      </div>
    </div>
  );
}
