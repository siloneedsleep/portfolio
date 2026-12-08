export default function MoonysGamesLoading() {
  return (
    <div
      style={{ maxWidth: 1120, marginInline: "auto", padding: "28px 20px 80px" }}
      aria-busy="true"
      aria-label="Đang tải Sảnh Game Moonys"
    >
      <div style={{ marginBottom: 20 }}>
        <div className="mapp-skeleton-line" style={{ width: 150, height: 12 }} />
        <div className="mapp-skeleton-line" style={{ width: 310, height: 28, marginTop: 10 }} />
      </div>
      <div className="mapp-grid-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="mapp-glass-card">
            <div className="mapp-skeleton-line" style={{ width: "52%", height: 20 }} />
            <div
              className="mapp-skeleton-line"
              style={{ width: "86%", height: 14, marginTop: 12 }}
            />
            <div className="mapp-skeleton-block" style={{ height: 42, marginTop: 22 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
