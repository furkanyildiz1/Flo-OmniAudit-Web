// src/pages/inventory.ts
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

type Reservation = {
  id?: number;
  reservation_id: string;
  variant_id: number;
  qty: number;
  customer_id: string;
  expires_at: string;
};

export async function InventoryPage() {
  const shell = `
  <div class="row">
    <div class="col-md-8">
      <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h3 class="card-title">Stok Durumu</h3>
          <button class="btn btn-outline-primary btn-sm" data-bs-toggle="modal" data-bs-target="#invModal">Yeni Kayıt</button>
        </div>
        <div class="card-body">Yükleniyor...</div>
      </div>
    </div>
    <div class="col-md-4">
      <div class="card">
        <div class="card-header"><h3 class="card-title">Rezervasyonlar</h3></div>
        <div class="card-body" id="resvBody">Yükleniyor...</div>
      </div>
    </div>
  </div>

  <!-- Inventory Modal -->
  <div class="modal fade" id="invModal" tabindex="-1">
    <div class="modal-dialog">
      <form class="modal-content" id="invForm" action="javascript:void(0);">
        <div class="modal-header"><h5 class="modal-title">Stok Kaydı</h5></div>
        <div class="modal-body">
          <input type="hidden" id="id" name="id"/>
          <div class="mb-2">
            <label class="form-label" for="variant_id">Variant ID</label>
            <input class="form-control" id="variant_id" name="variant_id" type="number" required/>
          </div>
          <div class="mb-2">
            <label class="form-label" for="location_id">Lokasyon</label>
            <input class="form-control" id="location_id" name="location_id" required placeholder="WH-TR-IST"/>
          </div>
          <div class="row g-2">
            <div class="col">
              <label class="form-label" for="on_hand">On Hand</label>
              <input class="form-control" id="on_hand" name="on_hand" type="number" min="0" value="0"/>
            </div>
            <div class="col">
              <label class="form-label" for="reserved">Reserved</label>
              <input class="form-control" id="reserved" name="reserved" type="number" min="0" value="0"/>
            </div>
          </div>
          <div class="row g-2 mt-2">
            <div class="col">
              <label class="form-label" for="safety_stock">Safety Stock</label>
              <input class="form-control" id="safety_stock" name="safety_stock" type="number" min="0" value="0"/>
            </div>
            <div class="col">
              <label class="form-label" for="eta">ETA</label>
              <input class="form-control" id="eta" name="eta" type="date"/>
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
    renderInv().catch(showError);
    renderResv().catch(showError);
    bindForm();
  }, 0);

  return shell;

  // ---- helpers ----
  async function invList(): Promise<Inventory[]> {
    return await api.get("/inventory");
  }
  async function resvList(): Promise<Reservation[]> {
    return await api.get("/reservations");
  }

  async function renderInv() {
    const rows = await invList();
    document.querySelector(".card-body")!.innerHTML = drawInventory(rows);
    bindDelete();
  }

  async function renderResv() {
    const rows = await resvList();
    document.getElementById("resvBody")!.innerHTML = drawReservations(rows);
  }

  function drawInventory(rows: Inventory[]) {
    return `
      <table class="table table-sm align-middle">
        <thead>
          <tr>
            <th>ID</th><th>Variant</th><th>Lokasyon</th>
            <th>On Hand</th><th>Reserved</th><th>Safety</th>
            <th>ETA</th><th>Güncelleme</th><th></th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>${r.id}</td>
              <td>${r.variant_id}</td>
              <td>${r.location_id}</td>
              <td>${r.on_hand}</td>
              <td>${r.reserved}</td>
              <td>${r.safety_stock}</td>
              <td>${r.eta ?? "-"}</td>
              <td><small>${r.updated_at}</small></td>
              <td>
                <button class="btn btn-outline-danger btn-sm" data-action="del" data-id="${r.id}">Sil</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>`;
  }

  function drawReservations(rows: Reservation[]) {
    const now = Date.now();
    return `
      <ul class="list-group">
        ${rows.map(r => {
          const exp = new Date(r.expires_at).getTime();
          const status = exp < now ? "expired" : "active";
          return `<li class="list-group-item d-flex justify-content-between">
            <span><code>${r.reservation_id}</code> — ${r.variant_id} × ${r.qty} (Cust: ${r.customer_id})</span>
            <small class="${status === "expired" ? "text-danger":"text-success"}">${status}</small>
          </li>`;
        }).join("")}
      </ul>`;
  }

  function bindForm() {
    const form = document.getElementById("invForm") as HTMLFormElement;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payload: Inventory = {
        variant_id: Number(fd.get("variant_id")),
        location_id: String(fd.get("location_id")),
        on_hand: Number(fd.get("on_hand")),
        reserved: Number(fd.get("reserved")),
        safety_stock: Number(fd.get("safety_stock")),
        eta: String(fd.get("eta") || ""),
        updated_at: new Date().toISOString()
      };
      try {
        await api.post("/inventory", payload);
        (document.querySelector('#invModal [data-bs-dismiss="modal"]') as HTMLButtonElement)?.click();
        form.reset();
        await renderInv();
      } catch (err:any) {
        alert("Kaydedilemedi: " + (err?.message || err));
      }
    };
  }

  function bindDelete() {
    document.querySelectorAll("[data-action='del']").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = (btn as HTMLElement).getAttribute("data-id");
        if (!id) return;
        if (!confirm("Silinsin mi?")) return;
        await api.del(`/inventory/${id}`);
        await renderInv();
      });
    });
  }

  function showError(err:any) {
    document.querySelector(".card-body")!.innerHTML =
      `<div class="alert alert-danger">Stok listesi alınamadı: ${err?.message || err}</div>`;
  }
}
