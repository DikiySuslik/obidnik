/* ============ АНАЛИТИКА ============ */
function renderStats() {
  var h = '';
  var all = state.grudges;
  var active = all.filter(function(g){ return g.status==='active'; });
  var forgiven = all.filter(function(g){ return g.status==='forgiven'; });
  var expired = active.filter(isExpired);

  if (all.length === 0) {
    return '<div class="empty">Пока нечего анализировать.<br>Статистика требует обид. 😔</div>';
  }

  h += '<div class="card">';
  h += '<div class="pno">Общая сводка</div>';
  var avg = all.reduce(function(a,g){ return a+g.drama; }, 0) / all.length;
  h += '<div class="row" style="margin-top:10px;flex-wrap:wrap;gap:8px">';
  h += '<div class="stat" style="flex:1;min-width:80px"><b>'+all.length+'</b><span>всего обид</span></div>';
  h += '<div class="stat" style="flex:1;min-width:80px"><b>'+avg.toFixed(1)+'</b><span>ср. драма</span></div>';
  h += '<div class="stat" style="flex:1;min-width:80px"><b>'+(all.length ? Math.round(forgiven.length/all.length*100) : 0)+'%</b><span>прощено</span></div>';
  h += '</div>';
  if (expired.length) h += '<div class="price" style="margin-top:10px;background:rgba(232,93,138,.25);font-weight:700">⏰ '+expired.length+' обид(ы) с истёкшим сроком — эскалируются</div>';
  h += '</div>';

  /* Злостный рейтинг подозреваемых */
  var ranked = state.suspects.map(function(s){
    var mine = all.filter(function(g){ return g.suspectId===s.id; });
    var act = mine.filter(function(g){ return g.status==='active'; });
    var dr = mine.length ? (mine.reduce(function(a,g){ return a+g.drama; },0)/mine.length) : 0;
    return { s:s, total:mine.length, active:act.length, avg:dr };
  }).filter(function(x){ return x.total > 0; }).sort(function(a,b){ return (b.active*2+b.avg) - (a.active*2+a.avg); });

  h += '<div class="card"><div class="pno">🏆 Рейтинг злостности</div>';
  if (ranked.length === 0) h += '<div class="who" style="margin-top:8px">Никто ещё не накосячил официально</div>';
  ranked.forEach(function(x, i){
    var medal = i===0 ? '🥇' : i===1 ? '🥈' : i===2 ? '🥉' : '　';
    h += '<div class="row" style="margin-top:10px;align-items:center">'
      + '<span style="font-size:16px">'+medal+'</span>'
      + '<div class="avatar">'+x.s.emoji+'</div>'
      + '<div class="grow"><div class="who" style="opacity:1;font-weight:700">'+esc(x.s.name)+'</div>'
      + '<div class="when">обид: '+x.total+' · активных: '+x.active+' · ср. драма: '+x.avg.toFixed(1)+'</div></div>'
      + '</div>';
  });
  h += '</div>';

  /* Распределение драмы */
  h += '<div class="card"><div class="pno">📊 Шкала драмы (все обиды)</div>';
  DRAMA.forEach(function(d){
    var n = all.filter(function(g){ return g.drama===d.n; }).length;
    var pct = Math.round(n/all.length*100);
    h += '<div class="row" style="margin-top:8px;align-items:center;gap:8px">'
      + '<span style="font-size:18px">'+d.label+'</span>'
      + '<div style="flex:1;background:rgba(255,255,255,.5);border-radius:999px;height:14px;overflow:hidden">'
      + '<div style="width:'+pct+'%;height:100%;background:var(--rose);border-radius:999px;transition:width .3s"></div></div>'
      + '<span style="font-size:11px;min-width:34px;text-align:right">'+n+' ('+pct+'%)</span>'
      + '</div>';
  });
  h += '</div>';

  /* Топ поводов */
  var byReason = {};
  all.forEach(function(g){ byReason[g.reason] = (byReason[g.reason]||0)+1; });
  var top = Object.keys(byReason).map(function(r){ return { r:r, n:byReason[r] }; }).sort(function(a,b){ return b.n-a.n; }).slice(0,5);
  h += '<div class="card"><div class="pno">📌 Частые поводы</div>';
  top.forEach(function(t, i){
    h += '<div class="row" style="margin-top:8px"><span style="opacity:.4;font-size:11px;min-width:16px">'+(i+1)+'.</span><div class="who" style="opacity:1">'+esc(t.r)+' <b style="color:var(--rose)">×'+t.n+'</b></div></div>';
  });
  h += '</div>';

  return h;
}

/* ============ СОБЫТИЯ ============ */
document.addEventListener('click', function(e){
  var btn = e.target.closest('[data-a]');
  if (!btn) return;
  var fn = ACTIONS[btn.getAttribute('data-a')];
  if (fn) fn(btn.getAttribute('data-v'));
});
document.addEventListener('change', function(e){
  var t = e.target;
  if (t.id === 'import-file' && t.files && t.files[0]) {
    var reader = new FileReader();
    reader.onload = function(){
      try {
        var p = JSON.parse(reader.result);
        if (!p || !p.suspects || !p.grudges) throw new Error('bad shape');
        state = p; save(); render();
        toast('Архив обид загружен. Дело возобновлено.');
      } catch (err) { toast('Файл повреждён или не тот'); }
    };
    reader.readAsText(t.files[0]);
    t.value = '';
  }
});

document.addEventListener('input', function(e){
  var t = e.target;
  if (t.id === 'f-reason' && ui.draft) ui.draft.reason = t.value;
  if (t.id === 'f-price' && ui.draft) ui.draft.price = t.value;
  if (t.id === 'court-cond' && ui.courtDraft) ui.courtDraft.conditions = t.value;
  if (t.id === 's-name' && ui.sdraft) ui.sdraft.name = t.value;
  if (t.id === 's-note' && ui.sdraft) ui.sdraft.note = t.value;
});

/* migrate: старые записи без limitDays считаются 7-дневными */
(function migrate(){
  var changed = false;
  state.grudges.forEach(function(g){
    if (g.limitDays === undefined) { g.limitDays = 7; changed = true; }
    if (g.escalatedAt === undefined) g.escalatedAt = 0;
  });
  if (changed) save();
})();

render();
/* эскалация просроченных: при загрузке и каждый час */
checkEscalation();
setInterval(checkEscalation, 3600000);

/* PWA: регистрация service worker */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function(){
    navigator.serviceWorker.register('sw.js').catch(function(){});
  });
}