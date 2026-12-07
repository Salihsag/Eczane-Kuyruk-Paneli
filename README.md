# Eczane Kuyruk Paneli

Eczane için reçete ve randevu kuyruğunu takip eden, tek sayfalık bir web uygulaması. HTML, CSS ve JavaScript ile yazıldı; kütüphane veya derleme adımı gerektirmez.

## Özellikler

- Ad soyad, reçete numarası, ilaç ve saat ile kayıt ekleme
- Ad soyad yalnızca harf ve boşluk kabul eder (`@`, `!`, rakam vb. yazılamaz)
- Reçete numarası tam 8 haneli ve yalnızca rakamlardan oluşur
- 4 kategoride (Ağrı Kesici, Antibiyotik, Vitamin, Diğer) toplam 15 ilaç; kategori seçilen ilaçtan otomatik belirlenir
- Saat doğrulaması (24 saat biçimi, `9:30` yazılırsa `09:30` olur)
- Listedeki her kişi için "PDF indir" düğmesiyle A5 boyutunda reçete PDF'i, "Yazdır" düğmesiyle de doğrudan yazdırma
- Aynı saat ve aynı kategoriye ikinci kaydı engelleme
- Kayıtları saate göre otomatik sıralama
- Reçeteyi "teslim edildi" olarak işaretleme ve geri alma
- Toplam, bekleyen ve teslim edilen sayılarını gösteren özet kartları
- Ad veya reçete numarasıyla arama, kategoriye göre filtreleme
- "Şimdi" düğmesiyle mevcut saati doldurma
- Her kayda sıra numarası verilir (001, 002, …); kuyruk temizlenince numaralar 1'den başlar
- Bekleyen kayıtlarda randevuya kalan süre veya gecikme süresi görünür ("10 dk sonra", "25 dk gecikti")
- Kayıt düzenleme: yanlış girilen bilgi silinmeden düzeltilir
- Kayıtlar tarayıcıda saklanır, sayfa yenilense de kaybolmaz
- Açık ve koyu tema (cihaz ayarına göre başlar, seçimin hatırlanır)
- İki adımlı onayla kuyruğu temizleme
- Mobil uyumlu tasarım

## Çalıştırma

Dosyaları indirip `index.html` dosyasını tarayıcıda açmak yeterli.

## Dosyalar

| Dosya | Görevi |
| --- | --- |
| `index.html` | Sayfa yapısı |
| `style.css` | Görünüm ve temalar |
| `app.js` | Uygulama mantığı |

## Not

Bu proje bir web programlama dersi ödevi olarak başladı ve sonradan arayüzü ve özellikleri geliştirildi. Kayıtlar yalnızca kullanıcının tarayıcısında (`localStorage`) tutulur, bir sunucuya gönderilmez.
