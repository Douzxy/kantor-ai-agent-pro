// Pemutar musik kantor: BGM instrumental bawaan (Web Audio), file MP3 lokal (IndexedDB), kontrol volume, & Spotify Embed.

const KEY_VOL = 'kantorai.music.vol';
const KEY_SPOTIFY = 'kantorai.music.spotify';
const DB_NAME = 'kantorai_music_db';
const DB_STORE = 'tracks';

const BUILTIN_TRACKS = [
  { id: 'lofi', title: 'Lo-Fi Chill Beats', kind: 'synth', tempo: 480, notes: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 293.66], bass: [130.81, 130.81, 110.0, 110.0, 87.31, 87.31, 98.0, 98.0], wave: 'triangle' },
  { id: 'ambient', title: 'Ambient Synth Coding', kind: 'synth', tempo: 720, notes: [220.0, 261.63, 329.63, 392.0, 329.63, 293.66], bass: [110.0, 110.0, 87.31, 98.0, 110.0, 98.0], wave: 'sine' },
  { id: 'focus', title: 'Deep Focus Pulse', kind: 'synth', tempo: 580, notes: [196.0, 246.94, 293.66, 392.0, 329.63, 246.94], bass: [98.0, 98.0, 130.81, 130.81, 110.0, 98.0], wave: 'sine' },
  { id: 'rooftop', title: 'Rooftop Sunset Groove', kind: 'synth', tempo: 430, notes: [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63], bass: [146.83, 146.83, 116.54, 116.54, 130.81, 130.81, 98.0, 110.0], wave: 'triangle' },
];

export function toSpotifyEmbed(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/open\.spotify\.com\/(?:intl-[^/]+\/)?(playlist|album|track|episode|show)\/([a-zA-Z0-9]+)/);
  if (m) return `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`;
  const uri = s.match(/^spotify:(playlist|album|track|episode|show):([a-zA-Z0-9]+)$/);
  if (uri) return `https://open.spotify.com/embed/${uri[1]}/${uri[2]}?utm_source=generator&theme=0`;
  return '';
}

function openMusicDb() {
  return new Promise((resolve) => {
    if (!window.indexedDB) return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function loadSavedFiles() {
  const db = await openMusicDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function saveTrackFile(entry) {
  const db = await openMusicDb();
  if (!db) return;
  try {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(entry);
  } catch { /* abaikan */ }
}

export function initMusic({ onChange } = {}) {
  const els = {
    play: document.getElementById('music-play'),
    next: document.getElementById('music-next'),
    title: document.getElementById('music-title'),
    mute: document.getElementById('music-mute'),
    vol: document.getElementById('music-vol'),
    volPct: document.getElementById('music-vol-pct'),
    toggle: document.getElementById('btn-playlist'),
    drawer: document.getElementById('music-drawer'),
    close: document.getElementById('music-close'),
    list: document.getElementById('music-list'),
    files: document.getElementById('music-files'),
    addFiles: document.getElementById('btn-add-mp3'),
    spotifyInput: document.getElementById('spotify-url'),
    spotifyBtn: document.getElementById('btn-spotify-load'),
    spotifyClear: document.getElementById('btn-spotify-clear'),
    spotifyReload: document.getElementById('btn-spotify-reload'),
    spotifyWrap: document.getElementById('spotify-embed'),
  };
  if (!els.play) return;

  const tracks = [...BUILTIN_TRACKS];
  let idx = 0;
  let playing = false;
  let spotifyActive = false;
  let spotifyPlaying = false;
  let spotifyTitle = 'Spotify Playlist';
  let volume = Number(localStorage.getItem(KEY_VOL) ?? 0.5);
  if (!Number.isFinite(volume) || volume < 0 || volume > 1) volume = 0.5;
  let lastNonZeroVol = volume > 0.01 ? volume : 0.5;
  els.vol.value = String(volume);

  // Audio element untuk file MP3/audio lokal
  const audio = new Audio();
  audio.volume = volume;
  audio.muted = volume <= 0.001;
  audio.addEventListener('ended', () => nextTrack());

  // Web Audio API untuk BGM instrumental bawaan
  let ctx = null;
  let masterGain = null;
  let timer = null;
  let step = 0;

  function notifyChange() {
    const cur = tracks[idx];
    const isPlaying = playing || spotifyPlaying;
    const title = spotifyPlaying ? spotifyTitle : (cur ? cur.title : 'Musik Kantor');
    onChange?.({ playing: isPlaying, title });
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(volume <= 0.001 ? 0 : volume * 0.7, ctx.currentTime);
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function stopSynth() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function playTone(ac, freq, wave, gainPeak, durationSec, atTime) {
    if (volume <= 0.001) return;
    const osc = ac.createOscillator();
    const env = ac.createGain();
    const scaledPeak = Math.max(0.0002, gainPeak * (0.15 + 0.85 * volume));
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, atTime);
    env.gain.setValueAtTime(0.0001, atTime);
    env.gain.exponentialRampToValueAtTime(scaledPeak, atTime + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, atTime + durationSec);
    osc.connect(env);
    env.connect(masterGain);
    osc.start(atTime);
    osc.stop(atTime + durationSec + 0.02);
  }

  function startSynth(track) {
    stopSynth();
    const ac = ensureCtx();
    if (!ac) return;
    step = 0;
    const playNote = () => {
      if (!playing || tracks[idx]?.id !== track.id) return;
      const now = ac.currentTime;
      const dur = (track.tempo / 1000) * 0.92;
      const freq = track.notes[step % track.notes.length];
      playTone(ac, freq, track.wave, 0.52, dur, now);
      if (track.bass && step % 2 === 0) {
        const bassFreq = track.bass[step % track.bass.length];
        playTone(ac, bassFreq, 'sine', 0.35, dur * 1.5, now);
      }
      step += 1;
    };
    playNote();
    timer = setInterval(playNote, track.tempo);
  }

  function syncVolumeUI() {
    const pct = Math.round(volume * 100);
    if (els.vol) els.vol.value = String(volume);
    if (els.volPct) {
      els.volPct.textContent = `${pct}%`;
      els.volPct.title = spotifyActive
        ? 'Volume BGM/MP3 (Spotify embed mengikuti kontrol volume sistem/Spotify kecuali 0% untuk mute)'
        : `Volume ${pct}%`;
    }
    if (els.mute) {
      const ic = volume <= 0.001 ? 'fa-volume-xmark' : volume < 0.5 ? 'fa-volume-low' : 'fa-volume-high';
      els.mute.innerHTML = `<i class="fa-solid ${ic}" aria-hidden="true"></i>`;
      els.mute.setAttribute('aria-pressed', String(volume <= 0.001));
    }
  }

  function applyVolume(v) {
    const parsed = Number(v);
    volume = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0.5;
    if (volume > 0.01) lastNonZeroVol = volume;
    audio.volume = volume;
    audio.muted = volume <= 0.001;
    if (masterGain && ctx) {
      if (playing && ctx.state === 'suspended') ctx.resume().catch(() => {});
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setValueAtTime(volume <= 0.001 ? 0 : volume * 0.7, ctx.currentTime);
    }
    if (spotifyActive && volume <= 0.001) {
      const iframe = els.spotifyWrap?.querySelector('iframe');
      try { iframe?.contentWindow?.postMessage({ command: 'pause' }, 'https://open.spotify.com'); } catch { /* abaikan */ }
    }
    syncVolumeUI();
    try { localStorage.setItem(KEY_VOL, String(volume)); } catch { /* abaikan */ }
  }

  function syncUI() {
    const cur = tracks[idx];
    const barPlaying = playing || spotifyPlaying;
    els.play.innerHTML = barPlaying ? '<i class="fa-solid fa-pause" aria-hidden="true"></i>' : '<i class="fa-solid fa-play" aria-hidden="true"></i>';
    els.play.setAttribute('aria-label', barPlaying ? 'Jeda musik' : 'Putar musik');
    els.title.textContent = spotifyPlaying ? spotifyTitle : (cur ? cur.title : 'Tidak ada lagu');
    renderList();
    notifyChange();
  }

  function playCurrent() {
    const cur = tracks[idx];
    if (!cur) return;
    spotifyPlaying = false;
    playing = true;
    if (cur.kind === 'file') {
      stopSynth();
      if (audio.src !== cur.url) audio.src = cur.url;
      audio.volume = volume;
      audio.play().catch(() => { playing = false; syncUI(); });
    } else {
      audio.pause();
      startSynth(cur);
    }
    syncUI();
  }

  function pauseCurrent() {
    playing = false;
    spotifyPlaying = false;
    stopSynth();
    audio.pause();
    syncUI();
  }

  function nextTrack() {
    if (!tracks.length) return;
    idx = (idx + 1) % tracks.length;
    if (playing) playCurrent();
    else syncUI();
  }

  function renderList() {
    els.list.innerHTML = '';
    tracks.forEach((t, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'track-item';
      b.setAttribute('aria-current', String(i === idx && !spotifyPlaying));
      const badge = t.kind === 'file' ? 'MP3' : 'BGM';
      b.innerHTML = `<span class="track-badge">${badge}</span><span class="track-name"></span>`;
      b.querySelector('.track-name').textContent = t.title;
      b.addEventListener('click', () => {
        idx = i;
        playCurrent();
      });
      els.list.appendChild(b);
    });
  }

  function loadSpotify(url) {
    const embed = toSpotifyEmbed(url);
    if (!embed) {
      els.spotifyWrap.innerHTML = '<p class="spotify-err">Link Spotify tidak valid. Tempel link playlist/album/track dari open.spotify.com.</p>';
      return;
    }
    spotifyActive = true;
    const typeMatch = embed.match(/\/embed\/([^/]+)\//);
    spotifyTitle = typeMatch ? `Spotify ${typeMatch[1]}` : 'Spotify Playlist';
    els.spotifyWrap.innerHTML = `<iframe src="${embed}" width="100%" height="352" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
    els.spotifyClear.hidden = false;
    if (els.spotifyReload) els.spotifyReload.hidden = false;
    try { localStorage.setItem(KEY_SPOTIFY, url.trim()); } catch { /* abaikan */ }
  }

  // Dengarkan event playback dari iframe Spotify Embed untuk menyinkronkan suasana musik kantor
  window.addEventListener('message', (e) => {
    if (!spotifyActive || !String(e.origin || '').includes('spotify.com')) return;
    let data = e.data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch { return; }
    }
    if (!data || data.type !== 'playback_update' || !data.payload) return;
    const isNowPlaying = data.payload.isPaused === false;
    if (isNowPlaying) {
      if (playing) {
        playing = false;
        stopSynth();
        audio.pause();
      }
      if (!spotifyPlaying) {
        spotifyPlaying = true;
        syncUI();
      }
    } else if (spotifyPlaying) {
      spotifyPlaying = false;
      syncUI();
    }
  });

  // ---------- events ----------
  els.play.addEventListener('click', () => (playing || spotifyPlaying ? pauseCurrent() : playCurrent()));
  els.next.addEventListener('click', nextTrack);
  els.vol.addEventListener('input', (e) => applyVolume(e.target.value));
  els.vol.addEventListener('change', (e) => applyVolume(e.target.value));
  els.mute?.addEventListener('click', () => applyVolume(volume <= 0.001 ? lastNonZeroVol : 0));
  syncVolumeUI();

  els.toggle.addEventListener('click', () => {
    const open = els.drawer.hidden;
    els.drawer.hidden = !open;
    els.toggle.setAttribute('aria-pressed', String(open));
  });
  els.close.addEventListener('click', () => {
    els.drawer.hidden = true;
    els.toggle.setAttribute('aria-pressed', 'false');
  });

  els.addFiles.addEventListener('click', () => els.files.click());
  els.files.addEventListener('change', async (e) => {
    const chosen = [...(e.target.files || [])];
    if (!chosen.length) return;
    const firstNew = tracks.length;
    for (const file of chosen) {
      const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const title = file.name.replace(/\.[^.]+$/, '');
      tracks.push({
        id,
        title,
        kind: 'file',
        url: URL.createObjectURL(file),
      });
      await saveTrackFile({ id, title, blob: file });
    }
    idx = firstNew;
    playCurrent();
    els.files.value = '';
  });

  els.spotifyBtn.addEventListener('click', () => loadSpotify(els.spotifyInput.value));
  els.spotifyReload?.addEventListener('click', () => {
    const curUrl = els.spotifyInput.value || localStorage.getItem(KEY_SPOTIFY) || '';
    if (curUrl) loadSpotify(curUrl);
  });
  els.spotifyInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      loadSpotify(els.spotifyInput.value);
    }
  });
  els.spotifyClear.addEventListener('click', () => {
    spotifyActive = false;
    spotifyPlaying = false;
    els.spotifyWrap.innerHTML = '';
    els.spotifyInput.value = '';
    els.spotifyClear.hidden = true;
    if (els.spotifyReload) els.spotifyReload.hidden = true;
    try { localStorage.removeItem(KEY_SPOTIFY); } catch { /* abaikan */ }
    syncUI();
  });

  // Muat kembali file MP3 tersimpan dari IndexedDB
  loadSavedFiles().then((saved) => {
    if (!saved.length) return;
    for (const item of saved) {
      if (!item?.blob) continue;
      tracks.push({
        id: item.id,
        title: item.title,
        kind: 'file',
        url: URL.createObjectURL(item.blob),
      });
    }
    renderList();
  });

  // Muat Spotify terakhir jika pernah dipasang
  const savedSpotify = localStorage.getItem(KEY_SPOTIFY);
  if (savedSpotify) {
    els.spotifyInput.value = savedSpotify;
    loadSpotify(savedSpotify);
  }

  syncUI();
}
