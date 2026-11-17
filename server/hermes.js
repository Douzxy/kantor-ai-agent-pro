import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { arch, cpus, freemem, homedir, platform, release, totalmem } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', '.next', '.nuxt', '__pycache__', '.venv', 'venv', 'coverage']);
const PROJECT_MARKERS = ['package.json', '.git', 'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'composer.json', 'Makefile'];

function clampText(text, maxChars = 6000) {
  const s = String(text ?? '');
  if (s.length <= maxChars) return s;
  return `${s.slice(0, maxChars)}\n... [truncated ${s.length - maxChars} chars]`;
}

// ---------- Memori Proyek Bersama (.openclaw-memory.md, fallback .kantor-memory.md) ----------
export function getMemoryFilePath(workspace) {
  return path.join(path.resolve(workspace || process.cwd()), '.openclaw-memory.md');
}

export function readProjectMemory(workspace) {
  const ws = path.resolve(workspace || process.cwd());
  const primary = getMemoryFilePath(ws);
  const legacy = path.join(ws, '.kantor-memory.md');
  const file = existsSync(primary) ? primary : (existsSync(legacy) ? legacy : primary);
  if (!existsSync(file)) return '';
  try {
    return readFileSync(file, 'utf8').trim();
  } catch {
    return '';
  }
}

export function saveProjectMemory(workspace, { section = 'Catatan Proyek', content = '', mode = 'append' } = {}) {
  const file = getMemoryFilePath(workspace);
  const cleanMode = String(mode || 'append').toLowerCase();
  const cleanSection = String(section || 'Catatan Proyek').trim().slice(0, 80) || 'Catatan Proyek';
  const cleanContent = String(content ?? '').trim();

  if (cleanMode === 'replace') {
    const trimmed = cleanContent.slice(0, 16000);
    writeFileSync(file, trimmed ? `${trimmed}\n` : '', 'utf8');
    return trimmed;
  }

  if (!cleanContent) {
    throw new Error('Parameter "content" wajib diisi untuk menyimpan memori.');
  }

  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const entry = `## ${cleanSection} (${stamp})\n${cleanContent}\n`;
  const existing = readProjectMemory(workspace);
  let next = existing ? `${existing}\n\n${entry}` : `# Memori Proyek Bersama\n\n${entry}`;
  if (next.length > 16000) {
    next = `... [catatan lama diringkas]\n\n${next.slice(-15500)}`;
  }
  writeFileSync(file, next.trimEnd() + '\n', 'utf8');
  return readProjectMemory(workspace);
}

// ---------- Git Status, Diff & Revert Workspace ----------
function mapGitStatusLabel(code) {
  if (code === '??') return 'Baru';
  if (code.includes('A')) return 'Ditambah';
  if (code.includes('D')) return 'Dihapus';
  if (code.includes('R')) return 'Rename';
  if (code.includes('U')) return 'Konflik';
  return 'Diubah';
}

export async function getGitStatus(workspace) {
  const ws = path.resolve(workspace || process.cwd());
  try {
    await execFileAsync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: ws, timeout: 6000 });
  } catch {
    return { isRepo: false, branch: '', files: [] };
  }

  let branch = 'HEAD';
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ws, timeout: 6000 });
    branch = stdout.trim() || 'HEAD';
  } catch {
    branch = 'HEAD';
  }

  const { stdout } = await execFileAsync('git', ['status', '--porcelain'], { cwd: ws, timeout: 10000, maxBuffer: 1024 * 1024 });
  const files = [];
  for (const rawLine of stdout.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    if (line.length < 4) continue;
    const code = line.slice(0, 2);
    let filePath = line.slice(3).trim();
    if (filePath.includes(' -> ')) {
      filePath = filePath.split(' -> ').pop().trim();
    }
    if (filePath.startsWith('"') && filePath.endsWith('"')) {
      filePath = filePath.slice(1, -1);
    }
    const firstSeg = filePath.replace(/\/+$/, '').split('/')[0];
    if (IGNORE_DIRS.has(firstSeg)) continue;
    files.push({
      path: filePath,
      code: code.trim() || 'M',
      status: mapGitStatusLabel(code),
    });
  }
  return { isRepo: true, branch, files };
}

export async function getGitDiff(workspace, filePath = '') {
  const ws = path.resolve(workspace || process.cwd());
  let rel = '';
  let resolved = '';
  if (filePath && String(filePath).trim()) {
    const target = resolveWorkspacePath(ws, String(filePath).trim());
    rel = target.rel;
    resolved = target.resolved;
  }

  const runDiff = async (args) => {
    try {
      const { stdout } = await execFileAsync('git', args, { cwd: ws, timeout: 10000, maxBuffer: 1024 * 1024 });
      return stdout || '';
    } catch {
      return '';
    }
  };

  let diff = rel ? await runDiff(['diff', 'HEAD', '--', rel]) : await runDiff(['diff', 'HEAD']);
  if (!diff) {
    diff = rel ? await runDiff(['diff', '--', rel]) : await runDiff(['diff']);
  }

  if (!diff && rel && resolved && existsSync(resolved)) {
    try {
      const { stdout: stOut } = await execFileAsync('git', ['status', '--porcelain', '--', rel], { cwd: ws, timeout: 6000 });
      if (stOut.startsWith('??')) {
        const st = statSync(resolved);
        if (st.isDirectory()) {
          return `Folder untracked: ${rel}`;
        }
        if (st.size > 256 * 1024) {
          return `--- /dev/null\n+++ b/${rel}\n@@ File baru terlalu besar untuk preview (${st.size} bytes) @@`;
        }
        const raw = readFileSync(resolved, 'utf8');
        const lines = raw.split('\n').slice(0, 300);
        const body = lines.map((l) => `+${l}`).join('\n');
        return `--- /dev/null\n+++ b/${rel}\n@@ -0,0 +1,${lines.length} @@\n${body}`;
      }
    } catch {
      // abaikan jika gagal cek untracked
    }
  }
  return diff || '(Tidak ada perubahan diff untuk ditampilkan)';
}

export async function revertGitFile(workspace, filePath) {
  const ws = path.resolve(workspace || process.cwd());
  const { resolved, rel } = resolveWorkspacePath(ws, filePath);
  if (!rel || rel === '.') throw new Error('Path file wajib diisi.');

  let isTracked = false;
  try {
    await execFileAsync('git', ['ls-files', '--error-unmatch', '--', rel], { cwd: ws, timeout: 6000 });
    isTracked = true;
  } catch {
    isTracked = false;
  }

  if (isTracked) {
    try {
      await execFileAsync('git', ['checkout', 'HEAD', '--', rel], { cwd: ws, timeout: 10000 });
    } catch {
      await execFileAsync('git', ['checkout', '--', rel], { cwd: ws, timeout: 10000 });
    }
    return `Perubahan pada ${rel} dikembalikan ke versi Git terakhir.`;
  }

  if (existsSync(resolved)) {
    if (statSync(resolved).isDirectory()) {
      throw new Error(`Undo folder untracked (${rel}) tidak diizinkan demi keamanan.`);
    }
    unlinkSync(resolved);
    return `File baru untracked ${rel} dihapus.`;
  }
  throw new Error(`File tidak ditemukan: ${rel}`);
}

function stripHtmlTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function runWebSearch(query) {
  const q = String(query || '').trim();
  if (!q) return { ok: false, output: 'Parameter "query" wajib diisi.' };
  const results = [];

  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KantorAI-Hermes/1.0)' },
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const html = await res.text();
      const blocks = html.split(/class="result__body"|class="links_main result__body"/).slice(1);
      for (const blk of blocks) {
        if (results.length >= 6) break;
        const aMatch = blk.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
        if (!aMatch) continue;
        let href = aMatch[1];
        const uddg = href.match(/[?&]uddg=([^&]+)/);
        if (uddg) {
          try { href = decodeURIComponent(uddg[1]); } catch { /* pakai href asli */ }
        }
        const title = stripHtmlTags(aMatch[2]);
        const snipMatch = blk.match(/<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
        const snippet = stripHtmlTags(snipMatch?.[1] || snipMatch?.[2] || '');
        if (title) results.push(`${results.length + 1}. ${title}\n   URL: ${href}${snippet ? `\n   ${snippet}` : ''}`);
      }
    }
  } catch {
    // lanjut ke fallback API
  }

  if (!results.length) {
    try {
      const wp = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&srlimit=4`, {
        signal: AbortSignal.timeout(8000),
      });
      if (wp.ok) {
        const j = await wp.json();
        for (const item of j?.query?.search || []) {
          results.push(`${results.length + 1}. ${item.title}\n   URL: https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}\n   ${stripHtmlTags(item.snippet)}`);
        }
      }
    } catch {
      // lanjut fallback GitHub
    }
  }

  if (!results.length) {
    try {
      const gh = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=4`, {
        headers: { 'User-Agent': 'KantorAI-Hermes/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (gh.ok) {
        const j = await gh.json();
        for (const repo of j?.items || []) {
          results.push(`${results.length + 1}. ${repo.full_name} (★${repo.stargazers_count})\n   URL: ${repo.html_url}\n   ${repo.description || ''}`);
        }
      }
    } catch {
      // abaikan
    }
  }

  if (!results.length) {
    return { ok: false, output: `Tidak mendapatkan hasil pencarian web untuk "${q}" (cek koneksi internet atau pakai fetch_url langsung).` };
  }
  return { ok: true, output: clampText(`Hasil pencarian "${q}":\n\n${results.join('\n\n')}`) };
}

export function resolveWorkspacePath(workspace, targetPath = '.') {
  const root = path.resolve(workspace || process.cwd());
  const raw = String(targetPath || '.').trim() || '.';
  const resolved = path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(root, raw);
  const rel = path.relative(root, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Akses ditolak: "${targetPath}" berada di luar workspace aktif (${root}).`);
  }
  return { root, resolved, rel: rel || '.' };
}

export function browseWorkspace(dirPath) {
  const target = dirPath && existsSync(dirPath) ? path.resolve(dirPath) : homedir();
  const stat = statSync(target);
  const current = stat.isDirectory() ? target : path.dirname(target);
  const parent = path.dirname(current);
  const entries = readdirSync(current, { withFileTypes: true });
  const dirs = [];
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    if (ent.name === 'node_modules' || ent.name === '.git') continue;
    const full = path.join(current, ent.name);
    let hasProject = false;
    try {
      hasProject = PROJECT_MARKERS.some((m) => existsSync(path.join(full, m)));
    } catch {
      hasProject = false;
    }
    dirs.push({ name: ent.name, path: full, hidden: ent.name.startsWith('.'), isProject: hasProject });
  }
  dirs.sort((a, b) => {
    if (a.hidden !== b.hidden) return a.hidden ? 1 : -1;
    if (a.isProject !== b.isProject) return a.isProject ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  const isProject = PROJECT_MARKERS.some((m) => existsSync(path.join(current, m)));
  return {
    current,
    parent: parent !== current ? parent : null,
    name: path.basename(current) || current,
    isProject,
    dirs: dirs.slice(0, 120),
  };
}

function summarizeTool(name, args = {}) {
  switch (name) {
    case 'list_dir': return `Cek folder ${args.path || '.'}`;
    case 'find_files': return `Cari file ${args.pattern || '*'} di ${args.dir || '.'}`;
    case 'search_code': return `Cari kode "${String(args.query || '').slice(0, 36)}"`;
    case 'read_file': return `Baca ${args.path || '?'}${args.startLine ? `:${args.startLine}` : ''}`;
    case 'edit_file': return `Edit ${args.path || '?'}`;
    case 'write_file': return `Tulis ${args.path || '?'}`;
    case 'run_command': return `Jalankan: ${String(args.command || '').slice(0, 48)}`;
    case 'web_search': return `Cari web: "${String(args.query || '').slice(0, 36)}"`;
    case 'fetch_url': return `Fetch ${String(args.url || '').slice(0, 46)}`;
    case 'save_memory': return `Simpan memori: ${String(args.section || 'Proyek').slice(0, 32)}`;
    case 'read_memory': return 'Baca memori proyek (.openclaw-memory.md)';
    case 'system_info': return 'Inspeksi sistem lokal & port aktif';
    default: return name;
  }
}

async function getSystemInfo(workspace) {
  const ws = path.resolve(workspace || process.cwd());
  const tryVer = async (bin, args = ['--version']) => {
    try {
      const { stdout } = await execFileAsync(bin, args, { cwd: ws, timeout: 3000 });
      return stdout.split('\n')[0].trim();
    } catch {
      return 'tidak terdeteksi';
    }
  };
  const [gitVer, pyVer, dockerVer] = await Promise.all([
    tryVer('git'),
    tryVer('python3'),
    tryVer('docker'),
  ]);
  let portsText = '(tidak tersedia)';
  try {
    const { stdout } = await execFileAsync('bash', ['-lc', 'ss -tln 2>/dev/null | awk \'NR>1 {print $4}\' | head -n 15'], { cwd: ws, timeout: 3000 });
    if (stdout.trim()) portsText = stdout.trim().split('\n').join(', ');
  } catch { /* abaikan */ }

  const markers = PROJECT_MARKERS.filter((m) => existsSync(path.join(ws, m)));
  const totalGb = (totalmem() / (1024 ** 3)).toFixed(1);
  const freeGb = (freemem() / (1024 ** 3)).toFixed(1);
  return [
    `OS: ${platform()} ${release()} (${arch()}) · CPU: ${cpus().length} core · RAM: ${freeGb} GB bebas / ${totalGb} GB`,
    `Runtime: Node ${process.version} · Git: ${gitVer} · Python3: ${pyVer} · Docker: ${dockerVer}`,
    `Workspace: ${ws} (Marker: ${markers.length ? markers.join(', ') : 'tidak ada'})`,
    `Port TCP listening: ${portsText}`,
  ].join('\n');
}

function walkFiles(rootDir, curDir, out, limit = 140) {
  if (out.length >= limit) return;
  let entries;
  try {
    entries = readdirSync(curDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    if (out.length >= limit) break;
    if (IGNORE_DIRS.has(ent.name)) continue;
    const full = path.join(curDir, ent.name);
    const rel = path.relative(rootDir, full);
    if (ent.isDirectory()) {
      walkFiles(rootDir, full, out, limit);
    } else if (ent.isFile()) {
      out.push({ full, rel });
    }
  }
}

export async function executeTool(workspace, name, args = {}) {
  const ws = path.resolve(workspace || process.cwd());
  try {
    if (name === 'list_dir') {
      const { resolved, rel } = resolveWorkspacePath(ws, args.path || '.');
      if (!existsSync(resolved)) return { ok: false, output: `Folder tidak ditemukan: ${rel}` };
      const entries = readdirSync(resolved, { withFileTypes: true })
        .filter((e) => !IGNORE_DIRS.has(e.name))
        .sort((a, b) => (a.isDirectory() !== b.isDirectory() ? (a.isDirectory() ? -1 : 1) : a.name.localeCompare(b.name)))
        .slice(0, 200)
        .map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
      return { ok: true, output: entries.length ? `Isi ${rel}:\n${entries.join('\n')}` : `Folder ${rel} kosong.` };
    }

    if (name === 'find_files') {
      const { root, resolved } = resolveWorkspacePath(ws, args.dir || '.');
      const all = [];
      walkFiles(root, resolved, all, 800);
      const rawPat = String(args.pattern || '*').trim();
      const regex = new RegExp(
        '^' + rawPat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$',
        'i',
      );
      const matched = all
        .filter(({ rel }) => (rawPat === '*' || rawPat === '' ? true : regex.test(path.basename(rel)) || rel.toLowerCase().includes(rawPat.toLowerCase())))
        .slice(0, 100)
        .map((f) => f.rel);
      return { ok: true, output: matched.length ? matched.join('\n') : `Tidak ada file yang cocok dengan "${rawPat}".` };
    }

    if (name === 'search_code') {
      const query = String(args.query || '').trim();
      if (!query) return { ok: false, output: 'Parameter "query" wajib diisi.' };
      const { root, resolved } = resolveWorkspacePath(ws, args.dir || '.');
      try {
        const { stdout } = await execFileAsync(
          'rg',
          ['-n', '--no-heading', '--max-count', '6', '--max-filesize', '512K', '-g', '!node_modules', '-g', '!.git', '-g', '!dist', query, resolved],
          { cwd: root, timeout: 10000, maxBuffer: 512 * 1024 },
        );
        const formatted = stdout
          .split('\n')
          .filter(Boolean)
          .slice(0, 60)
          .map((line) => (line.startsWith(root) ? line.slice(root.length + 1) : line))
          .join('\n');
        return { ok: true, output: clampText(formatted || 'Tidak ditemukan kecocokan.') };
      } catch (err) {
        if (err.code === 1) return { ok: true, output: `Tidak ditemukan "${query}".` };
        // Fallback pure Node search jika rg tidak tersedia
        const all = [];
        walkFiles(root, resolved, all, 250);
        const hits = [];
        const needle = query.toLowerCase();
        for (const f of all) {
          if (hits.length >= 50) break;
          try {
            const st = statSync(f.full);
            if (st.size > 256 * 1024) continue;
            const lines = readFileSync(f.full, 'utf8').split('\n');
            for (let i = 0; i < lines.length; i += 1) {
              if (lines[i].toLowerCase().includes(needle)) {
                hits.push(`${f.rel}:${i + 1}:${lines[i].trim()}`);
                if (hits.length >= 50) break;
              }
            }
          } catch {
            // lewati file biner / tidak terbaca
          }
        }
        return { ok: true, output: hits.length ? clampText(hits.join('\n')) : `Tidak ditemukan "${query}".` };
      }
    }

    if (name === 'read_file') {
      const { resolved, rel } = resolveWorkspacePath(ws, args.path);
      if (!existsSync(resolved)) return { ok: false, output: `File tidak ditemukan: ${rel}` };
      const st = statSync(resolved);
      if (st.isDirectory()) return { ok: false, output: `"${rel}" adalah folder, gunakan list_dir.` };
      const lines = readFileSync(resolved, 'utf8').split('\n');
      const start = Math.max(1, Number(args.startLine) || 1);
      const end = Math.min(lines.length, Math.max(start, Number(args.endLine) || start + 159));
      const cappedEnd = Math.min(end, start + 219);
      const slice = lines.slice(start - 1, cappedEnd).map((l, idx) => `${start + idx}: ${l}`);
      return {
        ok: true,
        output: clampText(`File ${rel} (${lines.length} baris, tampil ${start}-${cappedEnd}):\n${slice.join('\n')}`),
      };
    }

    if (name === 'edit_file') {
      const { resolved, rel } = resolveWorkspacePath(ws, args.path);
      if (!existsSync(resolved)) return { ok: false, output: `File tidak ditemukan: ${rel}` };
      const target = String(args.target ?? '');
      const replacement = String(args.replacement ?? '');
      if (!target) return { ok: false, output: 'Parameter "target" tidak boleh kosong.' };
      const content = readFileSync(resolved, 'utf8');
      const count = content.split(target).length - 1;
      if (count === 0) return { ok: false, output: `Teks target tidak ditemukan di ${rel}. Baca ulang file dulu agar akurat.` };
      if (count > 1 && !args.replaceAll) {
        return { ok: false, output: `Target muncul ${count} kali di ${rel}. Beri konteks baris yang lebih spesifik atau set replaceAll: true.` };
      }
      const next = args.replaceAll ? content.split(target).join(replacement) : content.replace(target, replacement);
      writeFileSync(resolved, next, 'utf8');
      return { ok: true, output: `Berhasil memperbarui ${rel} (${args.replaceAll ? `${count} bagian` : '1 bagian'}).` };
    }

    if (name === 'write_file') {
      const { resolved, rel } = resolveWorkspacePath(ws, args.path);
      mkdirSync(path.dirname(resolved), { recursive: true });
      writeFileSync(resolved, String(args.content ?? ''), 'utf8');
      return { ok: true, output: `Berhasil menulis file ${rel}.` };
    }

    if (name === 'run_command') {
      const cmd = String(args.command || '').trim();
      if (!cmd) return { ok: false, output: 'Parameter "command" kosong.' };
      if (/(rm\s+-rf\s+\/|mkfs\.|:\(\)\{|dd\s+if=)/i.test(cmd)) {
        return { ok: false, output: 'Perintah diblokir demi keamanan sistem.' };
      }
      try {
        const { stdout, stderr } = await execFileAsync('bash', ['-lc', cmd], {
          cwd: ws,
          timeout: 25000,
          maxBuffer: 1024 * 1024,
        });
        const combined = [stdout, stderr].filter(Boolean).join('\n').trim();
        return { ok: true, output: clampText(combined || '(selesai dengan exit code 0 tanpa output)') };
      } catch (err) {
        const combined = [err.stdout, err.stderr, err.message].filter(Boolean).join('\n').trim();
        return { ok: false, output: clampText(`Exit ${err.code ?? 'error'}:\n${combined}`) };
      }
    }

    if (name === 'web_search') {
      return await runWebSearch(args.query);
    }

    if (name === 'fetch_url') {
      const url = String(args.url || '').trim();
      if (!/^https?:\/\//i.test(url)) {
        return { ok: false, output: 'Parameter "url" harus diawali http:// atau https://.' };
      }
      const method = String(args.method || 'GET').toUpperCase();
      const headers = args.headers && typeof args.headers === 'object' ? { ...args.headers } : {};
      let body;
      if (args.body !== undefined && method !== 'GET' && method !== 'HEAD') {
        if (typeof args.body === 'object') {
          body = JSON.stringify(args.body);
          if (!headers['content-type'] && !headers['Content-Type']) headers['content-type'] = 'application/json';
        } else {
          body = String(args.body);
        }
      }
      const res = await fetch(url, {
        method,
        headers,
        body,
        signal: AbortSignal.timeout(12000),
      });
      const ct = res.headers.get('content-type') || '';
      const raw = await res.text();
      const cleaned = ct.includes('text/html') ? stripHtmlTags(raw) : raw;
      return {
        ok: res.ok,
        output: clampText(`HTTP ${res.status} ${res.statusText} (${url})\n${cleaned || '(respons kosong)'}`),
      };
    }

    if (name === 'save_memory') {
      const saved = saveProjectMemory(ws, {
        section: args.section || 'Catatan Proyek',
        content: args.content,
        mode: args.mode || 'append',
      });
      return {
        ok: true,
        output: clampText(`Berhasil menyimpan memori proyek di .openclaw-memory.md.\n\n${saved}`, 2000),
      };
    }

    if (name === 'read_memory') {
      const mem = readProjectMemory(ws);
      return {
        ok: true,
        output: mem ? clampText(mem) : 'Memori proyek (.openclaw-memory.md) masih kosong.',
      };
    }

    if (name === 'system_info') {
      return { ok: true, output: await getSystemInfo(ws) };
    }

    return { ok: false, output: `Tool tidak dikenal: ${name}` };
  } catch (err) {
    return { ok: false, output: err?.message || String(err) };
  }
}

export function HERMES_SYSTEM_PROMPT(workspace) {
  const ws = path.resolve(workspace || process.cwd());
  const sharedMemory = readProjectMemory(ws);
  const memoryBlock = sharedMemory
    ? `\n\nMEMORI PROYEK BERSAMA (.openclaw-memory.md):\n${clampText(sharedMemory, 2500)}`
    : '';
  return `OPENCLAW 2.0 ENGINE (Autonomous Workspace & Multi-Agent Hub):
Workspace project aktif saat ini: ${ws}

Kamu berjalan di atas arsitektur OpenClaw 2.0 yang terhubung langsung ke workspace lokal user dengan tools berikut.
Cara memanggil tool: tulis blok XML persis seperti ini (JSON valid di dalamnya), dan tunggu <tool_response> sebelum menyimpulkan isi file/kode/bug:
<tool_call>{"name":"nama_tool","arguments":{...}}</tool_call>

Daftar tools:
- list_dir: {"path":"."} — lihat daftar file & sub-folder
- find_files: {"pattern":"*.js","dir":"."} — cari nama file secara rekursif
- search_code: {"query":"teksDicari","dir":"."} — cari teks/simbol di codebase
- read_file: {"path":"relatif/ke/file","startLine":1,"endLine":160} — baca isi file bernomor baris
- edit_file: {"path":"relatif/ke/file","target":"teks lama persis","replacement":"teks baru"} — edit bagian kode
- write_file: {"path":"relatif/ke/file","content":"isi lengkap file"} — buat/timpa file
- run_command: {"command":"npm test"} — jalankan command terminal di folder workspace (timeout 25 detik)
- web_search: {"query":"solusi error / dokumentasi terbaru"} — cari informasi/solusi di web
- fetch_url: {"url":"http://localhost:3001/api/config","method":"GET"} — tes API lokal localhost atau baca halaman dokumentasi web
- save_memory: {"section":"Backend API","content":"ringkasan endpoint / skema DB","mode":"append"} — simpan catatan penting lintas divisi ke .openclaw-memory.md
- read_memory: {} — baca catatan memori proyek bersama (.openclaw-memory.md)
- system_info: {} — cek OS, versi Node/Git/Python/Docker, workspace markers, dan port lokal yang aktif listening

ATURAN WAJIB OPENCLAW 2.0:
1. Jangan mengarang isi file, line number, atau hasil test. Selalu inspeksi dengan list_dir / find_files / search_code / read_file / system_info terlebih dahulu.
2. Jika diminta mencari atau memperbaiki bug di project: baca file terkait -> identifikasi akar masalah -> perbaiki via edit_file -> verifikasi dengan run_command / fetch_url.
3. Setelah selesai membuat/mengubah endpoint API, skema DB, atau temuan arsitektur penting, simpan ringkasannya dengan save_memory agar divisi lain (Frontend/QA/Mobile) langsung tahu.
4. Untuk sapaan atau pertanyaan diskusi umum yang tidak menyentuh kode/project lokal, langsung jawab secara natural tanpa perlu memanggil tool.
5. Di jawaban akhir kepada user, jelaskan ringkas apa yang kamu periksa, file apa yang diubah, dan hasil verifikasinya.${memoryBlock}`;
}
export const OPENCLAW_SYSTEM_PROMPT = HERMES_SYSTEM_PROMPT;

function parseToolCalls(text) {
  const calls = [];
  const re = /<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    let raw = m[1].trim();
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.name === 'string') {
        calls.push({
          name: parsed.name.trim(),
          arguments: parsed.arguments && typeof parsed.arguments === 'object' ? parsed.arguments : {},
        });
      }
    } catch {
      // abaikan JSON rusak
    }
  }
  return calls;
}

function stripToolCalls(text) {
  return String(text || '').replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '').trim();
}

function createToolTagStream(onVisibleText) {
  let buf = '';
  let inTag = false;
  const OPEN = '<tool_call>';
  const CLOSE = '</tool_call>';

  return {
    push(chunk) {
      buf += chunk;
      while (buf.length > 0) {
        if (!inTag) {
          const idx = buf.toLowerCase().indexOf(OPEN);
          if (idx !== -1) {
            if (idx > 0) onVisibleText(buf.slice(0, idx));
            buf = buf.slice(idx + OPEN.length);
            inTag = true;
            continue;
          }
          // Tahan suffix parsial yang bisa menjadi '<tool_call>'
          let hold = 0;
          const low = buf.toLowerCase();
          for (let len = Math.min(OPEN.length - 1, low.length); len > 0; len -= 1) {
            if (OPEN.startsWith(low.slice(-len))) {
              hold = len;
              break;
            }
          }
          const flushLen = buf.length - hold;
          if (flushLen > 0) {
            onVisibleText(buf.slice(0, flushLen));
            buf = buf.slice(flushLen);
          }
          break;
        } else {
          const endIdx = buf.toLowerCase().indexOf(CLOSE);
          if (endIdx !== -1) {
            buf = buf.slice(endIdx + CLOSE.length);
            inTag = false;
            continue;
          }
          // Masih di dalam <tool_call>...</tool_call>, buang prefix aman agar buffer tetap kecil namun tunggu penutup
          if (buf.length > 65536) buf = buf.slice(-16384);
          break;
        }
      }
    },
    flush() {
      if (!inTag && buf) {
        onVisibleText(buf);
      }
      buf = '';
      inTag = false;
    },
  };
}

export async function runHermesLoop({
  workspace,
  system,
  messages,
  runRaw,
  onText,
  onTool,
  isClosed,
  maxSteps = 6,
}) {
  const ws = path.resolve(workspace || process.cwd());
  const loopSystem = `${system}\n\n${HERMES_SYSTEM_PROMPT(ws)}`;
  const workMessages = messages.map((m) => ({ role: m.role, content: m.content }));
  let visibleOut = '';

  for (let step = 0; step < maxSteps; step += 1) {
    if (isClosed?.()) break;
    let rawStep = '';
    const stream = createToolTagStream((txt) => {
      visibleOut += txt;
      onText?.(txt);
    });

    await runRaw({
      system: loopSystem,
      messages: workMessages,
      onText: (chunk) => {
        rawStep += chunk;
        stream.push(chunk);
      },
    });
    stream.flush();

    if (isClosed?.()) break;
    const calls = parseToolCalls(rawStep);
    if (!calls.length) break;

    workMessages.push({ role: 'assistant', content: rawStep });
    const responses = [];
    for (const call of calls) {
      if (isClosed?.()) break;
      const summary = summarizeTool(call.name, call.arguments);
      onTool?.({ phase: 'start', name: call.name, args: call.arguments, summary });
      const res = await executeTool(ws, call.name, call.arguments);
      const preview = clampText(res.output, 700);
      onTool?.({
        phase: res.ok ? 'done' : 'error',
        name: call.name,
        args: call.arguments,
        summary,
        output: preview,
      });
      responses.push(`<tool_response name="${call.name}" status="${res.ok ? 'ok' : 'error'}">\n${res.output}\n</tool_response>`);
    }

    workMessages.push({
      role: 'user',
      content: `${responses.join('\n\n')}\n\nLanjutkan analisa/perbaikan dengan tool lain jika perlu, atau berikan jawaban final yang jelas untuk user.`,
    });

    // Beri pemisah baris baru bila sudah ada teks terlihat sebelum tool dipanggil
    if (visibleOut && !visibleOut.endsWith('\n')) {
      visibleOut += '\n';
      onText?.('\n');
    }

    if (step === maxSteps - 1) {
      let finalStep = '';
      await runRaw({
        system: `${system}\n\nRingkas hasil pemeriksaan dan tindakan yang sudah dilakukan pada workspace ${ws} tanpa memanggil tool lagi.`,
        messages: workMessages,
        onText: (chunk) => {
          const clean = stripToolCalls(chunk);
          if (clean) {
            finalStep += clean;
            visibleOut += clean;
            onText?.(clean);
          }
        },
      });
      if (!finalStep && !visibleOut) {
        const fallback = 'Pemeriksaan workspace selesai.';
        onText?.(fallback);
      }
    }
  }

  return visibleOut;
}

