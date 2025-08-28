# Pilot Test & Rollout Planı (Hafta 9–10)

Bu doküman, Flo Omnichannel ERP – Stok & Kampanya Orkestratörü projesi için pilot aşama (H9–10) uygulama, test ve rollout planını içerir.

---

##  Amaç
- Sistemi sınırlı ölçekte (2–3 mağaza + 1 depo + e-ticaret sandbox) test etmek  
- Tüm modüllerin (trend slotları, promosyonlar, rezervasyon, alokasyon, forecast, KPI, bildirim) entegrasyonunu doğrulamak  
- Hatalar veya KPI sapmaları görülürse hızlı rollback yapabilmek

---

##  Pilot Senaryolar (Seed)
- **Inventory**: 1 bölgesel depo + 2 pilot mağaza stokları
- **Orders**: gerçek sipariş simülasyonu (Click&Collect, Ship-from-Store)
- **Promotions**: 1 aktif kampanya (yüzde indirim)
- **Reservations**: sepet rezervasyonu (15dk expire)
- **Notifications**: kampanya bildirimi (pending), back-in-stock (sent)
- **Forecast**: 14 günlük satış verisi ekli
- **KPI Dashboard**: OSA/OOS, Turnover, ROI, Heatmap

---

## Smoke Test Checklist
1. **Trend Slotları** → Mobil mock’ta slot görünüyor mu? (`/trends`)
2. **Promotions** → Yeni kural eklenip listeleniyor mu? (`/promotions`)
3. **Reservations** → 15 dk içinde expire oluyor mu? (`/reservations`)
4. **Orders** → Uygun lokasyona alokasyon yapılıyor mu? (`/orders`)
5. **Forecast** → Öneri hesaplanıyor mu? (`/forecast`)
6. **Dashboard** → KPI değerleri doğru hesaplanıyor mu? (`/dashboard`)
7. **Notifications** → Pending → Sent → `fcm_log` kaydı düşüyor mu? (`/notifications` + `/fcm_log`)

---

## Pilot Ortam Akışı
1. **Dev → Staging** geçişi  
   - Sandbox e-ticaret ortamına bağlanır
2. **Lokasyon açılışı**  
   - 2 pilot mağaza + 1 depo flag ile aktif edilir
3. **Feature Flag**  
   - Sadece bu lokasyonlar için modül açılır
4. **Gerçekçi testler**  
   - Mağaza danışmanları Click&Collect siparişi geçer
   - Operasyon forecast önerilerini inceler
   - Bildirim kuyruğundan push tetiklenir
5. **KPI gözlemi**  
   - SCM analisti dashboard’tan OOS, ROI, Turnover takibini yapar

---

##  Rollback Planı
- **Trigger**: OOS spike, ROI düşüşü, alokasyon başarısızlığı
- **Adımlar**:
  1. Feature flag kapatılır
  2. Sistem eski kararlı sürüme “pin” edilir
  3. Karantina kuyrukları (failed orders, unsent notifications) saklanır
- **Veri Geri Alma**: db.json backup alınmış seed senaryoları geri yüklenir

---

##  Zaman Çizelgesi
- **Hafta 9**: Pilot açılışı, seed yükleme, smoke testler
- **Hafta 9–10**: Operasyonel gözlem, KPI raporlama, kullanıcı geri bildirimleri
- **Hafta 10**: Hataların düzeltilmesi, rollout onayı, feature flag ile bölge-bölge açılış

---

##  Teslimat İçeriği
- AdminLTE Backoffice (tüm modüller entegre)
- Mock API (db.json seed’leri)
- KPI Export (CSV/JSON)
- Pilot Plan & Rollout dokümantasyonu (bu dosya)
