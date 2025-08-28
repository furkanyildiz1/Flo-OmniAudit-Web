// src/pages/dashboard.ts
import { api } from "../lib/api";

type Inventory = {
  id?: number;
  variant_id: number;
  location_id: string;
  on_hand: number;
  reserved: number;
  safety_stock: number;
  eta?: string | null;
  updated_at: string;
};

type Sale = {
  id?: number;
  variant_id: number;
  date: string; // yyyy-mm-dd
  qty: number;
};

type Promotion = {
  id?: number;
  type: "percent" | "amount" | "bundle";
  rule_json: any;
  start_at: string;
  end_at: string;
  segment: string;
};

export async function DashboardPage() {
  const shell = `
  <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-2">
    <h3 class="m-0">KPI Dashboard</h3>
    <div class="d-flex gap-2 align-items-center">
      <input class="form-control form-control-sm" id="days" type="number" min="7" value="14" style="width:100px" title="Satış ortalaması için gün sayısı"/>
      <button class="btn btn-sm btn-outline-secondary" id="refreshBtn">Yenile</button>
      <div class="btn-group ms-1">
        <button class="btn btn-sm btn-outline-secondary" id="exportCsv">Export CSV</button>
        <button class="btn btn-sm btn-outline-secondary" id="exportJson">Export JSON</button>
      </div>
    </div>
  </div>

  <div class="row" id="kpiRow">
    <div class="col-md-3 col-6">
      <div class="small-box bg-success">
        <div class="inner"><h3 id="kpi-osa">-</h3><p>OSA (%)</p></div>
        <div class="icon"><i class="fas fa-check-circle"></i></div>
      </div>
    </div>
    <div class="col-md-3 col-6">
      <div class="small-box bg-danger">
        <div class="inner"><h3 id="kpi-oos">-</h3><p>OOS (adet)</p></div>
        <div class="icon"><i class="fas fa-times-circle"></i></div>
      </div>
    </div>
    <div class="col-md-3 col-6">
      <div class="small-box bg-info">
        <div class="inner"><h3 id="kpi-turnover">-</h3><p>Stok Devir</p></div>
        <div class="icon"><i class="fas fa-sync-alt"></i></div>
      </div>
    </div>
    <div class="col-md-3 col-6">
      <div class="small-box bg-warning">
        <div class="inner"><h3 id="kpi-roi">-</h3><p>Kampanya ROI</p></div>
        <div class="icon"><i class="fas fa-bullseye"></i></div>
      </div>
    </div>
  </div>

  <div class="row g-3">
    <div class="col-lg-7">
      <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <span>OOS Heatmap (Lokasyon Bazlı)</span>
          <small class="text-muted">on_hand = 0 olan SKU sayısı</small>
        </div>
        <div class="card-body" id="heatmap">Yükleniyor...</div>
      </div>
    </div>
    <div class="col-lg-5">
      <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <span>Top 5 Variant (Satış)</span>
          <small class="text-muted">son N gün</small>
        </div>
        <div class="card-body" id="topVariants">Yükleniyor...</div>
      </div>
      <div class="card mt-3">
        <div class="card-header">Aktif Kampanyalar (özet)</div>
        <div class="card-body" id="promoSummary">Yükleniyor...</div>
      </div>
    </div>
  </div>
  `;

  setTimeout(() => {
    bindActions();
    render().catch(showError);
  }, 0);

  return shell;

  // ---------- actions ----------
  function bindActions() {
    document.getElementById("refreshBtn")?.addEventListener("click", () => {
      render().catch(showError);
    });
  }

  // ---------- render ----------
  async function render() {
    const nDays = Math.max(7, Number((document.getElementById("days") as HTMLInputElement)?.value || 14));
    const [inv, sales, promotions] = await Promise.all([
      api.get("/inventory") as Promise<Inventory[]>,
      api.get("/sales") as Promise<Sale[]>,
      api.get("/promotions") as Promise<Promotion[]>
    ]);

    // KPI: OSA / OOS
    const osa = calcOSA(inv);
    const oos = calcOOS(inv);
    setText("kpi-osa", osa.toFixed(1));
    setText("kpi-oos", String(oos));

    // KPI: Turnover (basit)
    const turnover = calcTurnover(inv, sales, nDays);
    setText("kpi-turnover", isFinite(turnover) ? turnover.toFixed(2) : "-");

    // KPI: ROI (mock)
    const roi = calcMockROI(promotions, sales, nDays);
    setText("kpi-roi", `${roi.toFixed(1)}%`);

    // Heatmap & Top 5
    (document.getElementById("heatmap")!).innerHTML = drawHeatmap(inv);
    (document.getElementById("topVariants")!).innerHTML = drawTopVariants(sales, nDays);

    // Promo özet
    (document.getElementById("promoSummary")!).innerHTML = drawPromoSummary(promotions);

    // Export butonlarını KPI verisiyle bağla
    const exportPayload = {
      generated_at: new Date().toISOString(),
      days: nDays,
      osa,
      oos,
      turnover,
      roi,
      heatmap: heatmapData(inv),
      top_variants: topVariantsData(sales, nDays),
      active_promotions: activePromos(promotions)
    };
    bindExport(exportPayload);
  }

  // ---------- KPI helpers ----------
  function calcOSA(inv: Inventory[]): number {
    const skuAll = new Set(inv.map(x => x.variant_id));
    const skuAvail = new Set(inv.filter(x => x.on_hand > 0).map(x => x.variant_id));
    if (skuAll.size === 0) return 0;
    return (skuAvail.size / skuAll.size) * 100;
  }
  function calcOOS(inv: Inventory[]): number {
    return inv.filter(x => x.on_hand === 0).length;
  }
  function calcTurnover(inv: Inventory[], sales: Sale[], nDays: number): number {
    const cut = cutoffDate(nDays);
    const salesN = sales.filter(s => s.date >= cut);
    const totalSales = salesN.reduce((sum, s) => sum + Number(s.qty || 0), 0);
    const skuAll = new Set(inv.map(x => x.variant_id));
    const avgStockPerSku = skuAll.size
      ? inv.reduce((sum, x) => sum + Number(x.on_hand || 0), 0) / skuAll.size
      : 0;
    if (avgStockPerSku <= 0) return Infinity;
    return totalSales / avgStockPerSku;
  }
  function calcMockROI(promotions: Promotion[], sales: Sale[], nDays: number): number {
    const cut = cutoffDate(nDays);
    const activePromos = promotions.filter(p => p.start_at <= today() && p.end_at >= today());
    const promoFactor = Math.max(1, activePromos.length);
    const salesN = sales.filter(s => s.date >= cut).reduce((a, b) => a + (b.qty || 0), 0);
    const revenue = salesN * 100 * promoFactor; // mock
    const cost = salesN * 80;                   // mock
    if (cost === 0) return 0;
    return ((revenue - cost) / cost) * 100;
  }

  // ---------- widgets / data ----------
  function heatmapData(inv: Inventory[]) {
    const map = new Map<string, number>();
    inv.forEach(x => { if (x.on_hand === 0) map.set(x.location_id, (map.get(x.location_id) || 0) + 1); });
    return Array.from(map.entries()).map(([location_id, oos_count]) => ({ location_id, oos_count }))
                                      .sort((a,b)=> b.oos_count - a.oos_count);
  }
  function drawHeatmap(inv: Inventory[]) {
    const rows = heatmapData(inv);
    if (!rows.length) return `<div class="alert alert-success m-0">Tüm lokasyonlarda stok mevcut 🎉</div>`;
    return `
      <table class="table table-sm align-middle">
        <thead><tr><th>Lokasyon</th><th class="text-end">OOS SKU</th></tr></thead>
        <tbody>
          ${rows.map(r=>`<tr><td>${r.location_id}</td><td class="text-end">${r.oos_count}</td></tr>`).join("")}
        </tbody>
      </table>`;
  }

  function topVariantsData(sales: Sale[], nDays: number) {
    const cut = cutoffDate(nDays);
    const salesN = sales.filter(s => s.date >= cut);
    const agg: Record<string, number> = {};
    salesN.forEach(s => { agg[s.variant_id] = (agg[s.variant_id] || 0) + Number(s.qty || 0); });
    return Object.entries(agg).map(([variant_id, qty]) => ({ variant_id: Number(variant_id), qty }))
                              .sort((a,b)=> b.qty - a.qty).slice(0,5);
  }
  function drawTopVariants(sales: Sale[], nDays: number) {
    const top = topVariantsData(sales, nDays);
    if (!top.length) return `<div class="alert alert-info m-0">Veri yok.</div>`;
    return `
      <table class="table table-sm align-middle">
        <thead><tr><th>Variant</th><th class="text-end">Satış (N gün)</th></tr></thead>
        <tbody>
          ${top.map(r=>`<tr><td><code>${r.variant_id}</code></td><td class="text-end">${r.qty}</td></tr>`).join("")}
        </tbody>
      </table>`;
  }

  function activePromos(promos: Promotion[]) {
    const todayStr = today();
    return promos.filter(p => p.start_at <= todayStr && p.end_at >= todayStr)
                 .map(p => ({
                   id: p.id, type: p.type, segment: p.segment,
                   category: p.rule_json?.category ?? null,
                   start_at: p.start_at, end_at: p.end_at
                 }));
  }
  function drawPromoSummary(promos: Promotion[]) {
    const act = activePromos(promos);
    if (!act.length) return `<div class="text-muted">Aktif kampanya yok.</div>`;
    const pill = (t:string)=> `<span class="badge bg-secondary text-uppercase">${t}</span>`;
    return `
      <div class="d-flex flex-column gap-2">
        <div><strong>Aktif</strong> <span class="badge bg-success">${act.length}</span></div>
        ${act.slice(0,5).map(p=>`
          <div class="d-flex justify-content-between small border-bottom py-1">
            <span>${pill(String(p.type))} ${p.segment} ${p.category ?? "-"}</span>
            <span>${p.start_at} → ${p.end_at}</span>
          </div>`).join("")}
      </div>`;
  }

  // ---------- export helpers ----------
  function bindExport(payload: any) {
    document.getElementById("exportCsv")?.addEventListener("click", () => {
      const csv = toCSV(payload);
      downloadFile(`kpis_${dateSlug()}.csv`, csv, "text/csv");
    });
    document.getElementById("exportJson")?.addEventListener("click", () => {
      downloadFile(`kpis_${dateSlug()}.json`, JSON.stringify(payload, null, 2), "application/json");
    });
  }

  // düz CSV (tek satır + nested objeleri JSON-string yapar)
  function toCSV(obj: any): string {
    const flat: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      flat[k] = (typeof v === "object") ? JSON.stringify(v) : String(v ?? "");
    }
    const headers = Object.keys(flat);
    const values = headers.map(h => String(flat[h]).replaceAll('"','""'));
    return headers.join(",") + "\n" + values.map(v => v.includes(",")||v.includes("\n")?`"${v}"`:v).join(",");
  }
  function downloadFile(name: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  }
  function dateSlug() {
    return new Date().toISOString().replace(/[:.]/g,"-");
  }

  // ---------- utils ----------
  function cutoffDate(nDays: number): string {
    const d = new Date(); d.setDate(d.getDate() - nDays);
    return d.toISOString().slice(0,10);
  }
  function today(): string { return new Date().toISOString().slice(0,10); }
  function setText(id: string, v: string) { const el = document.getElementById(id); if (el) el.textContent = v; }
  function showError(err:any) {
    const body = document.querySelector(".card-body");
    if (body) body.innerHTML = `<div class="alert alert-danger m-0">Dashboard yüklenemedi: ${err?.message || err}</div>`;
  }
}
