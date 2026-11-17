import * as THREE from 'three';

// Tag nama (DOM) yang mengikuti kepala tiap karakter.
export function createTags(stage, container) {
  const items = new Map();
  const v = new THREE.Vector3();

  for (const c of stage.office.chars) {
    const el = document.createElement('div');
    el.className = 'tag';
    el.innerHTML = '<span class="s"></span><span class="n"></span><small></small><span class="st"></span>';
    el.querySelector('.n').textContent = c.agent.name;
    el.querySelector('small').textContent = c.agent.role;
    container.appendChild(el);
    const single = stage.office.chars.filter((x) => x.agent.division === c.agent.division).length === 1;
    items.set(c.agent.id, { c, el, st: el.querySelector('.st'), last: '', single });
  }

  let hoveredId = null;
  let selectedId = null;
  let showAllNames = false;

  stage.onFrame(() => {
    const { w, h } = stage.size;
    const af = stage.office.activeFloor;
    for (const [id, it] of items) {
      const { c, el } = it;
      const musicOn = Boolean(c.listeningMusic);
      const talking = Boolean(c.activityText);
      const floorVis = stage.office.isFloorVisible(c.floor) && (af === null || c.floor === af);
      const visible = floorVis && ((af !== null && showAllNames) || id === hoveredId || id === selectedId);

      c.headAnchor(v);
      v.project(stage.camera);
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      const inView = v.z > -1 && v.z < 1 && x > -80 && x < w + 80 && y > -40 && y < h + 40;

      const mode = stage.office.mode || 'normal';
      const state = `${visible && inView ? 1 : 0}|${c.status}|${mode}|${musicOn ? 1 : 0}|${id === selectedId ? 1 : 0}|${c.activityIcon || ''}|${c.activityText || ''}|${c.musicTitle || ''}`;
      if (state !== it.last) {
        it.last = state;
        el.classList.toggle('on', visible && inView);
        el.classList.toggle('working', c.status === 'working');
        el.classList.toggle('done', c.status === 'done');
        el.classList.toggle('talking', talking && c.status === 'idle');
        el.classList.toggle('music', musicOn && !talking && c.status === 'idle');
        el.classList.toggle('selected', id === selectedId);
        const icon = c.status === 'working'
          ? 'fa-keyboard'
          : c.status === 'done'
            ? 'fa-check'
            : c.activityText
              ? (c.activityIcon || 'fa-comments')
              : (musicOn ? 'fa-volume-high' : '');
        const label = c.status === 'working'
          ? (mode === 'break' ? 'tetap kerja (ada tugas)…' : 'mengetik…')
          : c.status === 'done'
            ? 'selesai'
            : c.activityText
              ? c.activityText
              : (musicOn ? `Dengerin bareng${c.musicTitle ? ` · ${c.musicTitle}` : ''}` : '');
        it.st.textContent = '';
        if (icon && label) {
          const iEl = document.createElement('i');
          iEl.className = `fa-solid ${icon}`;
          iEl.setAttribute('aria-hidden', 'true');
          it.st.append(iEl, document.createTextNode(label));
        }
      }
      if (visible && inView) {
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
  });

  return {
    setHovered(id) { hoveredId = id; },
    setSelected(id) { selectedId = id; },
    setShowAll(v) { showAllNames = Boolean(v); return showAllNames; },
    toggleAll() { showAllNames = !showAllNames; return showAllNames; },
    isShowingAll() { return showAllNames; },
  };
}
