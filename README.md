<div align="center">

# Douzxy IT — Kantor AI Agent Pro

**Interactive 3D Isometric AI Office Simulation & Local Agentic Orchestration Platform**  
Simulasi kantor isometrik 3D interaktif berbasis **Three.js + Express + OpenClaw 2.0** berisi **15 karyawan AI spesialis IT lintas 8 divisi** dalam gedung 3 lantai. Anda berperan sebagai **Bos / Head of IT** yang dapat memberi perintah, mendelegasikan tugas coding langsung ke workspace lokal, memantau To-Do & Git Diff, maupun berjalan sendiri berkeliling kantor sebagai avatar 3D.

[![Three.js](https://img.shields.io/badge/Three.js-r128-black?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org)
[![Vite](https://img.shields.io/badge/Vite-v5.4-646cff?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-v4.21-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![OpenClaw](https://img.shields.io/badge/Engine-OpenClaw_2.0-ff6b00?style=flat-square)](https://github.com)
[![License](https://img.shields.io/badge/License-MIT-emerald?style=flat-square)](LICENSE)

</div>

---

## 📌 Tentang Aplikasi

**Douzxy IT — Kantor AI Agent Pro** menghadirkan pengalaman visual unik dalam mengelola agen AI developer lokal. Alih-alih sekadar tampilan chat CLI atau terminal yang kaku, seluruh tim pengembangan disimulasikan secara hidup dalam gedung voxel 3D setinggi 3 lantai lengkap dengan meja kerja, server rack, mushola, pantry, serta rooftop santai.

Sebagai pimpinan IT, Anda memiliki kebebasan penuh:
1. **Mode Komando**: Memantau aktivitas seluruh lantai, mengawasi alur kerja sprint, dan memicu delegasi otomatis.
2. **Mode Jalan (Boss Avatar)**: Berkeliling langsung menyapa karyawan, duduk santai di Sky Rooftop, atau sholat berjamaah di Mushola Al-Qalam sembari memantau progres eksekusi kode proyek Anda secara real-time.

---

## 📸 Dokumentasi & Preview Visual

<div align="center">

### 1. Tampilan Gedung 3 Lantai (Overview Tower)
<img src="docs/screenshots/overview-tower.jpg" alt="Douzxy IT Tower Overview" width="850" style="border-radius: 16px; box-shadow: 0 16px 36px rgba(15,23,42,0.18); margin: 16px 0; border: 1px solid #334155;"/>
<p><em>Pemandangan isometrik 3 lantai: Lantai 1 (PM & Design), Lantai 2 (Core Engineering), Lantai 3 (AI Lab, Meeting, Mushola & Rooftop).</em></p>

<br/>

### 2. Mode Jalan (Boss Avatar di Lantai 2 — Core Engineering)
<img src="docs/screenshots/boss-mode-floor2.jpg" alt="Mode Jalan Boss Avatar di Lt. 2" width="850" style="border-radius: 16px; box-shadow: 0 16px 36px rgba(15,23,42,0.18); margin: 16px 0; border: 1px solid #334155;"/>
<p><em>Kendali karakter Bos secara bebas dengan collision detection, sistem lift 3 lantai, dan cutaway dinding otomatis.</em></p>

<br/>

### 3. Interaksi Langsung & Chat Agent di Ruang Kerja
<img src="docs/screenshots/boss-chat-interaction.jpg" alt="Interaksi & Chat Agent" width="850" style="border-radius: 16px; box-shadow: 0 16px 36px rgba(15,23,42,0.18); margin: 16px 0; border: 1px solid #334155;"/>
<p><em>Tekan <code>E</code> untuk menyapa karyawan terdekat, menugaskan task coding, membaca file, atau menjalankan terminal lokal.</em></p>

</div>

---

## 🏢 Struktur Organisasi Gedung & Roster Agent

Setiap agen memiliki persona mendalam, spesialisasi teknis, jadwal ibadah/istirahat, serta meja kerja khusus:

| Lantai | Divisi / Ruangan | Personel & Jabatan | Fasilitas Khusus |
|:---:|---|---|---|
| **Lt. 1** | **PM & System Analyst** | • **Meja Komando PM** *(Leader Sprint)*<br/>• **Sari Wulandari** *(System Analyst)* | Papan Sprint, Whiteboard Analisis |
| **Lt. 1** | **UI/UX Design** | • **Putri Maharani** *(Lead Product Designer)* | Moodboard Desain, Monitor Resolusi Tinggi |
| **Lt. 1** | **QA & Testing** | • **Dewi Kartika** *(Lead QA Automation)* | Test Matrix Dashboard, Device Testing Bed |
| **Lt. 1** | **Kitchen & Dining** | *Area Santai Tim & Pantry* | Mesin Kopi, Kulkas, Snack, Dining Table |
| **Lt. 2** | **Backend Engineering** | • **Arief Setiawan** *(Backend Lead)*<br/>• **Bagas Nugroho** *(Fullstack)*<br/>• **Reza Kurniawan** *(DB & Caching)* | Database Terminal, Local Cache Monitor |
| **Lt. 2** | **Frontend Engineering**| • **Tari Susanti** *(Frontend Lead)*<br/>• **Yoga Pratama** *(UI Styling & WebGL)* | Component Inspector, Live Browser View |
| **Lt. 2** | **Mobile Development** | • **Bayu Firmansyah** *(Mobile Lead)*<br/>• **Rendi Gunawan** *(iOS & Android)* | Rak Device Simulator, Emulators |
| **Lt. 2** | **DevOps & Cloud** | • **Hendra Wijaya** *(DevOps Lead)*<br/>• **Maya Anggraini** *(SecOps & SRE)* | Server Rack 3D, Monitoring Grafana |
| **Lt. 3** | **Data & AI Engineering**| • **Kirana Dewanti** *(Lead AI & LLM)*<br/>• **Aldiansyah Putra** *(Data & BI)* | Neural Net Cluster, Vector DB Node |
| **Lt. 3** | **Ruang Meeting** | *Konferensi Lintas Divisi* | Meja Oval 7 Kursi, Proyektor Sprint |
| **Lt. 3** | **Mushola Al-Qalam** | *Sarana Ibadah Sholat 5 Waktu* | Mihrab, Sajadah Berjamaah, Tempat Wudhu |
| **Lt. 3** | **Sky Rooftop** | *Lounge Outdoor & Refreshing* | Pergola Kayu, Sofa Empuk, Sky Bar, Sound System |

---

## 🚀 Fitur Unggulan OpenClaw 2.0 Engine

### 1. Akses Workspace & Eksekusi Perintah Lokal
* **File Operations**: Agent dapat membaca (`read_file`), menulis berkas baru (`write_file`), melakukan pengeditan blok presisi (`edit_file`), dan merinci direktori (`list_files`).
* **Terminal Command Execution**: Menjalankan build, test, instalasi package, dan perintah shell lokal (`run_command`) di lingkungan aman Anda.
* **Inspect Localhost**: Kemampuan mengetes endpoint lokal seperti `http://localhost:3000` atau `http://localhost:5173` (`fetch_url`).

### 2. Delegasi Tugas Lintas Divisi (Multi-Agent Swarm)
* Saat Anda memberi tugas besar ke Komando PM, PM dapat memecah pekerjaan dan mendelegasikannya ke divisi yang tepat.
* **Visual Handover Animation**: Karakter 3D PM akan berjalan menghampiri meja Backend atau Frontend untuk menyerahkan dokumen tugas secara visual.

### 3. Memori Proyek Bersama (`.openclaw-memory.md`)
* Sinkronisasi status pengerjaan antar agen. Skema database yang dibuat oleh divisi Backend langsung dipahami oleh divisi Frontend dan QA tanpa kehilangan konteks.

### 4. Git Diff Viewer & Undo Perubahan 1-Klik
* Indikator status Git real-time di topbar.
* Tinjau perbedaan baris kode berwarna merah/hijau sebelum diterapkan.
* Tombol revert sekali klik untuk membatalkan modifikasi yang tidak diinginkan.

---

## 🎮 Panduan Kontrol & Navigasi

| Tombol / Tombol Pintas | Aksi Navigasi |
|:---:|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> / Panah | Berjalan mengelilingi kantor relatif terhadap sudut kamera |
| <kbd>Shift</kbd> | Berlari lebih cepat |
| <kbd>E</kbd> / <kbd>Enter</kbd> | Berinteraksi / sapa karyawan terdekat untuk membuka sesi chat |
| <kbd>F</kbd> | Sholat di Mushola, wudhu, duduk di kursi/sofa, seduh kopi di pantry |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | Memilih lantai tujuan saat berada di area Lift |
| <kbd>Q</kbd> / <kbd>Z</kbd> | Memutar sudut kamera isometrik (*atau `Q` menutup jendela chat*) |
| <kbd>R</kbd> | Reset sudut kamera ke belakang posisi karakter Bos |
| <kbd>M</kbd> | Buka / tutup panel daftar seluruh karyawan |
| <kbd>B</kbd> | Buka papan To-Do list proyek |
| <kbd>C</kbd> | Panggil cepat chat Komando PM |
| <kbd>V</kbd> | Nyalakan / ganti musik santai (BGM) |
| <kbd>?</kbd> / <kbd>H</kbd> | Buka jendela panduan kontrol lengkap |

---

## 💻 Kebutuhan Sistem

| Komponen | Spesifikasi Minimal | Rekomendasi |
| :--- | :--- | :--- |
| **Node.js** | `>= 20.x` | `Node.js 22 LTS` |
| **RAM** | Minimal 4 GB | 8 GB / 16 GB |
| **GPU / WebGL** | Browser dengan akselerasi hardware | Chrome / Edge / Firefox terbaru |
| **Model AI Backend** | OpenAI API / 9router / Ollama / llama.cpp | Model berkemampuan Tool Calling yang stabil |

---

## 🛠️ Langkah Instalasi & Menjalankan

### 1. Kloning Repositori
```bash
git clone https://github.com/Douzxy/kantor-ai-agent-pro.git
cd kantor-ai-agent-pro
```

### 2. Pasang Dependensi
```bash
npm install
```

### 3. Konfigurasi Variabel Lingkungan (`.env`)
Salin templat konfigurasi:
```bash
cp env.example .env
```
Buka file `.env` dan atur API key provider AI Anda (misal model lokal 9router, Ollama, LM Studio, OpenAI, atau Claude).

### 4. Jalankan Server Aplikasi
```bash
npm run dev
```
Buka peramban Anda dan kunjungi: **http://localhost:5173**

### 5. Kompilasi Produksi
```bash
npm run build
npm start
```

---

## 📂 Struktur Direktori Proyek

```text
kantor-ai-agent-local/
├── docs/                       # Dokumentasi grafis & tangkapan layar visual
│   └── screenshots/            # Gambar dokumentasi gedung 3D, mode jalan, & chat
├── shared/
│   └── roster.js               # Data 8 divisi & 15 karyawan AI spesialis
├── server/
│   ├── index.js                # Server Express, websocket/SSE, REST API & workspace bridge
│   ├── hermes.js               # OpenClaw 2.0 Agentic Engine (tool calling & workspace)
│   ├── delegate.js             # Logika delegasi & hand-off tugas antar divisi
│   ├── local.js                # Adapter model lokal (OpenAI / Ollama / 9router / llama.cpp)
│   └── prompts.js              # Prompt sistem & persona unik tiap karakter AI
├── src/
│   ├── main.js                 # Orkestrasi antarmuka, To-Do auto-pilot, shortcut keyboard
│   ├── boss.js                 # Controller Boss Avatar (collision, lift, duduk, sholat)
│   ├── office.js               # Arsitektur gedung 3 lantai, furnitur, spot interaksi
│   ├── character.js            # Model voxel 3D, rigging, animasi jalan & props
│   ├── furniture.js            # Objek 3D meja, kursi, server rack, mihrab, pergola
│   ├── stage.js                # Three.js scene, kamera isometrik, follow cam & raycasting
│   ├── chat.js                 # Logika streaming chat & visualisasi tool execution
│   ├── panel.js                # Panel detail agent & riwayat percakapan
│   ├── music.js                # Audio BGM player & playlist ambient kantor
│   ├── tags.js                 # Label nama melayang di atas kepala karakter
│   └── style.css               # Styling UI antarmuka, HUD & dialog modal
├── index.html                  # HTML entrypoint, HUD mode jalan, modal controls & Git
├── package.json                # Dependensi proyek
└── vite.config.js              # Konfigurasi bundler Vite
```

---

## 📄 Lisensi

Proyek ini dilisensikan di bawah [MIT License](LICENSE).  
Bebas dimodifikasi dan dikembangkan untuk eksplorasi simulasi multi-agent dan ruang kerja visual masa depan.
