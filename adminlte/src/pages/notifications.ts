// src/pages/notifications.ts
import { api } from "../lib/api";

type Notification = {
    id?: number;
    type: "promo" | "back_in_stock" | "price_drop" | "abandoned_cart";
    title: string;
    payload: any;
    status: "pending" | "sent" | "failed";
    created_at: string;
};

export async function NotificationsPage() {
    const shell = `
  <div class="card">
    <div class="card-header d-flex justify-content-between align-items-center">
      <h3 class="card-title">Bildirim Kuyrukları</h3>
      <button class="btn btn-outline-primary btn-sm" data-bs-toggle="modal" data-bs-target="#ntfModal">Yeni Bildirim</button>
    </div>
    <div class="card-body">Yükleniyor...</div>
  </div>

  <!-- Modal -->
  <div class="modal fade" id="ntfModal" tabindex="-1">
    <div class="modal-dialog">
      <form class="modal-content" id="ntfForm" action="javascript:void(0);">
        <div class="modal-header"><h5 class="modal-title">Yeni Bildirim</h5></div>
        <div class="modal-body">
          <div class="mb-2">
            <label class="form-label" for="type">Tip</label>
            <select class="form-select" id="type" name="type">
              <option value="promo">Promo</option>
              <option value="back_in_stock">Back in Stock</option>
              <option value="price_drop">Price Drop</option>
              <option value="abandoned_cart">Abandoned Cart</option>
            </select>
          </div>
          <div class="mb-2">
            <label class="form-label" for="title">Başlık</label>
            <input class="form-control" id="title" name="title" required/>
          </div>
          <div class="mb-2">
            <label class="form-label" for="payload">Payload (JSON)</label>
            <textarea class="form-control" id="payload" name="payload" rows="3" placeholder='{"promo_id":1}'></textarea>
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
        bindActions();
    }, 0);

    return shell;

    async function list(): Promise<Notification[]> {
        return await api.get("/notifications");
    }

    async function renderTable() {
        const rows = await list();
        document.querySelector(".card-body")!.innerHTML = `
      <table class="table table-sm align-middle">
        <thead><tr>
          <th>ID</th><th>Tip</th><th>Başlık</th><th>Payload</th><th>Status</th><th>Tarih</th><th></th>
        </tr></thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>${r.id}</td>
              <td><span class="badge bg-info">${r.type}</span></td>
              <td>${r.title}</td>
              <td><code class="small">${JSON.stringify(r.payload)}</code></td>
              <td><span class="badge bg-${r.status === "sent" ? "success" : (r.status === "failed" ? "danger" : "secondary")}">${r.status}</span></td>
              <td><small>${r.created_at}</small></td>
              <td class="text-end">
                <button class="btn btn-outline-success btn-sm" data-action="send" data-id="${r.id}" ${r.status !== "pending" ? "disabled" : ""}>Gönder</button>
                <button class="btn btn-outline-danger btn-sm ms-1" data-action="del" data-id="${r.id}">Sil</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>`;
    }

    function bindForm() {
        const form = document.getElementById("ntfForm") as HTMLFormElement;
        form.onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            let payload: any;
            try { payload = JSON.parse(String(fd.get("payload") || "{}")); }
            catch { return alert("Payload JSON geçersiz."); }

            const data: Notification = {
                type: fd.get("type") as any,
                title: String(fd.get("title")),
                payload,
                status: "pending",
                created_at: new Date().toISOString()
            };
            await api.post("/notifications", data);
            (document.querySelector('#ntfModal [data-bs-dismiss="modal"]') as HTMLButtonElement)?.click();
            form.reset();
            await renderTable();
        };
    }

    function bindActions() {
        document.addEventListener("click", async (e) => {
            const btn = e.target as HTMLElement;
            const action = btn.getAttribute("data-action");
            const id = btn.getAttribute("data-id");
            if (!action || !id) return;

            if (action === "del") {
                if (!confirm("Silinsin mi?")) return;
                await api.del(`/notifications/${id}`);
                await renderTable();
            }
            if (action === "send") {
                const row = (await list()).find(x => String(x.id) === id);
                if (!row) return;

                try {
                    // Mock FCM endpoint: log tablosuna da yaz
                    await api.post("/fcm_log", {
                        notification_id: row.id,
                        endpoint: "mock-fcm",
                        payload: { title: row.title, type: row.type, data: row.payload },
                        sent_at: new Date().toISOString()
                    });

                    // Status update
                    row.status = "sent";
                    await api.put(`/notifications/${id}`, row);
                    await renderTable();
                    alert("Push tetiklendi (mock) ✔");
                } catch (err: any) {
                    alert("Gönderilemedi: " + (err?.message || err));
                }
            }

        });
    }

    function showError(err: any) {
        document.querySelector(".card-body")!.innerHTML =
            `<div class="alert alert-danger">Bildirimler alınamadı: ${err?.message || err}</div>`;
    }
}
