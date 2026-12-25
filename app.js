const DB_NAME = "ArsipDoaDB";
const DB_VERSION = 1;
const STORE_NAME = "doa";
let db;

// Buka atau buat database IndexedDB
function initDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

// Tambah doa ke IndexedDB
function simpanDoa(item) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

// Ambil semua doa dari IndexedDB
function ambilSemuaDoa() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = (e) => reject(e.target.error);
  });
}

// Hapus doa dari IndexedDB
function hapusDoaDB(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

// Submit Form
document.getElementById("formDoa").addEventListener("submit", async (e) => {
  e.preventDefault();
  const judul = document.getElementById("judul").value.trim();
  const kategori = document.getElementById("kategori").value;
  const teks = document.getElementById("isiTeks").value.trim();
  const file = document.getElementById("fileInput").files[0];

  if (!teks && !file) {
    alert("Isi teks doa atau pilih file gambar/PDF terlebih dahulu.");
    return;
  }

  let fileData = null;
  let fileType = "";
  let fileName = "";

  if (file) {
    fileType = file.type;
    fileName = file.name;
    fileData = await file.arrayBuffer();
  }

  const item = {
    id: "D-" + Date.now(),
    judul,
    kategori,
    teks,
    fileData,
    fileType,
    fileName,
    tanggal: new Date().toLocaleDateString("id-ID")
  };

  await simpanDoa(item);
  document.getElementById("formDoa").reset();
  renderDoa();
});

// Tampilkan Daftar Doa
async function renderDoa() {
  const q = document.getElementById("cariDoa").value.toLowerCase();
  const kat = document.getElementById("filterKategori").value;
  const semua = await ambilSemuaDoa();

  const hasil = semua
    .sort((a, b) => b.id.localeCompare(a.id))
    .filter((d) => {
      const cocokTeks = !q || d.judul.toLowerCase().includes(q) || (d.teks || "").toLowerCase().includes(q);
      const cocokKat = !kat || d.kategori === kat;
      return cocokTeks && cocokKat;
    });

  const list = document.getElementById("daftarDoa");
  if (hasil.length === 0) {
    list.innerHTML = `<p style="text-align:center; color:#64748b; padding:1.5rem;">Belum ada doa tersimpan.</p>`;
    return;
  }

  list.innerHTML = hasil.map((d) => {
    const jenis = d.fileType
      ? (d.fileType.includes("pdf") ? "PDF" : "Gambar")
      : "Teks";
    return `
      <div class="doa-item">
        <div>
          <strong>${d.judul}</strong>
          <div class="doa-meta">${d.kategori} • ${jenis} • ${d.tanggal}</div>
        </div>
        <div class="doa-actions">
          <button class="btn btn-primary btn-sm" onclick="bukaDoa('${d.id}')">Buka</button>
          <button class="btn btn-danger btn-sm" onclick="hapusDoa('${d.id}')">Hapus</button>
        </div>
      </div>
    `;
  }).join("");
}

// Buka Viewer (Teks / Gambar / PDF)
let activeBlobUrl = null;
async function bukaDoa(id) {
  const semua = await ambilSemuaDoa();
  const d = semua.find((x) => x.id === id);
  if (!d) return;

  document.getElementById("viewerTitle").textContent = d.judul;
  const body = document.getElementById("viewerContent");
  body.innerHTML = "";

  if (d.teks) {
    const pre = document.createElement("pre");
    pre.textContent = d.teks;
    body.appendChild(pre);
  }

  if (d.fileData) {
    const blob = new Blob([d.fileData], { type: d.fileType });
    activeBlobUrl = URL.createObjectURL(blob);

    if (d.fileType.includes("pdf")) {
      const iframe = document.createElement("iframe");
      iframe.src = activeBlobUrl;
      body.appendChild(iframe);
    } else if (d.fileType.startsWith("image/")) {
      const img = document.createElement("img");
      img.src = activeBlobUrl;
      body.appendChild(img);
    }
  }

  document.getElementById("modalViewer").classList.remove("hidden");
}

function tutupViewer() {
  document.getElementById("modalViewer").classList.add("hidden");
  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
}

async function hapusDoa(id) {
  if (confirm("Yakin ingin menghapus doa ini?")) {
    await hapusDoaDB(id);
    renderDoa();
  }
}

// Daftarkan Service Worker agar bisa Offline
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

initDB().then(renderDoa);