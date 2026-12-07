// ---------- Durum ----------
const STORAGE_KEY = "eczane-kuyruk-v1";
const THEME_KEY = "eczane-tema";

let queue = [];
let kayitId = 1;
let temizleOnayTimer = null;
let duzenleId = null;   // Düzenlenen kaydın id değeri (yoksa null)

// ---------- Elemanlar ----------
const form = document.getElementById("kayitForm");
const btnTemizle = document.getElementById("btnTemizle");
const btnSimdi = document.getElementById("btnSimdi");
const btnTema = document.getElementById("btnTema");
const msg = document.getElementById("msg");
const list = document.getElementById("list");
const arama = document.getElementById("arama");
const filtre = document.getElementById("filtre");
const receteSayfa = document.getElementById("receteSayfa");
const formBaslik = document.getElementById("formBaslik");
const btnEkle = document.getElementById("btnEkle");
const btnVazgec = document.getElementById("btnVazgec");

const inputAd = document.getElementById("adSoyad");
const inputRecete = document.getElementById("receteNo");
const inputIlac = document.getElementById("ilac");
const inputSaat = document.getElementById("saat");

const BADGE_SINIFI = {
    "Ağrı Kesici": "badge-agri",
    "Antibiyotik": "badge-antibiyotik",
    "Vitamin": "badge-vitamin",
    "Diğer": "badge-diger"
};

// Seçilen ilacın kategorisi, listedeki <optgroup> başlığından alınır.
function kategoriBul(ilacSecenegi) {
    const grup = ilacSecenegi.parentElement;
    return grup && grup.label ? grup.label : "Diğer";
}

// ---------- Kayıt saklama (localStorage) ----------
function kaydet() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ queue: queue, kayitId: kayitId }));
    } catch (e) {
        // Depolama kapalıysa uygulama yine de çalışır.
    }
}

function yukle() {
    try {
        const ham = localStorage.getItem(STORAGE_KEY);
        if (!ham) return;
        const veri = JSON.parse(ham);
        if (Array.isArray(veri.queue)) {
            queue = veri.queue;
            kayitId = Number(veri.kayitId) || queue.length + 1;
        }
    } catch (e) {
        queue = [];
        kayitId = 1;
    }
}

// ---------- Mesaj ----------
function mesajGoster(metin, tur) {
    msg.className = "msg " + tur;
    msg.textContent = metin;
}

function mesajTemizle() {
    msg.className = "msg";
    msg.textContent = "";
}

// ---------- Yazarken anlık süzme ----------
// Ad soyad: harf ve boşluk dışındaki karakterler (@, !, rakam vb.) yazılamaz.
inputAd.addEventListener("input", () => {
    inputAd.value = inputAd.value.replace(/[^\p{L} ]/gu, "").replace(/ {2,}/g, " ");
});

// Reçete no: yalnızca rakam, en fazla 8 hane.
inputRecete.addEventListener("input", () => {
    inputRecete.value = inputRecete.value.replace(/\D/g, "").slice(0, 8);
});

// ---------- Saat doğrulama ----------
// "9:30" ve "09:30" ikisi de kabul edilir, "09:30" biçimine çevrilir.
function saatDogrula(saat) {
    if (!/^\d{1,2}:\d{1,2}$/.test(saat)) {
        throw "Saat formatı hatalı! (Örn: 09:30 şeklinde giriniz)";
    }

    const parcalar = saat.split(":");
    const s = Number(parcalar[0]);
    const d = Number(parcalar[1]);

    if (parcalar[1].length !== 2 || s < 0 || s > 23 || d < 0 || d > 59) {
        throw "Geçersiz saat veya dakika! (Saat 0-23, dakika 0-59 arasında olmalı)";
    }

    return String(s).padStart(2, "0") + ":" + String(d).padStart(2, "0");
}

// ---------- Sıra numarası ----------
function siraYaz(kayit) {
    return String(kayit.id).padStart(3, "0");
}

// ---------- Ekleme ve düzenleme ----------
function formuSifirla() {
    duzenleId = null;
    inputAd.value = "";
    inputRecete.value = "";
    inputSaat.value = "";
    formBaslik.textContent = "Yeni Kayıt";
    btnEkle.textContent = "Ekle";
    btnVazgec.hidden = true;
}

function duzenlemeyiBaslat(id) {
    const kayit = queue.find((k) => k.id === id);
    if (!kayit) return;

    duzenleId = id;
    inputAd.value = kayit.adSoyad;
    inputRecete.value = kayit.receteNo;
    inputSaat.value = kayit.saat;
    if (kayit.ilac) inputIlac.value = kayit.ilac;

    formBaslik.textContent = "Kaydı Düzenle · Sıra " + siraYaz(kayit);
    btnEkle.textContent = "Kaydet";
    btnVazgec.hidden = false;
    mesajTemizle();
    render();

    form.scrollIntoView({ behavior: "smooth", block: "nearest" });
    inputAd.focus({ preventScroll: true });
}

btnVazgec.addEventListener("click", () => {
    formuSifirla();
    mesajGoster("Düzenleme iptal edildi.", "info");
    render();
});

form.addEventListener("submit", (olay) => {
    olay.preventDefault();
    mesajTemizle();

    try {
        const adSoyad = inputAd.value.trim().replace(/ {2,}/g, " ");
        const receteNo = inputRecete.value.trim();
        const ilac = inputIlac.value;
        const kategori = kategoriBul(inputIlac.selectedOptions[0]);
        const saatHam = inputSaat.value.trim();

        if (adSoyad === "" || receteNo === "" || saatHam === "") {
            throw "Lütfen tüm zorunlu alanları doldurun!";
        }

        if (!/^\p{L}[\p{L} ]*\p{L}$/u.test(adSoyad)) {
            throw "Ad soyad yalnızca harf ve boşluk içerebilir, en az 2 harf olmalıdır!";
        }

        if (!/^\d{8}$/.test(receteNo)) {
            throw "Reçete numarası tam 8 haneli ve yalnızca rakamlardan oluşmalıdır!";
        }

        const saat = saatDogrula(saatHam);

        // Aynı saat ve kategoriye ikinci kayıt eklenemez (düzenlenen kaydın kendisi hariç).
        for (let i = 0; i < queue.length; i++) {
            if (queue[i].id !== duzenleId && queue[i].saat === saat && queue[i].kategori === kategori) {
                throw "Bu saat ve kategori için (" + saat + " - " + kategori + ") zaten bir kayıt mevcut!";
            }
        }

        if (duzenleId !== null) {
            const kayit = queue.find((k) => k.id === duzenleId);
            kayit.adSoyad = adSoyad;
            kayit.receteNo = receteNo;
            kayit.ilac = ilac;
            kayit.kategori = kategori;
            kayit.saat = saat;

            kaydet();
            formuSifirla();
            mesajGoster("Kayıt güncellendi.", "success");
            render();
            return;
        }

        queue.push({
            id: kayitId++,
            adSoyad: adSoyad,
            receteNo: receteNo,
            ilac: ilac,
            kategori: kategori,
            saat: saat,
            teslim: false
        });

        kaydet();
        mesajGoster("Kayıt başarıyla eklendi.", "success");

        inputAd.value = "";
        inputRecete.value = "";
        inputSaat.value = "";
        inputAd.focus();

        render();
    } catch (hataMesaji) {
        mesajGoster(String(hataMesaji), "error");
    }
});

// ---------- Şimdi düğmesi ----------
btnSimdi.addEventListener("click", () => {
    const simdi = new Date();
    inputSaat.value =
        String(simdi.getHours()).padStart(2, "0") + ":" +
        String(simdi.getMinutes()).padStart(2, "0");
    inputSaat.focus();
});

// ---------- Silme ve durum değiştirme ----------
function kaydiSil(silinecekId) {
    if (duzenleId === silinecekId) formuSifirla();
    queue = queue.filter((k) => k.id !== silinecekId);
    kaydet();
    mesajGoster("Kayıt silindi.", "info");
    render();
}

function durumDegistir(id) {
    for (let i = 0; i < queue.length; i++) {
        if (queue[i].id === id) {
            queue[i].teslim = !queue[i].teslim;
            mesajGoster(
                queue[i].teslim ? "Reçete teslim edildi olarak işaretlendi." : "Reçete tekrar bekliyor durumuna alındı.",
                "info"
            );
            break;
        }
    }
    kaydet();
    render();
}

// ---------- Reçete çıktısı ----------
function satirEkle(kap, etiket, deger, ozel) {
    const satir = document.createElement("div");
    satir.className = "r-satir" + (ozel ? " " + ozel : "");

    const e = document.createElement("span");
    e.className = "r-etiket";
    e.textContent = etiket;

    const d = document.createElement("span");
    d.className = "r-deger";
    d.textContent = deger;

    satir.append(e, d);
    kap.appendChild(satir);
}

function receteHazirla(kayit) {
    receteSayfa.innerHTML = "";

    const baslik = document.createElement("h2");
    baslik.className = "r-baslik";
    baslik.textContent = "Reçete Çıktısı";

    const alt = document.createElement("p");
    alt.className = "r-alt";
    alt.textContent = "Eczane Kuyruk Paneli";

    const tarih = new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });

    const kutu = document.createElement("div");
    kutu.className = "r-kutu";
    satirEkle(kutu, "Reçete No", kayit.receteNo, "r-buyuk");
    satirEkle(kutu, "Sıra No", siraYaz(kayit));
    satirEkle(kutu, "Hasta Ad Soyad", kayit.adSoyad);
    satirEkle(kutu, "İlaç", kayit.ilac || kayit.kategori);
    satirEkle(kutu, "Kategori", kayit.kategori);
    satirEkle(kutu, "Randevu Saati", kayit.saat);
    satirEkle(kutu, "Durum", kayit.teslim ? "Teslim edildi" : "Bekliyor");
    satirEkle(kutu, "Çıktı Tarihi", tarih);

    const imza = document.createElement("div");
    imza.className = "r-imza";
    ["Hasta / Yakını", "Eczacı"].forEach((metin) => {
        const alan = document.createElement("div");
        alan.className = "r-imza-alan";
        const cizgi = document.createElement("span");
        cizgi.className = "r-cizgi";
        const yazi = document.createElement("span");
        yazi.textContent = metin;
        alan.append(cizgi, yazi);
        imza.appendChild(alan);
    });

    const not = document.createElement("p");
    not.className = "r-not";
    not.textContent = "Bu çıktı bir ders projesi kapsamında oluşturulmuştur ve resmî reçete yerine geçmez.";

    receteSayfa.append(baslik, alt, kutu, imza, not);
}

// ---------- Reçeteyi PDF olarak indirme ----------
// Kütüphane gerektirmez: reçete bir tuvale çizilir, JPEG olarak tek sayfalık PDF'e konur.
const PDF_GENISLIK_PT = 419.53;   // A5
const PDF_YUKSEKLIK_PT = 595.28;
const TUVAL_OLCEK = 2;            // 874 x 1240 taban ölçüsünün 2 katı (net çıktı)

function degerSigdir(ctx, metin, enBuyukPx, kalinlik, maxGenislik) {
    let px = enBuyukPx;
    do {
        ctx.font = kalinlik + " " + px + "px 'Segoe UI', Arial, sans-serif";
        px -= 1;
    } while (ctx.measureText(metin).width > maxGenislik && px > 10);
}

function receteTuvali(kayit) {
    const G = 874, Y = 1240;
    const tuval = document.createElement("canvas");
    tuval.width = G * TUVAL_OLCEK;
    tuval.height = Y * TUVAL_OLCEK;
    const ctx = tuval.getContext("2d");
    ctx.scale(TUVAL_OLCEK, TUVAL_OLCEK);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, G, Y);
    ctx.fillStyle = "#000000";
    ctx.textBaseline = "middle";

    ctx.textAlign = "center";
    ctx.font = "700 40px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Reçete Çıktısı", G / 2, 110);
    ctx.fillStyle = "#555555";
    ctx.font = "400 17px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Eczane Kuyruk Paneli", G / 2, 150);

    const tarih = new Date().toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });
    const satirlar = [
        ["Reçete No", kayit.receteNo, 30],
        ["Sıra No", siraYaz(kayit), 22],
        ["Hasta Ad Soyad", kayit.adSoyad, 22],
        ["İlaç", kayit.ilac || kayit.kategori, 22],
        ["Kategori", kayit.kategori, 22],
        ["Randevu Saati", kayit.saat, 22],
        ["Durum", kayit.teslim ? "Teslim edildi" : "Bekliyor", 22],
        ["Çıktı Tarihi", tarih, 22]
    ];

    const kx = 60, ky = 200, kw = G - 120, satirH = 66;
    const kh = satirH * satirlar.length;

    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(kx, ky, kw, kh, 10);
    ctx.stroke();

    satirlar.forEach((s, i) => {
        const y = ky + i * satirH + satirH / 2;
        if (i > 0) {
            ctx.strokeStyle = "#bbbbbb";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(kx + 20, ky + i * satirH);
            ctx.lineTo(kx + kw - 20, ky + i * satirH);
            ctx.stroke();
        }
        ctx.textAlign = "left";
        ctx.fillStyle = "#555555";
        ctx.font = "400 20px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(s[0], kx + 24, y);

        ctx.textAlign = "right";
        ctx.fillStyle = "#000000";
        degerSigdir(ctx, s[1], s[2], "700", kw - 48 - 190);
        ctx.fillText(s[1], kx + kw - 24, y);
    });

    // İmza alanları
    const iy = ky + kh + 150;
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1.5;
    [[kx, "Hasta / Yakını"], [G / 2 + 30, "Eczacı"]].forEach((a) => {
        const gen = G / 2 - kx - 30;
        ctx.beginPath();
        ctx.moveTo(a[0], iy);
        ctx.lineTo(a[0] + gen, iy);
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = "#555555";
        ctx.font = "400 18px 'Segoe UI', Arial, sans-serif";
        ctx.fillText(a[1], a[0] + gen / 2, iy + 26);
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "#777777";
    ctx.font = "400 14px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Bu çıktı bir ders projesi kapsamında oluşturulmuştur ve resmî reçete yerine geçmez.", G / 2, Y - 70);

    return tuval;
}

function pdfOlustur(jpegBayt, genislik, yukseklik) {
    const enc = new TextEncoder();
    const parcalar = [];
    const konum = [];
    let uzunluk = 0;

    function ekle(x) {
        const b = typeof x === "string" ? enc.encode(x) : x;
        parcalar.push(b);
        uzunluk += b.length;
    }
    function nesneBasla(no) {
        konum[no] = uzunluk;
        ekle(no + " 0 obj\n");
    }

    const icerik = "q " + PDF_GENISLIK_PT + " 0 0 " + PDF_YUKSEKLIK_PT + " 0 0 cm /Im0 Do Q";

    ekle("%PDF-1.4\n");
    nesneBasla(1); ekle("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    nesneBasla(2); ekle("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
    nesneBasla(3);
    ekle("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PDF_GENISLIK_PT + " " + PDF_YUKSEKLIK_PT +
         "] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n");
    nesneBasla(4);
    ekle("<< /Type /XObject /Subtype /Image /Width " + genislik + " /Height " + yukseklik +
         " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpegBayt.length + " >>\nstream\n");
    ekle(jpegBayt);
    ekle("\nendstream\nendobj\n");
    nesneBasla(5);
    ekle("<< /Length " + icerik.length + " >>\nstream\n" + icerik + "\nendstream\nendobj\n");

    const xrefKonum = uzunluk;
    let xref = "xref\n0 6\n0000000000 65535 f \n";
    for (let n = 1; n <= 5; n++) {
        xref += String(konum[n]).padStart(10, "0") + " 00000 n \n";
    }
    ekle(xref);
    ekle("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xrefKonum + "\n%%EOF\n");

    return new Blob(parcalar, { type: "application/pdf" });
}

async function receteBlobOlustur(kayit) {
    const tuval = receteTuvali(kayit);
    const jpeg = await new Promise((coz) => tuval.toBlob(coz, "image/jpeg", 0.92));
    if (!jpeg) throw new Error("Tuval JPEG'e çevrilemedi");
    const bayt = new Uint8Array(await jpeg.arrayBuffer());
    return pdfOlustur(bayt, tuval.width, tuval.height);
}

// Claude önizlemesinde "downloads" yeteneği, normal tarayıcıda <a download> kullanılır.
async function dosyaIndir(blob, dosyaAdi) {
    if (window.claude && typeof window.claude.use === "function") {
        try {
            const dl = await window.claude.use("downloads");
            if (dl) {
                await dl.save({ filename: dosyaAdi, data: blob });
                return "saved";
            }
        } catch (e) {
            if (e && e.code === "declined") return "declined";
        }
    }

    const adres = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = adres;
    a.download = dosyaAdi;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(adres), 2000);
    return "saved";
}

async function receteIndir(id) {
    const kayit = queue.find((k) => k.id === id);
    if (!kayit) return;

    try {
        const blob = await receteBlobOlustur(kayit);
        const ad = "Recete-" + kayit.receteNo + ".pdf";
        const sonuc = await dosyaIndir(blob, ad);
        if (sonuc === "declined") {
            mesajGoster("PDF indirme iptal edildi.", "info");
        } else {
            mesajGoster("PDF hazırlandı: " + ad, "success");
        }
    } catch (e) {
        mesajGoster("PDF oluşturulamadı.", "error");
    }
}

function receteYazdir(id) {
    const kayit = queue.find((k) => k.id === id);
    if (!kayit) return;

    receteHazirla(kayit);
    try {
        window.print();
    } catch (e) {
        mesajGoster("Bu tarayıcı yazdırmaya izin vermedi.", "error");
    }
}

// ---------- Kuyruğu temizle (iki adımlı onay) ----------
function temizleSifirla() {
    btnTemizle.textContent = "Kuyruğu Temizle";
    btnTemizle.classList.remove("confirm");
    clearTimeout(temizleOnayTimer);
    temizleOnayTimer = null;
}

btnTemizle.addEventListener("click", () => {
    if (queue.length === 0) {
        mesajGoster("Temizlenecek kayıt yok.", "info");
        return;
    }

    if (!temizleOnayTimer) {
        btnTemizle.textContent = "Emin misin? Tekrar tıkla";
        btnTemizle.classList.add("confirm");
        temizleOnayTimer = setTimeout(temizleSifirla, 3500);
        return;
    }

    temizleSifirla();
    formuSifirla();
    queue = [];
    kayitId = 1;   // Yeni gün: sıra numaraları 1'den başlar
    kaydet();
    mesajGoster("Tüm kuyruk temizlendi.", "info");
    render();
});

// ---------- Arama ve filtre ----------
arama.addEventListener("input", render);
filtre.addEventListener("change", render);

// ---------- Tema ----------
function temaUygula(tema) {
    document.documentElement.setAttribute("data-theme", tema);
    btnTema.textContent = tema === "dark" ? "☀" : "☾";
}

function temaBaslat() {
    let tema = null;
    try {
        tema = localStorage.getItem(THEME_KEY);
    } catch (e) {
        tema = null;
    }
    if (!tema) {
        tema = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    temaUygula(tema);
}

btnTema.addEventListener("click", () => {
    const yeni = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    temaUygula(yeni);
    try {
        localStorage.setItem(THEME_KEY, yeni);
    } catch (e) {
        // Önemli değil.
    }
});

// ---------- Bekleme süresi ----------
function sureYaz(dk) {
    if (dk < 60) return dk + " dk";
    const sa = Math.floor(dk / 60);
    const kalan = dk % 60;
    return sa + " sa" + (kalan ? " " + kalan + " dk" : "");
}

function bekleHesapla(saat) {
    const parca = saat.split(":");
    const hedef = new Date();
    hedef.setHours(Number(parca[0]), Number(parca[1]), 0, 0);
    const fark = Math.round((hedef - new Date()) / 60000);

    if (fark > 15) return { metin: sureYaz(fark) + " sonra", sinif: "ok" };
    if (fark > 0) return { metin: sureYaz(fark) + " sonra", sinif: "soon" };
    if (fark === 0) return { metin: "Şimdi", sinif: "soon" };
    return { metin: sureYaz(-fark) + " gecikti", sinif: "late" };
}

function beklemeUygula(oge) {
    const b = bekleHesapla(oge.dataset.saat);
    oge.className = "wait " + b.sinif;
    oge.textContent = b.metin;
}

function beklemeGuncelle() {
    document.querySelectorAll(".wait[data-saat]").forEach(beklemeUygula);
}

// ---------- Çizim ----------
function ozetGuncelle() {
    const teslim = queue.filter((k) => k.teslim).length;
    document.getElementById("statToplam").textContent = queue.length;
    document.getElementById("statBekleyen").textContent = queue.length - teslim;
    document.getElementById("statTeslim").textContent = teslim;
}

function satirOlustur(kayit) {
    const li = document.createElement("li");
    li.className = "item" + (kayit.teslim ? " done" : "") + (kayit.id === duzenleId ? " editing" : "");

    const saat = document.createElement("div");
    saat.className = "time";
    saat.textContent = kayit.saat;

    const bilgi = document.createElement("div");
    bilgi.className = "info";

    const ad = document.createElement("div");
    ad.className = "name";
    ad.textContent = kayit.adSoyad;

    const meta = document.createElement("div");
    meta.className = "meta";

    const rozet = document.createElement("span");
    rozet.className = "badge " + (BADGE_SINIFI[kayit.kategori] || "badge-diger");
    rozet.textContent = kayit.kategori;

    const ilac = document.createElement("span");
    ilac.className = "ilac";
    ilac.textContent = kayit.ilac || "";

    const recete = document.createElement("span");
    recete.textContent = "Reçete #" + kayit.receteNo;

    const sira = document.createElement("span");
    sira.className = "sira";
    sira.textContent = "Sıra " + siraYaz(kayit);

    meta.append(sira, rozet);
    if (kayit.ilac) meta.append(ilac);
    meta.append(recete);

    // Bekleyen kayıtlarda randevuya kalan veya geciken süre gösterilir.
    if (!kayit.teslim) {
        const bekle = document.createElement("span");
        bekle.dataset.saat = kayit.saat;
        beklemeUygula(bekle);
        meta.append(bekle);
    }
    bilgi.append(ad, meta);

    const butonlar = document.createElement("div");
    butonlar.className = "row-actions";

    const btnPdf = document.createElement("button");
    btnPdf.type = "button";
    btnPdf.className = "mini pdf";
    btnPdf.textContent = "PDF indir";
    btnPdf.onclick = function () {
        receteIndir(kayit.id);
    };

    const btnYazdir = document.createElement("button");
    btnYazdir.type = "button";
    btnYazdir.className = "mini print";
    btnYazdir.textContent = "Yazdır";
    btnYazdir.onclick = function () {
        receteYazdir(kayit.id);
    };

    const btnDuzenle = document.createElement("button");
    btnDuzenle.type = "button";
    btnDuzenle.className = "mini edit";
    btnDuzenle.textContent = "Düzenle";
    btnDuzenle.onclick = function () {
        duzenlemeyiBaslat(kayit.id);
    };

    const btnDurum = document.createElement("button");
    btnDurum.type = "button";
    btnDurum.className = "mini ok";
    btnDurum.textContent = kayit.teslim ? "Geri al" : "Teslim edildi";
    btnDurum.onclick = function () {
        durumDegistir(kayit.id);
    };

    const btnSil = document.createElement("button");
    btnSil.type = "button";
    btnSil.className = "mini del";
    btnSil.textContent = "Sil";
    btnSil.onclick = function () {
        kaydiSil(kayit.id);
    };

    butonlar.append(btnPdf, btnYazdir, btnDuzenle, btnDurum, btnSil);
    li.append(saat, bilgi, butonlar);
    return li;
}

function render() {
    ozetGuncelle();
    list.innerHTML = "";

    const aranan = arama.value.trim().toLocaleLowerCase("tr");
    const kategori = filtre.value;

    // Saate göre sırala (eşitse eklenme sırası)
    const gorunen = queue
        .filter((k) => !kategori || k.kategori === kategori)
        .filter((k) => {
            if (!aranan) return true;
            return k.adSoyad.toLocaleLowerCase("tr").includes(aranan) || k.receteNo.includes(aranan);
        })
        .sort((a, b) => a.saat.localeCompare(b.saat) || a.id - b.id);

    document.getElementById("sayac").textContent = gorunen.length + " kayıt";

    if (gorunen.length === 0) {
        const li = document.createElement("li");
        li.className = "empty";
        li.textContent = queue.length === 0 ? "Henüz kayıt yok." : "Aramayla eşleşen kayıt bulunamadı.";
        list.appendChild(li);
        return;
    }

    for (let i = 0; i < gorunen.length; i++) {
        list.appendChild(satirOlustur(gorunen[i]));
    }
}

// ---------- Başlangıç ----------
temaBaslat();
yukle();
render();
setInterval(beklemeGuncelle, 30000);
