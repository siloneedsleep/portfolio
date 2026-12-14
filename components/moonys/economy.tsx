"use client";

import { Heart } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  api,
  Dialog,
  Empty,
  formatNumber,
  formatTime,
  label,
  Loading,
  Notice,
  obj,
  Pager,
  rows,
  useData,
  type Row,
} from "./ui";

function total(wallet: unknown, bank: unknown): string {
  try {
    return (BigInt(label(wallet, "0")) + BigInt(label(bank, "0"))).toString();
  } catch {
    return "0";
  }
}

function AdjustDialog({
  guild,
  user,
  onClose,
  onSaved,
}: {
  guild: string;
  user: Row;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [field, setField] = useState("wallet");
  const [action, setAction] = useState("add");
  const [amount, setAmount] = useState("0");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api("economy", {
        method: "PATCH",
        body: JSON.stringify({
          guild,
          userId: label(user.id),
          field,
          action,
          amount: Number(amount),
          reason,
        }),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật.");
    } finally {
      setBusy(false);
    }
  }

  const displayName = label(user.display_name, label(user.id));

  return (
    <Dialog title="Chỉnh điểm thành viên" onClose={onClose}>
      <p className="muted">
        Thành viên <strong>{displayName}</strong> (<code>{label(user.id)}</code>)
      </p>
      {confirming ? (
        <>
          <p>
            Bạn xác nhận{" "}
            {action === "set" ? "đặt" : action === "add" ? "cộng" : "trừ"}{" "}
            <strong>{formatNumber(amount)}</strong> điểm{" "}
            {field === "wallet" ? "trong ví" : "ngân hàng"}?
          </p>
          <p className="muted">Lý do: {reason}</p>
          <Notice message={error} error />
          <div className="form-actions">
            <button type="button" className="outline" onClick={() => setConfirming(false)}>
              Quay lại
            </button>
            <button className="primary compact" disabled={busy} onClick={save}>
              {busy ? "Đang lưu…" : "Xác nhận"}
            </button>
          </div>
        </>
      ) : (
        <form
          className="form"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            setConfirming(true);
          }}
        >
          <label>
            Vị trí
            <select value={field} onChange={(event) => setField(event.target.value)}>
              <option value="wallet">Ví</option>
              <option value="bank">Ngân hàng</option>
            </select>
          </label>
          <label>
            Thao tác
            <select value={action} onChange={(event) => setAction(event.target.value)}>
              <option value="set">Đặt mới</option>
              <option value="add">Cộng thêm</option>
              <option value="remove">Trừ bớt</option>
            </select>
          </label>
          <label>
            Số điểm
            <input
              type="number"
              min="0"
              max="100000000000"
              step="1"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <label>
            Lý do
            <textarea
              minLength={3}
              maxLength={200}
              required
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <button className="primary compact">Tiếp tục</button>
        </form>
      )}
    </Dialog>
  );
}

export function Economy({ guild }: { guild: string }) {
  const [tab, setTab] = useState("wallet");
  const [page, setPage] = useState(1);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [message, setMessage] = useState("");
  const { data, loading, error, refresh } = useData(
    guild
      ? `economy?guild=${encodeURIComponent(guild)}&type=${tab}&page=${page}&search=${encodeURIComponent(search)}`
      : null,
  );

  function choose(value: string) {
    setTab(value);
    setPage(1);
    setInput("");
    setSearch("");
    setMessage("");
  }

  return (
    <>
      <div className="page-title">
        <p className="eyebrow">MOONCOIN &amp; CỘNG ĐỒNG</p>
        <h2>Thành viên &amp; điểm</h2>
        <p className="muted">Theo dõi điểm và hồ sơ cặp đôi trong server.</p>
      </div>
      <div className="tabs">
        <button
          className={tab === "wallet" ? "tab active" : "tab"}
          onClick={() => choose("wallet")}
        >
          Thành viên
        </button>
        <button
          className={tab === "couple" ? "tab active" : "tab"}
          onClick={() => choose("couple")}
        >
          Cặp đôi
        </button>
      </div>
      <section className="card table-card min-w-0 max-w-full">
        <div className="section-head flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 max-w-full">
            <h2 className="break-words whitespace-normal">
              {tab === "wallet" ? "Danh sách thành viên" : "Danh sách cặp đôi"}
            </h2>
            <p className="muted break-words whitespace-normal">
              Dữ liệu đồng bộ trực tiếp từ MongoDB &amp; Discord.
            </p>
          </div>
          {tab === "wallet" && (
            <form
              className="search-form w-full sm:w-auto"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setSearch(input.trim());
              }}
            >
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Tìm theo Tên hoặc User ID..."
                aria-label="Tìm theo Tên hoặc User ID"
              />
              <button className="outline">Tìm</button>
            </form>
          )}
        </div>
        <Notice message={message} />
        {loading ? (
          <Loading />
        ) : error ? (
          <Notice message={error} error />
        ) : rows(data.rows).length ? (
          <>
            {/* Mobile Stacked Frosted Glass Cards (Zero Horizontal Cut-Off) */}
            <div className="grid gap-3 md:hidden">
              {rows(data.rows).map((row) => {
                if (tab === "wallet") {
                  const uid = label(row.id);
                  const dName = label(row.display_name, `Thành viên #${uid.slice(-4)}`);
                  const uName = label(row.username, "");
                  const av = typeof row.avatar_url === "string" ? row.avatar_url : "";
                  const isInf = Boolean(row.infinite_balance);
                  const walletVal = isInf
                    ? "∞ Vô hạn"
                    : `${formatNumber(row.balance ?? row.wallet)} MC`;
                  const bankVal = `${formatNumber(row.bank)} MC`;
                  const levelVal = formatNumber(obj(row.levelData).level ?? row.level);
                  const xpVal = formatNumber(obj(row.levelData).xp ?? row.xp);

                  return (
                    <article
                      key={`mob-${uid}`}
                      className="rounded-2xl border border-purple-300/20 bg-[#1a0d30]/75 p-4 shadow-lg backdrop-blur-xl"
                    >
                      <div className="flex items-center gap-3">
                        {av ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={av}
                            alt=""
                            width={38}
                            height={38}
                            className="h-9 w-9 shrink-0 rounded-full border border-purple-200/25 object-cover"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <strong className="block break-words text-sm text-white">
                            {dName}
                          </strong>
                          <small className="mapp-mono block break-all text-[11px] text-purple-200/70">
                            {uName ? `@${uName} · ` : ""}
                            {uid}
                          </small>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                          <span className="block text-[11px] text-purple-200/70">Ví MoonCoin</span>
                          <strong className="mapp-mono mt-0.5 block break-words text-sm text-white">
                            {walletVal}
                          </strong>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                          <span className="block text-[11px] text-purple-200/70">Ngân hàng</span>
                          <strong className="mapp-mono mt-0.5 block break-words text-sm text-white">
                            {bankVal}
                          </strong>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-purple-100/75">
                        <span>
                          Chuỗi:{" "}
                          <strong className="mapp-mono text-white">
                            {formatNumber(row.streak ?? row.daily_streak)}
                          </strong>
                        </span>
                        <span className="mapp-mono">
                          Cấp {levelVal} · {xpVal} XP
                        </span>
                      </div>

                      <button
                        type="button"
                        className="mapp-btn mapp-btn-ghost mt-3 w-full justify-center"
                        style={{ minBlockSize: 36, fontSize: 12.5 }}
                        onClick={() => setEditing(row)}
                      >
                        Chỉnh ví &amp; điểm
                      </button>
                    </article>
                  );
                }

                const partnerProfiles = Array.isArray(row.partner_profiles)
                  ? (row.partner_profiles as Array<Record<string, unknown> | null>)
                  : [];
                const rawPartners = Array.isArray(row.partners) ? row.partners.map(String) : [];
                const p1Name =
                  label(partnerProfiles[0]?.display_name) || rawPartners[0] || "—";
                const p2Name =
                  label(partnerProfiles[1]?.display_name) || rawPartners[1] || "—";

                return (
                  <article
                    key={`mob-c-${label(row.id)}`}
                    className="rounded-2xl border border-purple-300/20 bg-[#1a0d30]/75 p-4 shadow-lg backdrop-blur-xl"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-white">
                      <span>{p1Name}</span>
                      <Heart size={13} strokeWidth={1.5} className="text-purple-300" aria-hidden="true" />
                      <span>{p2Name}</span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl border border-white/10 bg-black/25 p-2">
                        <span className="block text-[11px] text-purple-200/70">Quỹ chung</span>
                        <strong className="mapp-mono text-white">{formatNumber(row.bank)} MC</strong>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-black/25 p-2">
                        <span className="block text-[11px] text-purple-200/70">Điểm gắn kết</span>
                        <strong className="mapp-mono text-white">
                          {formatNumber(row.love_points)}
                        </strong>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Full Table */}
            <div className="table-wrap hidden w-full overflow-x-auto md:block">
              <table>
                <thead>
                  {tab === "wallet" ? (
                    <tr>
                      <th>Thành viên</th>
                      <th>Ví</th>
                      <th>Ngân hàng</th>
                      <th>Tổng điểm</th>
                      <th>Streak</th>
                      <th>Cấp / XP</th>
                      <th />
                    </tr>
                  ) : (
                    <tr>
                      <th>Cặp đôi</th>
                      <th>Ngân hàng chung</th>
                      <th>Love points</th>
                      <th>Nhà</th>
                      <th>Ngày kết hôn</th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {rows(data.rows).map((row) => {
                    if (tab === "wallet") {
                      const uid = label(row.id);
                      const dName = label(row.display_name, `Thành viên #${uid.slice(-4)}`);
                      const uName = label(row.username, "");
                      const av = typeof row.avatar_url === "string" ? row.avatar_url : "";
                      const isInf = Boolean(row.infinite_balance);
                      return (
                        <tr key={uid}>
                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              {av ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={av}
                                  alt=""
                                  width={30}
                                  height={30}
                                  style={{ borderRadius: "50%", flexShrink: 0 }}
                                />
                              ) : null}
                              <div>
                                <strong style={{ display: "block", fontSize: 13 }}>
                                  {dName}
                                </strong>
                                <small className="muted mapp-mono" style={{ fontSize: 11 }}>
                                  {uName ? `@${uName} · ` : ""}
                                  {uid}
                                </small>
                              </div>
                            </div>
                          </td>
                          <td>
                            {isInf
                              ? "∞ Vô hạn"
                              : formatNumber(row.balance ?? row.wallet)}
                          </td>
                          <td>{formatNumber(row.bank)}</td>
                          <td>
                            {isInf
                              ? "∞ Vô hạn"
                              : formatNumber(total(row.balance ?? row.wallet, row.bank))}
                          </td>
                          <td>{formatNumber(row.streak ?? row.daily_streak)}</td>
                          <td>
                            {formatNumber(obj(row.levelData).level ?? row.level)} ·{" "}
                            {formatNumber(obj(row.levelData).xp ?? row.xp)} XP
                          </td>
                          <td>
                            <button
                              className="text-button"
                              onClick={() => setEditing(row)}
                            >
                              Chỉnh điểm
                            </button>
                          </td>
                        </tr>
                      );
                    }
                    const partnerProfiles = Array.isArray(row.partner_profiles)
                      ? (row.partner_profiles as Array<Record<string, unknown> | null>)
                      : [];
                    const rawPartners = Array.isArray(row.partners)
                      ? row.partners.map(String)
                      : [];
                    const p1Name =
                      label(partnerProfiles[0]?.display_name) || rawPartners[0] || "—";
                    const p2Name =
                      label(partnerProfiles[1]?.display_name) || rawPartners[1] || "—";
                    return (
                      <tr key={label(row.id)}>
                        <td>
                          <strong>{p1Name}</strong>
                          <Heart
                            size={13}
                            strokeWidth={1.5}
                            aria-hidden="true"
                            style={{
                              display: "inline",
                              verticalAlign: -2,
                              margin: "0 6px",
                              color: "#B8A9FF",
                            }}
                          />
                          <strong>{p2Name}</strong>
                        </td>
                        <td>{formatNumber(row.bank)}</td>
                        <td>{formatNumber(row.love_points)}</td>
                        <td>{formatNumber(row.tier)}</td>
                        <td>{formatTime(row.married_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              page={Number(data.page || 1)}
              total={Number(data.total || 0)}
              onChange={setPage}
            />
          </>
        ) : (
          <Empty>Không tìm thấy dữ liệu phù hợp.</Empty>
        )}
      </section>
      {editing && (
        <AdjustDialog
          guild={guild}
          user={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setMessage("Đã cập nhật và ghi nhật ký.");
            refresh();
          }}
        />
      )}
    </>
  );
}
