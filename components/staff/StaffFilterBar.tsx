"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { CalendarDays, Filter, Search, SlidersHorizontal, X } from "lucide-react";

// thanh lọc phiếu ở trang CV: đổi ô chọn là lọc luôn
// ô ngày và ô tìm thì bấm Enter hoặc nút Lọc (gõ ngày tới đâu lọc tới đó thì bị nhảy trang liên tục)
// dữ liệu và link tính sẵn ở server (app/chuyen-vien/page.tsx), ở đây chỉ hiện form

type Option = { id: string; label: string };
type Field = { name: string; label: string; all: string; options: Option[] };

export default function StaffFilterBar({
  values,
  fields,
  presets,
  today,
  clearHref,
  basePath = "/chuyen-vien",
}: {
  values: Record<string, string>;
  fields: Field[];
  presets: { label: string; href: string; active: boolean }[];
  today: string;
  clearHref: string | null;
  basePath?: string;
}) {
  const router = useRouter();
  const activeMore = fields.filter((f) => values[f.name]).length;

  function submit(form: HTMLFormElement) {
    const q = new URLSearchParams();
    new FormData(form).forEach((v, k) => {
      if (typeof v === "string" && v.trim()) q.set(k, v.trim());
    });
    const s = q.toString();
    router.push(`${basePath}${s ? `?${s}` : ""}`);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit(e.currentTarget);
  }

  return (
    <form
      className="staff-filterbar"
      action={basePath}
      method="get"
      onSubmit={onSubmit}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLSelectElement) submit(e.currentTarget);
      }}
    >
      <div className="sf-dates">
        <span className="sf-title">
          <CalendarDays size={16} aria-hidden="true" /> Khoảng thời gian
        </span>
        <div className="sf-presets">
          {presets.map((p) => (
            <Link key={p.label} href={p.href} className={`staff-filter ${p.active ? "is-active" : ""}`}>
              {p.label}
            </Link>
          ))}
        </div>
        <div className="sf-range">
          <label>
            Từ ngày
            <input type="date" name="tu" defaultValue={values.tu ?? ""} max={today} key={`tu-${values.tu}`} />
          </label>
          <label>
            Đến ngày
            <input type="date" name="den" defaultValue={values.den ?? ""} max={today} key={`den-${values.den}`} />
          </label>
          <label className="sf-search">
            Tìm
            <span className="sf-search-box">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                name="q"
                defaultValue={values.q ?? ""}
                key={`q-${values.q}`}
                placeholder="Liên lạc, biệt danh hoặc mã phiếu"
                maxLength={100}
              />
            </span>
          </label>
          <div className="sf-actions">
            <button type="submit" className="btn btn-primary btn-sm">
              <Filter size={16} aria-hidden="true" /> Lọc
            </button>
            {clearHref && (
              <Link href={clearHref} className="btn btn-outline btn-sm">
                <X size={16} aria-hidden="true" /> Xóa bộ lọc
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* mấy ô chọn gập lại cho gọn, đang chọn ô nào thì mở sẵn */}
      <details className="sf-more" open={activeMore > 0}>
        <summary>
          <SlidersHorizontal size={16} aria-hidden="true" /> Lọc thêm: mức độ, trạng thái, liên lạc, cấp học, chủ đề, sắp
          xếp{activeMore > 0 ? ` (${activeMore} đang chọn)` : ""}
        </summary>
        <div className="sf-grid">
          {fields.map((f) => (
            <label key={f.name}>
              {f.label}
              <select name={f.name} defaultValue={values[f.name] ?? ""} key={`${f.name}-${values[f.name]}`}>
                <option value="">{f.all}</option>
                {f.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </details>
    </form>
  );
}
