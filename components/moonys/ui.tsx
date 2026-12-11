"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type Row = Record<string, unknown>;
export function obj(value: unknown): Row { return value && typeof value === "object" && !Array.isArray(value) ? value as Row : {}; }
export function rows(value: unknown): Row[] { return Array.isArray(value) ? value.map(obj) : []; }
export function label(value: unknown, fallback = "—"): string {
  if (typeof value === "string") return value || fallback;
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  if (typeof value === "boolean") return value ? "Bật" : "Tắt";
  return fallback;
}
export function formatNumber(value: unknown): string {
  try { return new Intl.NumberFormat("vi-VN").format(BigInt(label(value, "0"))); }
  catch { return label(value, "0"); }
}
export function formatTime(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  let date: Date;
  if (typeof value === "number") date = new Date(value < 1e12 ? value * 1000 : value);
  else if (typeof value === "string" && /^\d+$/.test(value)) { const num = Number(value); date = new Date(num < 1e12 ? num * 1000 : num); }
  else date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }).format(date);
}

export async function api(path: string, options?: RequestInit): Promise<Row> {
  const response = await fetch(`/moonys/api/dashboard/${path}`, { cache: "no-store", ...options, headers: { ...(options?.body ? { "Content-Type": "application/json" } : {}), ...options?.headers } });
  let data: Row;
  try { data = obj(await response.json()); } catch { throw new Error("Máy chủ trả về dữ liệu không hợp lệ."); }
  if (!response.ok) throw new Error(label(data.error, "Không thể hoàn tất yêu cầu."));
  return data;
}

const clientSwrCache = new Map<string, { data: Row; expiresAt: number }>();
const clientInFlight = new Map<string, Promise<Row>>();
const CLIENT_SWR_TTL_MS = 15_000;

export function useData(path: string | null) {
  const [result, setResult] = useState<{ key: string; data: Row; error: string }>(() => {
    if (path) {
      const hit = clientSwrCache.get(path);
      if (hit) return { key: `${path}::0`, data: hit.data, error: "" };
    }
    return { key: "", data: {}, error: "" };
  });
  const [revision, setRevision] = useState(0);
  const key = path ? `${path}::${revision}` : "";
  useEffect(() => {
    if (!path) return;
    let alive = true;
    const now = Date.now();
    const cached = revision === 0 ? clientSwrCache.get(path) : undefined;
    if (cached && cached.expiresAt > now) {
      setResult({ key, data: cached.data, error: "" });
      return;
    }
    if (cached) {
      setResult({ key, data: cached.data, error: "" });
    }

    let req = clientInFlight.get(path);
    if (!req) {
      req = api(path).finally(() => {
        clientInFlight.delete(path);
      });
      clientInFlight.set(path, req);
    }

    req
      .then((data) => {
        clientSwrCache.set(path, { data, expiresAt: Date.now() + CLIENT_SWR_TTL_MS });
        if (alive) setResult({ key, data, error: "" });
      })
      .catch((err) => {
        if (alive && !cached) {
          setResult({
            key,
            data: {},
            error: err instanceof Error ? err.message : "Không thể tải dữ liệu.",
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [path, key, revision]);
  return {
    data: result.key === key ? result.data : (path ? clientSwrCache.get(path)?.data ?? {} : {}),
    loading: Boolean(key) && result.key !== key && !(path && clientSwrCache.has(path)),
    error: result.key === key ? result.error : "",
    refresh: () => {
      if (path) clientSwrCache.delete(path);
      setRevision((current) => current + 1);
    },
  };
}

export function Notice({ message, error = false }: { message: string; error?: boolean }) {
  return message ? <p className={error ? "notice error" : "notice success"} role="status">{message}</p> : null;
}
export function Loading() { return <div className="loading" role="status">Đang tải dữ liệu…</div>; }
export function Empty({ children = "Chưa có dữ liệu." }: { children?: ReactNode }) { return <p className="empty">{children}</p>; }
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" }) { return <span className={`badge badge-${tone}`}>{children}</span>; }
export function statusTone(value: string): "neutral" | "good" | "warn" | "bad" {
  if (["open", "approved", "active", "sent"].includes(value)) return "good";
  if (["pending", "queued", "processing"].includes(value)) return "warn";
  if (["rejected", "cancelled", "deleted", "failed"].includes(value)) return "bad";
  return "neutral";
}
export function statusLabel(value: string): string {
  return ({ open: "Đang mở", closed: "Đã đóng", deleted: "Đã xóa", pending: "Chờ duyệt", approved: "Đã đăng", rejected: "Từ chối", active: "Đang diễn ra", ended: "Đã kết thúc", cancelled: "Đã hủy", queued: "Đang chờ", processing: "Đang xử lý", done: "Hoàn tất", failed: "Không thành công" } as Record<string, string>)[value] || value || "—";
}
export function Pager({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / 20));
  return (
    <div className="pager">
      <span className="mapp-mono">Trang {page} / {pages} · {total} mục</span>
      <div>
        <button className="outline inline-flex items-center gap-1.5" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Trước
        </button>
        <button className="outline inline-flex items-center gap-1.5" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Tiếp
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="modal-head">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" aria-label="Đóng" onClick={onClose}>
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
