(() => {
  // Elements
  const loading = document.getElementById('loading-screen');
  const app = document.getElementById('app');
  const carveHeader = document.getElementById('carve-header');

  // Estimator inputs
  const form = document.getElementById('time-form');
  const wood = document.getElementById('wood');
  const complexity = document.getElementById('complexity');
  const size = document.getElementById('size');
  const tool = document.getElementById('tool');
  const calculateBtn = document.getElementById('calculate');
  const resultEl = document.getElementById('result');

  // actions
  const copyEstBtn = document.getElementById('copy-est');
  const exportEstBtn = document.getElementById('export-est');
  const historyList = document.getElementById('history-list');
  const clearHistoryBtn = document.getElementById('clear-history');

  // dust canvas
  const dustCanvas = document.getElementById('dust-canvas');
  const dustCtx = dustCanvas.getContext && dustCanvas.getContext('2d');

  // feedback UI
  const feedbackFab = document.getElementById('feedback-open');
  const feedbackPanel = document.getElementById('feedback-panel');
  const feedbackClose = document.getElementById('feedback-close');
  const fbForm = document.getElementById('feedback-form');
  const fbName = document.getElementById('fb-name');
  const fbMessage = document.getElementById('fb-message');
  const fbRating = document.getElementById('fb-rating');
  const fbList = document.getElementById('fb-list');
  const fbExport = document.getElementById('fb-export');
  const fbClear = document.getElementById('fb-clear');

  // confetti
  const confettiCanvas = document.getElementById('confetti-canvas');
  const confettiCtx = confettiCanvas.getContext && confettiCanvas.getContext('2d');

  // pointer canvas
  const pointerCanvas = document.getElementById('pointer-canvas');
  const pointerCtx = pointerCanvas.getContext && pointerCanvas.getContext('2d');

  // sounds
  const sndClick = document.getElementById('snd-click');
  const sndSuccess = document.getElementById('snd-success');
  const sndFeedback = document.getElementById('snd-feedback');

  // data
  let estimates = JSON.parse(localStorage.getItem('rc_estimates') || '[]');
  let feedbacks = JSON.parse(localStorage.getItem('rc_feedbacks') || '[]');

  // helper: play sound safely
  function safePlay(sound) {
    if (!sound) return;
    try { sound.currentTime = 0; sound.play(); } catch (e) {}
  }

  /* ------------------ Loading & header animation ------------------ */
  window.addEventListener('load', () => {
    setTimeout(() => {
      loading.style.transition = 'opacity 0.35s ease';
      loading.style.opacity = 0;
      setTimeout(() => { loading.style.display = 'none'; }, 380);
      app.classList.remove('hidden');
      animateHeader();
      startDust();
      startPointer();
      resizeCanvases();
      renderHistory();
      renderFeedbackList();
    }, 380);
  });

  function animateHeader() {
    const text = "Smart Time Estimator – For Wood Carvings"; // Updated header text
    carveHeader.innerHTML = '';
    for (let i = 0; i < text.length; i++) {
      const s = document.createElement('span');
      s.textContent = text[i];
      s.style.opacity = 0;
      s.style.display = 'inline-block';
      s.style.transform = 'translateY(12px)';
      s.style.transition = `all 320ms cubic-bezier(.2,.9,.3,1) ${i*30}ms`;
      carveHeader.appendChild(s);
      requestAnimationFrame(() => {
        s.style.opacity = 1;
        s.style.transform = 'translateY(0)';
      });
    }
  }

  /* ------------------ Estimator logic ------------------ */
  function computeEstimate() {
    const w = parseFloat(wood.value);
    const c = parseFloat(complexity.value);
    const s = parseFloat(size.value);
    const t = parseFloat(tool.value);
    const base = (s * c * w) / t;
    const hrs = Math.floor(base / 60);
    const mins = Math.round(base % 60);
    return { hrs, mins, raw: base };
  }

  function showResultText(hrs, mins) {
    resultEl.textContent = `Estimated Time: ${hrs} hours ${mins} minutes`;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    safePlay(sndClick);
    const estimate = computeEstimate();
    showResultText(estimate.hrs, estimate.mins);

    const entry = {
      id: Date.now(),
      wood: wood.options[wood.selectedIndex].text,
      complexity: complexity.value,
      size: size.value,
      tool: tool.options[tool.selectedIndex].text,
      hrs: estimate.hrs,
      mins: estimate.mins,
      created: new Date().toISOString()
    };
    estimates.push(entry);
    localStorage.setItem('rc_estimates', JSON.stringify(estimates));
    renderHistory();
    safePlay(sndSuccess);
  });

  // Update labels for sliders
  complexity.addEventListener('input', () => {
    const v = parseFloat(complexity.value);
    document.getElementById('complexity-value').textContent =
      v <= 1.2 ? '1 (Simple)' : v <= 1.6 ? `${v.toFixed(1)} (Medium)` : `${v.toFixed(1)} (High)`;
  });
  size.addEventListener('input', () => {
    document.getElementById('size-value').textContent = `${size.value} cm`;
  });

  /* ------------------ History ------------------ */
  function renderHistory() {
    historyList.innerHTML = '';
    if (!estimates.length) { historyList.innerHTML = '<li class="small-muted">No estimates yet.</li>'; return; }
    estimates.slice().reverse().forEach(e => {
      const li = document.createElement('li');
      li.innerHTML = `<div>
          <div style="font-weight:700">${e.wood} • ${e.size}cm • ${e.complexity}</div>
          <div class="small-muted">${e.tool} → ${e.hrs}h ${e.mins}m</div>
        </div>
        <div>
          <button class="btn-copy" data-id="${e.id}">📋</button>
          <button class="btn-del" data-id="${e.id}">🗑</button>
        </div>`;
      historyList.appendChild(li);

      li.querySelector('.btn-copy').addEventListener('click', async () => {
        const txt = `${e.wood}, ${e.size}cm, complexity ${e.complexity}, ${e.tool} = ${e.hrs}h ${e.mins}m`;
        try { await navigator.clipboard.writeText(txt); safePlay(sndSuccess); } catch (err) {}
      });
      li.querySelector('.btn-del').addEventListener('click', () => {
        if (!confirm('Delete this estimate?')) return;
        estimates = estimates.filter(x => x.id !== e.id);
        localStorage.setItem('rc_estimates', JSON.stringify(estimates));
        renderHistory();
      });
    });
  }

  clearHistoryBtn.addEventListener('click', () => {
    if (!confirm('Clear all estimates?')) return;
    estimates = [];
    localStorage.setItem('rc_estimates', JSON.stringify(estimates));
    renderHistory();
  });

  exportEstBtn.addEventListener('click', () => {
    if (!estimates.length) { alert('No history to export'); return; }
    const rows = ['wood,size,complexity,tool,hours,minutes,created', ...estimates.map(e => `${escapeCsv(e.wood)},${e.size},${e.complexity},${escapeCsv(e.tool)},${e.hrs},${e.mins},${e.created}`)];
    downloadCsv(rows.join('\n'), 'estimates.csv');
  });

  copyEstBtn.addEventListener('click', async () => {
    if (!estimates.length) { alert('No estimate yet'); return; }
    const e = estimates[estimates.length-1];
    const txt = `${e.wood}, ${e.size}cm, ${e.complexity} complexity, ${e.tool} = ${e.hrs}h ${e.mins}m`;
    try { await navigator.clipboard.writeText(txt); safePlay(sndSuccess); } catch(err) {}
  });

  /* ------------------ Feedback ------------------ */
  feedbackFab.addEventListener('click', () => {
    feedbackPanel.classList.add('open');
    feedbackPanel.setAttribute('aria-hidden', 'false');
    safePlay(sndClick);
  });
  feedbackClose.addEventListener('click', () => {
    feedbackPanel.classList.remove('open');
    feedbackPanel.setAttribute('aria-hidden', 'true');
    safePlay(sndClick);
  });

  function renderFeedbackList() {
    fbList.innerHTML='';
    if(!feedbacks.length){ fbList.innerHTML='<li class="small-muted">No feedback yet.</li>'; return; }
    feedbacks.slice().reverse().forEach(f=>{
      const li=document.createElement('li');
      li.innerHTML = `<div><div style="font-weight:700">${escapeHtml(f.name)} <span class="small-muted">• ${f.rating}⭐</span></div><div class="small-muted">${escapeHtml(f.message)}</div></div><div><button class="fb-del" data-id="${f.id}">🗑</button></div>`;
      fbList.appendChild(li);
      li.querySelector('.fb-del').addEventListener('click', ()=>{ 
        if(!confirm('Delete this feedback?')) return;
        feedbacks = feedbacks.filter(x=>x.id!==f.id);
        localStorage.setItem('rc_feedbacks', JSON.stringify(feedbacks));
        renderFeedbackList();
      });
      if(f.rating==="5") triggerConfetti();
    });
  }

  fbForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    safePlay(sndClick);
    const nm=fbName.value.trim();
    const msg=fbMessage.value.trim();
    const rt=fbRating.value;
    if(!nm||!msg){alert('Please fill name & feedback');return;}
    const entry={id:Date.now(), name:nm, message:msg, rating:rt, created:new Date().toISOString()};
    feedbacks.push(entry);
    localStorage.setItem('rc_feedbacks', JSON.stringify(feedbacks));
    fbForm.reset();
    renderFeedbackList();
    safePlay(sndFeedback);
    if(rt==="5") triggerConfetti();
  });

  /* ------------------ Utility Functions ------------------ */
  function escapeCsv(s){ return '"'+(''+s).replace(/"/g,'""')+'"'; }
  function escapeHtml(s){ const d=document.createElement('div'); d.textContent=s; return d.innerHTML; }
  function downloadCsv(content, filename){
    const blob = new Blob([content],{type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a);
    a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  /* ------------------ Initialize ------------------ */
  window.addEventListener('beforeunload', () => {
    localStorage.setItem('rc_estimates', JSON.stringify(estimates));
    localStorage.setItem('rc_feedbacks', JSON.stringify(feedbacks));
  });

  // Initial render
  renderHistory();
  renderFeedbackList();

})();
