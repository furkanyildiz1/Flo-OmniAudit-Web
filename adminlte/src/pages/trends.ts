// src/pages/trends.ts
import { api } from "../lib/api";

export async function TrendsPage() {
  // sayfa ve modal HTML'i
  const shell = `
    <div class="card">
      <div class="card-header d-flex justify-content-between align-items-center">
        <h3 class="card-title">Trend Slotları</h3>
        <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#trendModal">Yeni Slot</button>
      </div>
      <div class="card-body">Yükleniyor...</div>
    </div>

    <div class="modal fade" id="trendModal" tabindex="-1">
      <div class="modal-dialog">
        <form class="modal-content" id="trendForm">
          <div class="modal-header"><h5 class="modal-title">Yeni Trend Slotu</h5></div>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label">Slot ID</label>
              <input class="form-control" name="slot_id" required placeholder="wk-1"/>
            </div>
            <div class="mb-2">
              <label class="form-label">Period</label>
              <select class="form-select" name="period" required>
                <option value="week">week</option>
                <option value="month">month</option>
              </select>
            </div>
            <div class="mb-2">
              <label class="form-label">Title</label>
              <input class="form-control" name="title" required maxlength="80"/>
            </div>
            <div class="mb-2">
              <label class="form-label">Banner URL</label>
              <input class="form-control" name="banner_url" type="url" required/>
            </div>
            <div class="mb-2">
              <label class="form-label">SKU List (virgülle)</label>
              <input class="form-control" name="sku_list" placeholder="1001, 1002, 1003"/>
            </div>
            <div class="mb-2">
              <label class="form-label">Priority</label>
              <input class="form-control" name="priority" type="number" min="0" max="100" value="10" required/>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" data-bs-dismiss="modal" type="button">İptal</button>
            <button class="btn btn-primary" type="submit" id="trendSaveBtn">Kaydet</button>
          </div>
        </form>
      </div>
    </div>
  `;

  // tabloyu ilk yükle
  queueMicrotask(async () => renderTable().catch(showError));

  // **global** submit delegasyonu – hep aktif kalsın
  // (HMR/yeniden render olsa bile çalışır)
  if (!(window as any).__trendSubmitBound) {
    document.addEventListener("submit", onSubmit, true);
    (window as any).__trendSubmitBound = true;
  }

  return shell;

  async function onSubmit(e: SubmitEvent) {
    const form = e.target as HTMLFormElement;
    if (!form || form.id !== "trendForm") return;
    e.preventDefault();

    const fd = new FormData(form);
    const payload = {
      slot_id: String(fd.get("slot_id") || "").trim(),
      period: String(fd.get("period") || "week"),
      title: String(fd.get("title") || "").trim(),
      banner_url: String(fd.get("banner_url") || "").trim(),
      sku_list: String(fd.get("sku_list") || "")
        .split(",").map(s=>s.trim()).filter(Boolean).map(Number),
      priority: Number(fd.get("priority") || 0),
      items: []
    };

    try {
      console.debug("[UI] submit -> /trends payload:", payload);
      await api.post("/trends", payload);      // <- burada gerçek POST
      // modal kapat
      (document.querySelector('#trendModal [data-bs-dismiss="modal"]') as HTMLButtonElement)?.click();
      form.reset();
      await renderTable();
    } catch (err:any) {
      alert("Kaydedilemedi: " + (err?.message || err));
    }
  }

  async function renderTable() {
    const data = await api.get("/trends");
    const rows = (data ?? []).map((s: any) => `
      <tr>
        <td>${s.slot_id}</td>
        <td><span class="badge bg-info">${s.period}</span></td>
        <td>${s.title}</td>
        <td>${s.banner_url}</td>
        <td>${(s.sku_list || []).length}</td>
        <td>${(s.items || []).length}</td>
        <td><button class="btn btn-outline-secondary btn-sm" disabled>Düzenle</button></td>
      </tr>`).join("");

    const table = `
      <div class="table-responsive">
        <table class="table table-sm align-middle">
          <thead><tr><th>Slot</th><th>Period</th><th>Başlık</th><th>Banner</th><th>SKU</th><th>Ürün Adedi</th><th></th></tr></thead>
          <tbody>${rows || `<tr><td colspan="7" class="text-muted">Kayıt yok</td></tr>`}</tbody>
        </table>
      </div>`;
    document.querySelector(".card-body")!.innerHTML = table;
  }

  function showError(err: any) {
    document.querySelector(".card-body")!.innerHTML =
      `<div class="alert alert-danger">Trend verisi alınamadı: ${err?.message || err}</div>`;
  }
}
