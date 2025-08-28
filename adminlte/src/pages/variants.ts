// src/pages/variants.ts
import { api } from "../lib/api";

type Variant = {
  id?: number;
  sku: string;
  product_id: number;
  price: number;
  vat: number;
  active: boolean;
  on_hand?: number;
  reserved?: number;
};

export async function VariantsPage() {
  const shell = `
  <div class="card">
    <div class="card-header d-flex flex-wrap gap-2 align-items-center">
      <h3 class="card-title me-auto">Variantlar</h3>
      <div class="input-group w-auto">
        <input class="form-control form-control-sm" placeholder="SKU ara..." id="vSearch" />
        <button class="btn btn-outline-secondary btn-sm" id="vSearchBtn">Ara</button>
      </div>
      <button class="btn btn-outline-primary btn-sm" data-bs-toggle="modal" data-bs-target="#vModal">Yeni Variant</button>
      <button class="btn btn-outline-success btn-sm" data-bs-toggle="modal" data-bs-target="#csvModal">CSV İçe Aktar</button>
    </div>
    <div class="card-body">Yükleniyor...</div>
  </div>

  <!-- Create/Edit Modal -->
  <div class="modal fade" id="vModal" tabindex="-1" aria-labelledby="vModalTitle">
    <div class="modal-dialog">
      <form class="modal-content" id="vForm" action="javascript:void(0);">
        <div class="modal-header"><h5 class="modal-title" id="vModalTitle">Yeni Variant</h5></div>
        <div class="modal-body">
          <input type="hidden" id="id" name="id" />
          <div class="mb-2">
            <label class="form-label" for="sku">SKU</label>
            <input class="form-control" id="sku" name="sku" required placeholder="1001-RED-42" />
          </div>
          <div class="mb-2">
            <label class="form-label" for="product_id">Product ID</label>
            <input class="form-control" id="product_id" name="product_id" type="number" required value="1" />
          </div>
          <div class="row g-2">
            <div class="col-6">
              <label class="form-label" for="price">Fiyat</label>
              <input class="form-control" id="price" name="price" type="number" step="0.01" min="0" required />
            </div>
            <div class="col-6">
              <label class="form-label" for="vat">KDV (%)</label>
              <input class="form-control" id="vat" name="vat" type="number" step="1" min="0" value="20" required />
            </div>
          </div>
          <div class="form-check mt-2">
            <input class="form-check-input" type="checkbox" id="active" name="active" checked />
            <label class="form-check-label" for="active">Aktif</label>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-bs-dismiss="modal" type="button">İptal</button>
          <button class="btn btn-primary" type="submit">Kaydet</button>
        </div>
      </form>
    </div>
  </div>

  <!-- CSV Import Modal -->
  <div class="modal fade" id="csvModal" tabindex="-1" aria-labelledby="csvModalTitle">
    <div class="modal-dialog">
      <form class="modal-content" id="csvForm" action="javascript:void(0);">
        <div class="modal-header"><h5 class="modal-title" id="csvModalTitle">CSV İçe Aktar</h5></div>
        <div class="modal-body">
          <p class="small text-muted mb-2">Başlık satırı gerekli: <code>sku,product_id,price,vat,active</code></p>
          <input type="file" class="form-control" id="csvFile" accept=".csv,text/csv" required/>
          <div class="progress mt-3 d-none" id="csvProgWrap" aria-hidden="true">
            <div class="progress-bar" id="csvProg" role="progressbar" style="width:0%">0%</div>
          </div>
          <pre class="small mt-2" id="csvLog"></pre>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-bs-dismiss="modal" type="button">Kapat</button>
          <button class="btn btn-success" type="submit">İçe Aktar</button>
        </div>
      </form>
    </div>
  </div>
  `;

  setTimeout(() => {
    renderTable().catch(showError);
    bindSearch();
    bindForm();
    bindRowActions();
    bindCsv();
  }, 0);

  return shell;

  // ------- list & render -------
  async function list(query?: string): Promise<Variant[]> {
    const q = query ? `?sku_like=${encodeURIComponent(query)}` : "";
    return await api.get(`/variants${q}`);
  }

  async function renderTable(query?: string) {
    const rows = await list(query);
    document.querySelector(".card-body")!.innerHTML = draw(rows);
  }

  function draw(rows: Variant[]) {
    return `
    <div class="table-responsive">
      <table class="table table-sm align-middle">
        <thead><tr>
          <th>#</th><th>SKU</th><th>Ürün</th><th>Fiyat</th><th>KDV</th>
          <th>Stok</th><th>Aktif</th><th class="text-end">İşlem</th>
        </tr></thead>
        <tbody>
          ${rows.map((v, i) => `
            <tr>
              <td>${v.id ?? i+1}</td>
              <td><code>${v.sku}</code></td>
              <td>${v.product_id}</td>
              <td>
                <input type="number" class="form-control form-control-sm w-100" 
                       value="${v.price}" min="0" step="0.01"
                       data-action="quick-price" data-id="${v.id}">
              </td>
              <td>${v.vat}%</td>
              <td>${v.on_hand ?? 0} / <span class="text-muted">${v.reserved ?? 0}</span></td>
              <td>
                <div class="form-check form-switch m-0">
                  <input class="form-check-input" type="checkbox" ${v.active ? "checked": ""} 
                         data-action="toggle-active" data-id="${v.id}">
                </div>
              </td>
              <td class="text-end">
                <button class="btn btn-outline-secondary btn-sm" data-action="edit" data-id="${v.id}">Düzenle</button>
                <button class="btn btn-outline-danger btn-sm ms-1" data-action="del" data-id="${v.id}">Sil</button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
  }

  // ------- search -------
  function bindSearch() {
    const input = document.getElementById("vSearch") as HTMLInputElement;
    const btn = document.getElementById("vSearchBtn") as HTMLButtonElement;
    const run = () => renderTable(input.value.trim()).catch(showError);
    btn?.addEventListener("click", run);
    input?.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  }

  // ------- create/edit form -------
  function bindForm() {
    const form = document.getElementById("vForm") as HTMLFormElement;
    if (!form) return;
    form.onsubmit = async (e) => {
      e.preventDefault();

      const fd = new FormData(form);
      const id = Number(fd.get("id") || 0) || undefined;
      const payload: Variant = {
        sku: String(fd.get("sku") || "").trim(),
        product_id: Number(fd.get("product_id") || 0),
        price: Number(fd.get("price") || 0),
        vat: Number(fd.get("vat") || 0),
        active: Boolean(fd.get("active"))
      };

      if (!payload.sku) return alert("SKU zorunlu.");
      if (payload.price < 0) return alert("Fiyat 0'dan küçük olamaz.");

      try {
        if (id) await api.put(`/variants/${id}`, payload);
        else    await api.post(`/variants`, payload);

        (document.querySelector('#vModal [data-bs-dismiss="modal"]') as HTMLButtonElement)?.click();
        form.reset();
        await renderTable();
      } catch (err:any) {
        alert("Kaydedilemedi: " + (err?.message || err));
      }
    };
  }

  // ------- row actions (toggle, quick price, edit, delete) -------
  function bindRowActions() {
    document.addEventListener("change", async (e) => {
      const t = e.target as HTMLElement;
      const action = t.getAttribute?.("data-action");
      const id = Number(t.getAttribute?.("data-id") || 0);
      if (!action || !id) return;

      if (action === "toggle-active") {
        const checked = (t as HTMLInputElement).checked;
        await api.patch(`/variants/${id}`, { active: checked });
      }
      if (action === "quick-price") {
        const val = Number((t as HTMLInputElement).value || 0);
        if (val < 0) return alert("Fiyat 0'dan küçük olamaz.");
        await api.patch(`/variants/${id}`, { price: val });
      }
    });

    document.addEventListener("click", async (e) => {
      const btn = e.target as HTMLElement;
      const action = btn.getAttribute?.("data-action");
      const idAttr = btn.getAttribute?.("data-id");
      if (!action || !idAttr) return;

      const id = Number(idAttr);

      if (action === "del") {
        if (!confirm("Silinsin mi?")) return;
        await api.del(`/variants/${id}`);
        await renderTable();
      }

      if (action === "edit") {
        const rows = await list();
        const v = rows.find(x => x.id === id);
        if (!v) return;

        (document.getElementById("vModalTitle")!).textContent = "Variant Düzenle";
        (document.getElementById("id") as HTMLInputElement).value = String(v.id || "");
        (document.getElementById("sku") as HTMLInputElement).value = v.sku;
        (document.getElementById("product_id") as HTMLInputElement).value = String(v.product_id);
        (document.getElementById("price") as HTMLInputElement).value = String(v.price);
        (document.getElementById("vat") as HTMLInputElement).value = String(v.vat);
        (document.getElementById("active") as HTMLInputElement).checked = !!v.active;

        // @ts-ignore bootstrap global
        const modal = new (window as any).bootstrap.Modal(document.getElementById("vModal"));
        modal.show();
      }
    });
  }

  // ------- CSV import (mock) -------
  function bindCsv() {
    const form = document.getElementById("csvForm") as HTMLFormElement;
    const file = document.getElementById("csvFile") as HTMLInputElement;
    const log = document.getElementById("csvLog") as HTMLPreElement;
    const wrap = document.getElementById("csvProgWrap") as HTMLDivElement;
    const bar = document.getElementById("csvProg") as HTMLDivElement;
    if (!form) return;

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!file.files?.length) return alert("CSV seçin.");

      const text = await file.files[0].text();
      const rows = parseCSV(text); // [{sku,product_id,price,vat,active}]
      if (!rows.length) return alert("CSV boş veya hatalı.");
      wrap.classList.remove("d-none"); wrap.setAttribute("aria-hidden","false");

      log.textContent = "";
      for (let i=0;i<rows.length;i++){
        const r = rows[i];
        try {
          const payload: Variant = {
            sku: String(r.sku).trim(),
            product_id: Number(r.product_id),
            price: Number(r.price),
            vat: Number(r.vat ?? 20),
            active: (String(r.active).toLowerCase() !== "false")
          };
          if (!payload.sku) throw new Error("SKU boş.");
          await api.post("/variants", payload);
          log.textContent += `✓ ${payload.sku}\n`;
        } catch (err:any) {
          log.textContent += `✗ Satır ${i+1}: ${err?.message || err}\n`;
        }
        const pct = Math.round(((i+1)/rows.length)*100);
        bar.style.width = pct + "%"; bar.textContent = pct + "%";
      }
      await renderTable();
    };
  }

  // basit CSV parser (virgül, başlık satırı zorunlu)
  function parseCSV(text: string): any[] {
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map(h => h.trim());
    return lines.slice(1).map(line => {
      const cols = line.split(",").map(c => c.trim());
      const obj: any = {};
      headers.forEach((h, i) => obj[h] = cols[i]);
      return obj;
    });
  }

  // ------- utils -------
  function showError(err:any) {
    document.querySelector(".card-body")!.innerHTML =
      `<div class="alert alert-danger">Variantlar yüklenemedi: ${err?.message || err}</div>`;
  }
}
