// src/pages/forecast.ts
import { api } from "../lib/api";

type Inventory = {
  id?: number;
  variant_id: number;
  location_id: string;
  on_hand: number;
  reserved: number;
  safety_stock: number;
  eta?: string | null;          // yyyy-mm-dd
  updated_at: string;
};

type Sale = {
  id?: number;
  variant_id: number;
  date: string; // yyyy-mm-dd
  qty: number;
};

type Row = {
  variant_id: number;
  location_id: string;
  on_hand: number;
  reserved: number;
  net_available: number;
  safety_stock: number;
  lead_time_days: number;
  avg_dly_7: number;
  avg_dly_14: number;
  demand_lead: number;
  suggested_qty: number;
};

export async function ForecastPage() {
  const shell = `
  <div class="card">
    <div class="card-header d-flex flex-wrap gap-2 align-items-center">
      <h3 class="card-title me-auto">Forecast & Replenishment</h3>
      <div class="input-group w-auto">
        <input class="form-control form-control-sm" placeholder="Variant ID filtre..." id="vFilter"/>
        <button class="btn btn-outline-secondary btn-sm" id="applyFilter">Uygula</button>
      </div>
      <button class="btn btn-outline-success btn-sm" id="bulkCreate">Önerilenleri Oluştur (mock)</button>
    </div>
    <div class="card-body">Yükleniyor...</div>
  </div>

  <!-- Öneri oluştu bildirimi -->
  <div class="toast align-items-center text-bg-success border-0 position-fixed bottom-0 end-0 m-3" id="okToast" role="alert" aria-live="assertive" aria-atomic="true" style="z-index:1080">
    <div class="d-flex">
      <div class="toast-body">Öneriler oluşturuldu (mock) ✔</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Kapat"></button>
    </div>
  </div>
  `;

  setTimeout(() => {
    render().catch(showError);
    bindFilter();
    bindBulk();
  }, 0);

  return shell;

  // ---- data access ----
  async function getInventory(): Promise<Inventory[]> {
    return await api.get("/inventory");
  }
  async function getSales(): Promise<Sale[]> {
    // Son 30 gün satışlarına bakacağız (json-server tarafı tümünü döner; filtreyi frontend yapıyoruz)
    return await api.get("/sales");
  }

  // ---- render ----
  async function render() {
    const [inv, sales] = await Promise.all([getInventory(), getSales()]);
    const filterVal = (document.getElementById("vFilter") as HTMLInputElement)?.value?.trim();

    const rows = buildForecast(inv, sales, filterVal ? Number(filterVal) : undefined);
    document.querySelector(".card-body")!.innerHTML = drawTable(rows);
    bindQuickActions();
  }

  function drawTable(rows: Row[]) {
    if (!rows.length) return `<div class="alert alert-info">Kayıt bulunamadı.</div>`;
    return `
    <div class="table-responsive">
      <table class="table table-sm align-middle">
        <thead>
          <tr>
            <th>Variant</th><th>Lokasyon</th>
            <th class="text-end">On Hand</th><th class="text-end">Reserved</th><th class="text-end">Net</th>
            <th class="text-end">Safety</th><th class="text-end">Lead(d)</th>
            <th class="text-end">Avg7</th><th class="text-end">Avg14</th><th class="text-end">Lead Demand</th>
            <th class="text-end">Öneri</th><th class="text-end">İşlem</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td><code>${r.variant_id}</code></td>
              <td>${r.location_id}</td>
              <td class="text-end">${r.on_hand}</td>
              <td class="text-end">${r.reserved}</td>
              <td class="text-end">${r.net_available}</td>
              <td class="text-end">${r.safety_stock}</td>
              <td class="text-end">${r.lead_time_days}</td>
              <td class="text-end">${r.avg_dly_7.toFixed(2)}</td>
              <td class="text-end">${r.avg_dly_14.toFixed(2)}</td>
              <td class="text-end">${r.demand_lead.toFixed(2)}</td>
              <td class="text-end fw-bold">${r.suggested_qty}</td>
              <td class="text-end">
                <button class="btn btn-outline-primary btn-sm" data-action="create-repl" data-vid="${r.variant_id}" data-loc="${r.location_id}" data-qty="${r.suggested_qty}" ${r.suggested_qty<=0 ? "disabled":""}>Oluştur</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>`;
  }

  // ---- logic ----
  function buildForecast(inv: Inventory[], sales: Sale[], filterVariant?: number): Row[] {
    const byVariantLoc = inv
      .filter(x => (filterVariant ? x.variant_id === filterVariant : true))
      .map(x => {
        const lastDays = sales.filter(s => s.variant_id === x.variant_id);
        const avg7  = movingAvg(lastDays, 7);
        const avg14 = movingAvg(lastDays, 14);

        const leadDays = calcLeadDays(x.eta);
        const net = x.on_hand - x.reserved;

        // Talep = ortalamanın büyük olanını kullan (stabil değilse biraz daha ihtiyatlı)
        const baseAvg = Math.max(avg7, avg14);
        const demandLead = baseAvg * leadDays;

        // Öneri formülü: safety + lead_demand - net
        let suggested = Math.ceil(x.safety_stock + demandLead - net);
        if (suggested < 0) suggested = 0;

        const row: Row = {
          variant_id: x.variant_id,
          location_id: x.location_id,
          on_hand: x.on_hand,
          reserved: x.reserved,
          net_available: net,
          safety_stock: x.safety_stock,
          lead_time_days: leadDays,
          avg_dly_7: avg7,
          avg_dly_14: avg14,
          demand_lead: demandLead,
          suggested_qty: suggested
        };
        return row;
      });

    // Önce stok yetersiz olanları göster (yüksek öneri üstte)
    return byVariantLoc.sort((a, b) => b.suggested_qty - a.suggested_qty);
  }

  function movingAvg(list: Sale[], days: number): number {
    // Son <days> günün toplamını gün sayısına bölelim.
    // Basitlik için listeden son <days> kaydı alıyoruz (gerçek hayatta tarihe göre filtrelemek gerekir).
    const recent = [...list].sort((a,b)=> a.date.localeCompare(b.date)).slice(-days);
    if (!recent.length) return 0;
    const total = recent.reduce((sum, s) => sum + Number(s.qty || 0), 0);
    return total / days;
  }

  function calcLeadDays(eta?: string | null): number {
    if (!eta) return 7; // default lead-time: 7 gün
    const today = new Date();
    const et = new Date(eta + (eta.length === 10 ? "T00:00:00Z" : ""));
    const diffMs = et.getTime() - today.getTime();
    const days = Math.ceil(diffMs / (1000*60*60*24));
    return isFinite(days) && days > 0 ? days : 7;
  }

  // ---- actions ----
  function bindFilter() {
    const btn = document.getElementById("applyFilter") as HTMLButtonElement;
    const input = document.getElementById("vFilter") as HTMLInputElement;
    const run = () => render().catch(showError);
    btn?.addEventListener("click", run);
    input?.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  }

  function bindQuickActions() {
    document.querySelectorAll("[data-action='create-repl']").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        const el = e.currentTarget as HTMLElement;
        const variant_id = Number(el.getAttribute("data-vid"));
        const location_id = String(el.getAttribute("data-loc"));
        const qty = Number(el.getAttribute("data-qty"));
        if (!qty) return;

        // MOCK: öneriyi "orders" tablosuna pending transfer gibi düşelim
        await api.post("/orders", {
          order_id: `REPL-${variant_id}-${Date.now()}`,
          variant_id,
          qty,
          allocated_location: location_id,
          status: "replenishment",
          created_at: new Date().toISOString()
        });

        // küçük toast bildirimi
        // @ts-ignore
        const t = new (window as any).bootstrap.Toast(document.getElementById("okToast"));
        t.show();
      });
    });
  }

  function bindBulk() {
    const btn = document.getElementById("bulkCreate") as HTMLButtonElement;
    btn?.addEventListener("click", async () => {
      // Tablo üzerindeki tüm "öneri > 0" butonlarına basıyormuş gibi davran
      const targets = Array.from(document.querySelectorAll("[data-action='create-repl']"))
        .map(el => el as HTMLElement)
        .filter(el => Number(el.getAttribute("data-qty")||0) > 0);

      for (const el of targets) {
        el.click();
      }

      // @ts-ignore
      const t = new (window as any).bootstrap.Toast(document.getElementById("okToast"));
      t.show();
    });
  }

  // ---- error ----
  function showError(err:any) {
    document.querySelector(".card-body")!.innerHTML =
      `<div class="alert alert-danger">Forecast hesaplanamadı: ${err?.message || err}</div>`;
  }
}
