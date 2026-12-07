var ACTIONS = {
  tab: function(v){ ui.tab = v; ui.showGrudgeForm = false; ui.showSuspectForm = false; render(); },
  filter: function(v){ ui.filter = v; render(); },
  share: function(){ shareSummons(); },
  shareOne: function(v){ shareOne(v); },
  openGrudge: function(){ ui.draft = null; ui.editId = null; ui.showGrudgeForm = true; render(); },
  cancelGrudge: function(){ ui.showGrudgeForm = false; ui.draft = null; ui.editId = null; render(); },
  fgSuspect: function(v){ if (ui.draft) ui.draft.suspectId = v; render(); },
  fgDrama: function(v){ if (ui.draft) ui.draft.drama = parseInt(v,10); render(); },
  fgLimit: function(v){ if (ui.draft) ui.draft.limitDays = parseInt(v,10); render(); },
  diceReason: function(){ if (ui.draft) { ui.draft.reason = REASONS[Math.floor(Math.random()*REASONS.length)]; render(); } },
  dicePrice: function(){ if (ui.draft) { ui.draft.price = PRICE_IDEAS[Math.floor(Math.random()*PRICE_IDEAS.length)]; render(); } },
  saveGrudge: function(){
    var dr = ui.draft; if (!dr) return;
    if (!dr.suspectId || !dr.reason.trim()) return;
    if (ui.editId) {
      state.grudges = state.grudges.map(function(g){
        return g.id===ui.editId ? Object.assign({}, g, { suspectId:dr.suspectId, reason:dr.reason.trim(), drama:dr.drama, price:dr.price.trim(), limitDays:dr.limitDays }) : g;
      });
      toast('Протокол обновлён.');
    } else {
      state.grudges.unshift({ id:uid(), suspectId:dr.suspectId, reason:dr.reason.trim(), drama:dr.drama, price:dr.price.trim(), limitDays:dr.limitDays, status:'active', ts:Date.now(), forgivenTs:null, escalatedAt:0 });
      toast('Косяк зафиксирован. Обжалованию не подлежит.');
    }
    ui.showGrudgeForm = false; ui.draft = null; ui.editId = null; save(); render();
  },
  edit: function(id){
    var g = null;
    for (var i=0;i<state.grudges.length;i++) if (state.grudges[i].id===id) g = state.grudges[i];
    if (!g) return;
    ui.editId = id;
    ui.draft = { suspectId:g.suspectId, reason:g.reason, drama:g.drama, price:g.price||'', limitDays:(g.limitDays===undefined?7:g.limitDays) };
    ui.showGrudgeForm = true; ui.tab = 'feed';
    render();
  },
  forgive: function(id){
    ui.burstId = id; render();
    setTimeout(function(){
      state.grudges = state.grudges.map(function(g){ return g.id===id ? Object.assign({}, g, {status:'forgiven', forgivenTs:Date.now()}) : g; });
      ui.burstId = null; save(); render();
      toast('Амнистия оформлена. С любовью 💗');
    }, 600);
  },
  del: function(id){ state.grudges = state.grudges.filter(function(g){ return g.id!==id; }); save(); render(); },
  openSuspect: function(){ ui.sdraft = null; ui.showSuspectForm = true; render(); },
  cancelSuspect: function(){ ui.showSuspectForm = false; render(); },
  sfEmoji: function(v){ if (ui.sdraft) ui.sdraft.emoji = v; render(); },
  court: function(v){ openCourt(v); },
  openDossier: function(v){ openDossier(v); },
  closeDossier: function(){ closeDossier(); },
  dossierAdd: function(v){
    ui.dossierId = null;
    ui.draft = { suspectId:v, reason:'', drama:3, price:'', limitDays:7 };
    ui.editId = null; ui.showGrudgeForm = true; ui.tab = 'feed';
    render();
  },
  exportData: function(){
    try {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type:'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'obidnik_' + new Date().toISOString().slice(0,10) + '.json';
      a.click();
      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
      toast('Архив обид выгружен');
    } catch (e) { toast('Экспорт не удался'); }
  },
  importData: function(){
    var inp = document.getElementById('import-file');
    if (inp) inp.click();
  },
  courtDrama: function(v){ if (ui.courtDraft) ui.courtDraft.drama = parseInt(v,10); render(); },
  courtDice: function(){ if (ui.courtDraft) { ui.courtDraft.conditions = PRICE_IDEAS[Math.floor(Math.random()*PRICE_IDEAS.length)]; render(); } },
  courtPeace: function(){ courtVerdict(); },
  courtClose: function(){ ui.courtId = null; ui.courtDraft = null; render(); },
  saveSuspect: function(){
    var sf = ui.sdraft; if (!sf || !sf.name.trim()) return;
    state.suspects.push({ id:uid(), name:sf.name.trim(), emoji:sf.emoji, note:sf.note.trim() });
    ui.showSuspectForm = false; ui.sdraft = null; save(); render();
    toast('Подозреваемый внесён в реестр.');
  },
};

/* ============ СУД ОБИД ============ */
function openCourt(id) {
  var g = null;
  for (var i=0;i<state.grudges.length;i++) if (state.grudges[i].id===id) g = state.grudges[i];
  if (!g || g.status !== 'active') return;
  ui.courtId = id;
  ui.courtDraft = { drama: g.drama, conditions: g.price || '' };
  render();
}
function courtVerdict() {
  var id = ui.courtId; ui.courtId = null;
  var g = null;
  for (var i=0;i<state.grudges.length;i++) if (state.grudges[i].id===id) g = state.grudges[i];
  if (!g) return;
  var cd = ui.courtDraft || { drama:g.drama, conditions:'' };
  g.drama = cd.drama;
  g.price = String(cd.conditions || '').trim();
  g.status = 'forgiven'; g.forgivenTs = Date.now();
  ui.courtDraft = null;
  save(); render();
  toast(g.price
    ? 'Мир зафиксирован на условиях: «'+g.price+'». Прощено 💗'
    : 'Мир без письменных условий. Прощено 💗');
}

function renderCourtModal() {
  if (!ui.courtId) return '';
  var g = null;
  for (var i=0;i<state.grudges.length;i++) if (state.grudges[i].id===ui.courtId) g = state.grudges[i];
  if (!g) return '';
  var s = suspectById(g.suspectId);
  var cd = ui.courtDraft || (ui.courtDraft = { drama:g.drama, conditions:g.price || '' });
  var d = dramaOf(cd.drama);
  var h = '<div style="position:fixed;inset:0;background:rgba(122,36,64,.45);z-index:60;display:flex;align-items:center;justify-content:center;padding:20px" data-a="courtClose">'
    + '<div class="card" style="max-width:340px;width:100%;margin:0;max-height:88vh;overflow-y:auto" onclick="event.stopPropagation()">'
    + '<div class="pno">⚖️ Суд по делу №'+g.id.slice(0,4).toUpperCase()+'</div>'
    + '<div class="reason" style="margin-top:8px">'+esc(g.reason)+'</div>'
    + '<div class="who">Обвиняемый: '+(s ? esc(s.name)+' '+s.emoji : '???')+'</div>'
    + '<label style="display:block;font-size:10px;text-transform:uppercase;letter-spacing:.15em;color:var(--rose);font-weight:700;margin:14px 0 8px">Назначить степень обиды</label>'
    + '<div class="drama">'
    + DRAMA.map(function(x){
        return '<button type="button" class="'+(cd.drama===x.n?'on':'')+'" data-a="courtDrama" data-v="'+x.n+'"><span class="em">'+x.label+'</span>'+x.text+'</button>';
      }).join('') + '</div>'
    + '<div class="who" style="margin-top:8px">Выбрано: '+(d?d.label+' '+d.text:'—')+'. Эта степень останется в истории дела.</div>'
    + '<label style="display:block;font-size:10px;text-transform:uppercase;letter-spacing:.15em;color:var(--rose);font-weight:700;margin:14px 0 8px">Условия прощения</label>'
    + '<input type="text" id="court-cond" placeholder="Что требует мир? Например: цветы и молчание про прошлое" value="'+esc(cd.conditions)+'">'
    + '<button type="button" class="dice" data-a="courtDice">🎲 Предложить условия</button>'
    + '<div class="btnrow">'
    + '<button class="primary" data-a="courtPeace">Зафиксировать мир 💗</button>'
    + '</div>'
    + '<div class="btnrow" style="margin-top:8px"><button class="ghost" style="width:100%" data-a="courtClose">Отложить заседание</button></div>'
    + '</div></div>';
  return h;
}