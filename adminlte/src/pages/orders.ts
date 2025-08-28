// src/pages/orders.ts
import { api } from "../lib/api";

type Order = {
  id?: number;
  order_id: string;
  variant_id: number;
  qty: number;
  allocated_location?: string;
  status: string;
  created_at: string;
};

type Inventory = {
  id?: number;
  variant_id: number;
  location_id: string;
  on_hand: number;
  reserved: number;
};

export async function OrdersPage() {
  const shell = `
  <div class="card">
    <div class="card-header d-flex justify-content-between align-items-center">
      <h3 class="card-title">Sipariş Tahsisi</h3>
      <button class="btn btn-outline-primary btn-sm" data-bs-toggle="modal" data-bs-target="#orderModal">Yeni Sipariş</button>
    </div>
    <div class="card-body">Yükleniyor...</div>
  </div>

  <!-- Yeni Sipariş Modal -->
  <div class="modal fade" id="orderModal" tabindex="-1">
    <div class="modal-dialog">
      <form class="modal-content" id="orderForm" action="javascript:void(0);">
        <div class="modal-header"><h5 class="modal-title">Yeni Sipariş</h5></div>
        <div class="modal-body">
          <div class="mb-2">
            <label class="form-label" for="order_id">Order ID</label>
            <input class="form-control" id="order_id" name="order_id" required placeholder="ORD-1002"/>
          </div>
          <div class="mb-2">
            <label class="form-label" for="variant_id">Variant ID</label>
            <input class="form-control" id="variant_id" name="variant_id" type="number" required/>
          </div>
          <div class="mb-2">
            <label class="form-label" for="qty">Miktar</label>
            <input class="form-control" id="qty" name="qty" type="number" min="1" value="1" required/>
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
  }, 0);

  return shell;

  // ---- helpers ----
  async function list(): Promise<Order[]> {
    return await api.get("/orders");
  }
  async function invList(): Promise<Inventory[]> {
    return await api.get("/inventory");
  }

  async function renderTable() {
    const rows = await list();
    document.querySelector(".card-body")!.innerHTML = `
      <table class="table table-sm align-middle">
        <thead><tr>
          <th>ID</th><th>Order</th><th>Variant</th><th>Qty</th>
          <th>Lokasyon</th><th>Status</th><th>Created</th>
        </tr></thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>${r.id}</td>
              <td>${r.order_id}</td>
              <td>${r.variant_id}</td>
              <td>${r.qty}</td>
              <td>${r.allocated_location ?? "-"}</td>
              <td><span class="badge bg-${r.status==="allocated"?"success":"secondary"}">${r.status}</span></td>
              <td><small>${r.created_at}</small></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }

  function bindForm() {
    const form = document.getElementById("orderForm") as HTMLFormElement;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const order_id = String(fd.get("order_id"));
      const variant_id = Number(fd.get("variant_id"));
      const qty = Number(fd.get("qty"));

      // Alokasyon
      const inv = await invList();
      let allocated: string | undefined;
      for (const loc of inv.filter(x => x.variant_id === variant_id)) {
        if ((loc.on_hand - loc.reserved) >= qty) {
          allocated = loc.location_id;
          break;
        }
      }

      const payload: Order = {
        order_id, variant_id, qty,
        allocated_location: allocated,
        status: allocated ? "allocated" : "pending",
        created_at: new Date().toISOString()
      };

      await api.post("/orders", payload);
      (document.querySelector('#orderModal [data-bs-dismiss="modal"]') as HTMLButtonElement)?.click();
      form.reset();
      await renderTable();
    };
  }

  function showError(err:any) {
    document.querySelector(".card-body")!.innerHTML =
      `<div class="alert alert-danger">Siparişler alınamadı: ${err?.message || err}</div>`;
  }
}
