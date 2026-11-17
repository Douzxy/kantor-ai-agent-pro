// Delegasi: leader memecah tugas -> anggota tim mengerjakan -> leader mereview & merangkum.
// Deterministik (dikendalikan server), jadi tidak bergantung pada tool-calling model kecil.
import { AGENTS, agentsOf, divisionById } from '../shared/roster.js';
import { buildSystemPrompt } from './prompts.js';

const TRIGGER = /(\/tim\b|\/perintah\b|delegasi|delegasikan|delegate|perintahkan|bagi tugas|bagikan tugas|koordinasikan|suruh (tim|anak buah|divisi|semua)|minta (tim|anak buah|divisi)|kerjakan (sama|bareng|oleh) tim|tugasin|libatkan tim)/i;

export const wantsDelegation = (text) => TRIGGER.test(text || '');

function planPrompt(team, maxTasks, crossDivision) {
  return [
    `MODE DELEGASI. Pecah perintah dari PM / Head of IT menjadi 1 sampai ${maxTasks} tugas untuk anggota tim.`,
    crossDivision ? 'Kamu bisa menugaskan anggota atau Lead dari berbagai divisi IT sesuai keahlian masing-masing:' : 'Anggota tim yang bisa diberi tugas:',
    ...team.map((m) => `- ${m.id}: ${m.name}, ${m.role} [${divisionById(m.division)?.short || m.division}] (${m.focus})`),
    'Balas HANYA dengan JSON valid, tanpa teks lain, tanpa tanda ```. Format:',
    '{"tugas":[{"agent":"<id>","brief":"instruksi teknis singkat dan spesifik untuk anggota itu"}]}',
    'Satu anggota maksimal satu tugas. Pilih hanya anggota yang paling relevan.',
  ].join('\n');
}

export function parsePlan(text, team, maxTasks = 3) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) return [];
  let obj;
  try { obj = JSON.parse(m[0]); } catch { return []; }
  const ids = new Set(team.map((t) => t.id));
  const seen = new Set();
  const out = [];
  for (const t of Array.isArray(obj?.tugas) ? obj.tugas : []) {
    const id = String(t?.agent || '').toLowerCase().trim();
    const brief = String(t?.brief || '').trim().slice(0, 600);
    if (!ids.has(id) || !brief || seen.has(id)) continue;
    seen.add(id);
    out.push({ member: team.find((x) => x.id === id), brief });
    if (out.length >= maxTasks) break;
  }
  return out;
}

// run({ model, system, messages, maxTokens, onText }) -> Promise (disediakan index.js)
export async function delegate({ leader, messages, run, modelFor, maxTokens, send, isClosed }) {
  const cross = Boolean(leader.crossDivision);
  const maxTasks = cross ? 4 : 3;
  const team = cross
    ? AGENTS.filter((a) => a.id !== leader.id)
    : agentsOf(leader.division).filter((a) => !a.leader);
  const shortName = leader.name.split(' ')[0].replace(/,$/, '');
  const userMsg = messages[messages.length - 1].content.replace(TRIGGER, '').trim() || messages[messages.length - 1].content;

  if (!team.length) {
    await run({ model: modelFor(leader), system: buildSystemPrompt(leader), messages, maxTokens, onText: (t) => send({ t }) });
    return;
  }

  // 1) Rencana (tidak ditampilkan mentah)
  send({ t: `🧭 **${shortName}** lagi memecah perintah PM & Head of IT...\n\n` });
  let planText = '';
  await run({
    model: modelFor(leader),
    system: buildSystemPrompt(leader) + '\n\n' + planPrompt(team, maxTasks, cross),
    messages: [{ role: 'user', content: userMsg }],
    maxTokens: 400,
    tools: false,
    onText: (t) => { planText += t; },
  });
  const plan = parsePlan(planText, team, maxTasks);

  if (!plan.length) {
    send({ t: '_Tidak ada yang perlu didelegasikan, langsung saya tangani sendiri ya._\n\n' });
    await run({
      model: modelFor(leader),
      system: buildSystemPrompt(leader),
      messages,
      maxTokens,
      onText: (t) => send({ t }),
      onTool: (tool) => send({ tool }),
    });
    return;
  }

  // 2) Anggota tim mengerjakan (berurutan; model lokal/router tetap rapi alurnya)
  send({ subPlan: plan.map(({ member, brief }) => ({ agentId: member.id, brief })) });
  const results = [];
  for (const { member, brief } of plan) {
    if (isClosed()) return;
    const divTag = cross ? ` · ${divisionById(member.division)?.short || member.division}` : '';
    send({ subStart: { agentId: member.id, brief } });
    send({ t: `\n---\n### 👤 ${member.name} (${member.role}${divTag})\n_Tugas: ${brief}_\n\n` });
    const handoffBlock = results.length
      ? `\n\nHasil kerja divisi sebelumnya (OpenClaw 2.0 Context Handoff):\n${results.map((r) => `- ${r.member.name} (${r.member.role}):\n${r.out.slice(0, 1400)}`).join('\n\n')}`
      : '';
    let out = '';
    await run({
      model: modelFor(member),
      system: buildSystemPrompt(member),
      messages: [{ role: 'user', content: `Perintah dari PM / Head of IT (dikoordinasikan ${leader.name}):\n${brief}\n\nKonteks permintaan asli PM:\n${userMsg}${handoffBlock}` }],
      maxTokens,
      onText: (t) => {
        out += t;
        send({ t, subText: { agentId: member.id, t } });
      },
      onTool: (tool) => send({ tool, subTool: { agentId: member.id, tool } }),
    });
    const trimmedOut = out.trim();
    send({ subDone: { agentId: member.id, brief, out: trimmedOut } });
    results.push({ member, brief, out: trimmedOut });
  }

  // 3) Leader mereview dan merangkum
  if (isClosed()) return;
  send({ t: `\n---\n### 🧑‍💼 Review & Rangkuman ${shortName}\n\n` });
  const bundle = results.map((r) => `## ${r.member.name} (${r.member.role})\nTugas: ${r.brief}\nHasil:\n${r.out}`).join('\n\n');
  await run({
    model: modelFor(leader),
    system: buildSystemPrompt(leader),
    tools: false,
    messages: [{
      role: 'user',
      content: `Perintah PM / Head of IT:\n${userMsg}\n\nHasil kerja tim:\n${bundle}\n\nReview singkat untuk PM: apa yang sudah solid, apa risiko/catatan teknis yang perlu diperhatikan, lalu rangkum rencana eksekusi atau versi final terpadu yang siap dipakai. Ringkas dan jelas.`,
    }],
    maxTokens,
    onText: (t) => send({ t }),
  });
}
