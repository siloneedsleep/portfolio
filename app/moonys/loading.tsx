export default function MoonysHomeLoading() {
  return (
    <div
      style={{ maxWidth: 1120, marginInline: "auto", padding: "28px 20px 80px" }}
      aria-busy="true"
      aria-label="Đang tải Moonys Hub"
    >
      <div className="mapp-glass-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            className="mapp-skeleton-block"
            style={{ width: 68, height: 68, borderRadius: "50%", flexShrink: 0 }}
          />
          <div style={{ flex: 1 }}>
            <div className="mapp-skeleton-line" style={{ width: "38%", height: 22 }} />
            <div
              className="mapp-skeleton-line"
              style={{ width: "55%", height: 14, marginTop: 10 }}
            />
          </div>
        </div>
        <div className="mapp-skeleton-block" style={{ height: 52, marginTop: 20 }} />
      </div>

      <div className="mapp-grid-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="mapp-glass-card">
            <div className="mapp-skeleton-line" style={{ width: "45%", height: 14 }} />
            <div
              className="mapp-skeleton-line"
              style={{ width: "70%", height: 28, marginTop: 14 }}
            />
            <div
              className="mapp-skeleton-line"
              style={{ width: "60%", height: 12, marginTop: 12 }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
