import "./style.css";
import { TrendsPage } from "./pages/trends";
import { InventoryPage } from "./pages/inventory";
import { PromotionsPage } from "./pages/promotions";
import { VariantsPage } from "./pages/variants";
import { OrdersPage } from "./pages/orders";
import { ForecastPage } from "./pages/forecast";
import { DashboardPage } from "./pages/dashboard";
import { NotificationsPage } from "./pages/notifications";


// Basit route tablosu: her route bir HTML string (veya Promise<string>) döndürür
const routes: Record<string, () => string | Promise<string>> = {
  dashboard: DashboardPage,
  trends: TrendsPage,
  inventory: InventoryPage,
  products: async () => `<p>Ürün & Variant (yakında)</p>`,
  promotions: PromotionsPage,
  variants: VariantsPage,
  forecast: ForecastPage,
  orders: OrdersPage,
  notifications: NotificationsPage,
};


// Route render helper
async function render(name: string) {
  const pageEl = document.getElementById("page");
  if (!pageEl) return console.warn("#page bulunamadı. index.html layout'unu kontrol et.");

  try {
    const html = await (routes[name] ? routes[name]() : `<p>Sayfa bulunamadı</p>`);
    pageEl.innerHTML = html as string;
    window.scrollTo({ top: 0 });
  } catch (err: any) {
    pageEl.innerHTML = `<div class="alert alert-danger">Sayfa yüklenemedi: ${err?.message || err}</div>`;
  }
}

// Menü linklerini bağla ve aktif sınıfını yönet
function bindNav() {
  const links = document.querySelectorAll<HTMLElement>("[data-page]");
  links.forEach((l) =>
    l.addEventListener("click", (e) => {
      e.preventDefault();
      const name = (e.currentTarget as HTMLElement).dataset.page!;
      setActive(name);
      // URL hash'i güncelle (opsiyonel, geri/ileri için)
      location.hash = `#${name}`;
      render(name);
    })
  );
}

// Aktif menü öğesini vurgula
function setActive(name: string) {
  document.querySelectorAll<HTMLElement>("[data-page]").forEach((el) => {
    el.classList.toggle("active", el.dataset.page === name);
  });
}

// Hash tabanlı ilk rota (örn. #trends ile gelindiyse)
function initialRoute(): string {
  const fromHash = location.hash?.replace(/^#/, "");
  return fromHash && routes[fromHash] ? fromHash : "dashboard";
}

// DOM hazır olduğunda başlat
document.addEventListener("DOMContentLoaded", () => {
  bindNav();
  const start = initialRoute();
  setActive(start);
  render(start);
});
