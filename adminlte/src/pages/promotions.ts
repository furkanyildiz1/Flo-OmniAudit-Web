import { api } from "../lib/api";

type Promotion = {
  id?: number;
  promo_id?: number;
  type: "percent" | "amount" | "bundle";
  rule_json: any;
  start_at: string;
  end_at: string;
  segment: string;
};

export async function PromotionsPage() {
  const shell = `
  <div class="card">
    <div class="card-header d-flex justify-content-between align-items-center">
      <h3 class="card-title">Kampanya Kuralları</h3>
      <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#promoModal">Yeni Kural</button>
    </div>
    <div class="card-body">Yükleniyor...</div>
  </div>

  <div class="modal fade" id="promoModal" tabindex="-1" aria-labelledby="promoModalTitle">
    <div class="modal-dialog modal-lg">
      <!-- action="javascript:void(0);" ekleyerek tarayıcının default GET davranışını engelliyoruz -->
      <form class="modal-content" id="promoForm" aria-labelledby="promoModalTitle" action="javascript:void(0);">
        <div class="modal-header"><h5 class="modal-title" id="promoModalTitle">Kampanya</h5></div>
        <div class="modal-body">
          <input type="hidden" id="id" name="id" />
          <div class="row g-3">
            <div class="col-md-4">
              <label class="form-label" for="type">Tür</label>
              <select class="form-select" id="type" name="type" required>
                <option value="percent">percent</option>
                <option value="amount">amount</option>
                <option value="bundle">bundle</option>
              </select>
            </div>
            <div class="col-md-4">
              <label class="form-label" for="segment">Segment</label>
              <input class="form-control" id="segment" name="segment" required placeholder="ALL veya VIP" />
            </div>
            <div class="col-md-4">
              <label class="form-label" for="category">Kategori</label>
              <input class="form-control" id="category" name="category" placeholder="örn: sneaker" />
            </div>
            <div class="col-md-6">
              <label class="form-label" for="start_at">Başlangıç</label>
              <input class="form-control" id="start_at" name="start_at" type="date" required />
            </div>
            <div class="col-md-6">
              <label class="form-label" for="end_at">Bitiş</label>
              <input class="form-control" id="end_at" name="end_at" type="date" required />
            </div>
            <div class="col-12">
              <label class="form-label" for="rule_json">Kural (JSON)</label>
              <textarea class="form-control" id="rule_json" name="rule_json" rows="4"
                placeholder='{"discount":20,"min_basket":500}'></textarea>
              <div class="form-text">Boş bırakırsan, türe göre otomatik doldurulur.</div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-bs-dismiss="modal" type="button">İptal</button>
          <button class="btn btn-primary" type="submit">Kaydet</button>
        </div>
      </form>
    </div>
  </div>
  `;

  setTimeout(() => {
    renderTable().catch(showError);
    bindForm();
    bindRowActions();
  }, 0);

  return shell;

  // ------- helpers --------
  async function list(): Promise<Promotion[]> {
    return await api.get("/promotions");
  }

  async function renderTable() {
    const rows = await list();
    document.querySelector(".card-body")!.innerHTML = draw(rows);
  }

  function draw(rows: Promotion[]) {
    return `
    <div class="table-responsive">
      <table class="table table-sm align-middle">
        <thead><tr>
          <th>#</th><th>Tür</th><th>Segment</th><th>Kategori</th><th>Tarih</th><th>Kural</th><th class="text-end">İşlem</th>
        </tr></thead>
        <tbody>
          ${rows.map((r, i) => `
            <tr>
              <td>${r.id ?? i+1}</td>
              <td><span class="badge bg-info">${r.type}</span></td>
              <td>${r.segment}</td>
              <td>${r.rule_json?.category ?? "-"}</td>
              <td><small>${r.start_at} → ${r.end_at}</small></td>
              <td><code class="small">${short(JSON.stringify(r.rule_json))}</code></td>
              <td class="text-end">
                <button class="btn btn-outline-secondary btn-sm" data-action="edit" data-id="${r.id}">Düzenle</button>
                <button class="btn btn-outline-danger btn-sm ms-1" data-action="del" data-id="${r.id}">Sil</button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
  }

  // ---------- form binder ----------
  function bindForm() {
    const form = document.getElementById("promoForm") as HTMLFormElement;
    if (!form) {
      console.error("promoForm bulunamadı!");
      return;
    }

    form.onsubmit = async (e) => {
      e.preventDefault();
      console.debug("[UI] promoForm submit triggered");

      const fd = new FormData(form);
      const id = Number(fd.get("id") || 0) || undefined;
      const type = String(fd.get("type") || "percent") as Promotion["type"];
      const segment = String(fd.get("segment") || "ALL").trim();
      const category = String(fd.get("category") || "").trim();
      const start_at = String(fd.get("start_at") || "");
      const end_at = String(fd.get("end_at") || "");

      // rule_json
      let rule_json: any;
      const ruleText = String(fd.get("rule_json") || "").trim();
      if (ruleText) {
        try { rule_json = JSON.parse(ruleText); }
        catch { return alert("Kural JSON geçersiz."); }
      } else {
        rule_json =
          type === "percent" ? { category, discount: 20 }
        : type === "amount"  ? { category, amount: 100 }
        : { category, bundle: [{ buy: 2, get: 1 }] };
      }

      if (!isValidRange(start_at, end_at)) {
        return alert("Tarih aralığı geçersiz (bitiş < başlangıç olamaz).");
      }

      const payload: Promotion = { type, segment, rule_json, start_at, end_at };
      console.debug("[UI] payload", payload);

      try {
        if (id) {
          await api.put(`/promotions/${id}`, payload);
        } else {
          await api.post("/promotions", payload);
        }
        (document.querySelector('#promoModal [data-bs-dismiss="modal"]') as HTMLButtonElement)?.click();
        form.reset();
        await renderTable();
      } catch (err:any) {
        console.error("[UI] api error", err);
        alert("Kaydedilemedi: " + (err?.message || err));
      }
    };
  }

  // ---------- row actions ----------
  function bindRowActions() {
    document.addEventListener("click", async (e) => {
      const btn = e.target as HTMLElement;
      const action = btn?.getAttribute?.("data-action");
      const idAttr = btn?.getAttribute?.("data-id");
      if (!action || !idAttr) return;
      const id = Number(idAttr);

      if (action === "del") {
        if (!confirm("Silinsin mi?")) return;
        await api.del(`/promotions/${id}`);
        await renderTable();
      }

      if (action === "edit") {
        const rows = await list();
        const p = rows.find(x => x.id === id);
        if (!p) return;
        (document.getElementById("id") as HTMLInputElement).value = String(p.id || "");
        (document.getElementById("type") as HTMLSelectElement).value = p.type;
        (document.getElementById("segment") as HTMLInputElement).value = p.segment;
        (document.getElementById("category") as HTMLInputElement).value = p.rule_json?.category ?? "";
        (document.getElementById("start_at") as HTMLInputElement).value = p.start_at;
        (document.getElementById("end_at") as HTMLInputElement).value = p.end_at;
        (document.getElementById("rule_json") as HTMLTextAreaElement).value = JSON.stringify(p.rule_json, null, 2);

        // @ts-ignore bootstrap global
        const modal = new (window as any).bootstrap.Modal(document.getElementById("promoModal"));
        modal.show();
      }
    });
  }

  // ---------- utils ----------
  function isValidRange(s: string, e: string) {
    return !!s && !!e && new Date(s) <= new Date(e);
  }
  function short(s: string, max = 60) {
    return s.length > max ? s.slice(0, max) + "…" : s;
  }
  function showError(err:any) {
    document.querySelector(".card-body")!.innerHTML =
      `<div class="alert alert-danger">Kampanya listesi alınamadı: ${err?.message || err}</div>`;
  }
}
