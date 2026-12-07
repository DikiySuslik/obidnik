/* ============ СОСТОЯНИЕ ============ */
var state = loadState();
var ui = { tab:'feed', filter:'active', showGrudgeForm:false, showSuspectForm:false, burstId:null, toast:'' };

function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
function toast(msg) {
  ui.toast = msg; render();
  clearTimeout(toast._t);
  toast._t = setTimeout(function(){ ui.toast=''; render(); }, 2500);
}
function suspectById(id) { for (var i=0;i<state.suspects.length;i++) if (state.suspects[i].id===id) return state.suspects[i]; return null; }

/* ============ РЕНДЕР ============ */
function render() {
  var el = document.getElementById('app');
  var activeN = state.grudges.filter(function(g){return g.status==='active';}).length;
  var forgivenN = state.grudges.filter(function(g){return g.status==='forgiven';}).length;

  var html = '';
  html += '<header>'
    + '<div class="kicker">Официальный реестр</div>'
    + '<h1>Дневник обид</h1>'
    + '<div class="sub">реестр косяков и недопониманий · с любовью 💋</div>'
    + '<div class="stats">'
    +   '<div class="stat"><b>'+activeN+'</b><span>активных</span></div>'
    +   '<div class="stat"><b>'+forgivenN+'</b><span>прощено</span></div>'
    +   '<div class="stat"><b>'+state.suspects.length+'</b><span>подозреваемых</span></div>'
    + '</div></header>';

  html += '<div class="tabs">'
    + '<button data-a="tab" data-v="feed" class="'+(ui.tab==='feed'?'on':'')+'">Лента</button>'
    + '<button data-a="tab" data-v="suspects" class="'+(ui.tab==='suspects'?'on':'')+'">Подозреваемые</button>'
    + '<button data-a="tab" data-v="stats" class="'+(ui.tab==='stats'?'on':'')+'">Аналитика</button>'
    + '</div>';

  if (ui.tab === 'feed') html += renderFeed();
  else if (ui.tab === 'stats') html += renderStats();
  else html += renderSuspects();

  html += '<div style="display:flex;gap:8px;justify-content:center;margin-top:24px;opacity:.5">'
    + '<button class="ghost" style="font-size:10px" data-a="exportData">💾 Экспорт</button>'
    + '<button class="ghost" style="font-size:10px" data-a="importData">📂 Импорт</button>'
    + '<input type="file" id="import-file" accept=".json" style="display:none">'
    + '</div>';

  if (ui.toast) html += '<div class="toast">'+esc(ui.toast)+'</div>';
  html += renderCourtModal();
  html += renderDossier();
  el.innerHTML = html;
}

function renderFeed() {
  var h = '';
  h += '<div class="filters">'
    + [['active','Активные'],['forgiven','Прощённые'],['all','Все']].map(function(f){
        return '<button class="chip'+(ui.filter===f[0]?' on':'')+'" data-a="filter" data-v="'+f[0]+'">'+f[1]+'</button>';
      }).join('')
    + '<span style="flex:1"></span>'
    + '<button class="chip" data-a="share">📜 Повестка</button>'
    + '</div>';

  h += '<button class="full primary" data-a="openGrudge">+ Зафиксировать косяк</button>';

  if (ui.showGrudgeForm) {
    h += renderGrudgeForm();
  }

  var visible = state.grudges.filter(function(g){
    return ui.filter==='all' ? true : g.status===ui.filter;
  });
  if (visible.length === 0) {
    h += state.suspects.length === 0
      ? '<div class="empty">Реестр пуст. Идеально?<br>Не верим. Начни с внесения подозреваемого — вкладка «Подозреваемые». 🧐</div>'
      : '<div class="empty">Здесь чисто. Слишком чисто…<br>Подозрительно чисто. 🧐</div>';
  } else {
    visible.forEach(function(g){ h += renderGrudgeCard(g); });
  }
  return h;
}

function renderGrudgeCard(g) {
  var s = suspectById(g.suspectId);
  var d = dramaOf(g.drama);
  var h = '<div class="card'+(g.status==='forgiven'?' forgiven':'')+'">';
  if (ui.burstId === g.id) h += '<div class="heart-burst">💗</div>';
  if (g.status === 'forgiven') h += '<div class="stamp">Прощено</div>';
  h += '<div class="row">'
    + '<div class="avatar">'+(s ? s.emoji : '❓')+'</div>'
    + '<div class="grow">'
    +   '<div class="pno">Протокол №'+g.id.slice(0,4).toUpperCase()+'</div>'
    +   '<div class="reason">'+esc(g.reason)+'</div>'
    +   '<div class="who">Подозреваемый: '+(s ? esc(s.name) : 'неизвестно')+'</div>'
    +   '<div class="when">'+fmtDate(g.ts)+'</div>'
    +   (g.price ? '<div class="price">Цена искупления: '+esc(g.price)+'</div>' : '')
    + (g.status==='active' && g.limitDays ? (isExpired(g)
        ? '<div class="price" style="background:rgba(232,93,138,.25);font-weight:700">⏰ Срок истёк! Драма эскалируется</div>'
        : '<div class="price">⏳ Давность: ещё '+daysLeft(g)+' дн.</div>') : '')
    + '</div></div>';
  h += '<div class="cardfoot">'
    + '<span style="font-size:18px" title="'+(d?esc(d.text):'')+'">'+(d?d.label:'😐')+'</span>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">'
    + '<button class="chip" data-a="shareOne" data-v="'+g.id+'">📜 Повестка</button>'
    + (g.status==='active' ? '<button class="chip" data-a="court" data-v="'+g.id+'">⚖️ Суд</button><button class="chip on" data-a="forgive" data-v="'+g.id+'">Амнистировать 💗</button>' : '')
    + (g.status==='active' ? '<button class="ghost" data-a="edit" data-v="'+g.id+'">✏️</button>' : '')
    + '<button class="ghost" data-a="del" data-v="'+g.id+'">Удалить</button>'
    + '</div></div></div>';
  return h;
}

/* формы хранят черновик в ui.draft */
function renderGrudgeForm() {
  var dr = ui.draft || (ui.draft = { suspectId: state.suspects[0] ? state.suspects[0].id : '', reason:'', drama:3, price:'', limitDays:7 });
  var canSave = dr.suspectId && dr.reason.trim().length > 0;
  var h = '<form class="card" onsubmit="return false">';
  h += '<div class="pno" style="font-size:13px;text-transform:none;letter-spacing:0">'+(ui.editId ? '✏️ Правка протокола' : 'Протокол нарушения')+'</div>';
  h += '<label>Кто нарушил(а)</label><div class="chips">'
    + state.suspects.map(function(s){
        return '<button type="button" class="chip'+(dr.suspectId===s.id?' on':'')+'" data-a="fgSuspect" data-v="'+s.id+'">'+s.emoji+' '+esc(s.name)+'</button>';
      }).join('') + '</div>';
  h += '<label>В чём суть косяка</label>'
    + '<textarea id="f-reason" rows="2" placeholder="Опиши недопонимание…">'+esc(dr.reason)+'</textarea>'
    + '<button type="button" class="dice" data-a="diceReason">🎲 Случайная причина</button>';
  h += '<label>Шкала драмы</label><div class="drama">'
    + DRAMA.map(function(d){
        return '<button type="button" class="'+(dr.drama===d.n?'on':'')+'" data-a="fgDrama" data-v="'+d.n+'"><span class="em">'+d.label+'</span>'+d.text+'</button>';
      }).join('') + '</div>';
  h += '<label>Цена искупления</label>'
    + '<input type="text" id="f-price" placeholder="Что требует offender?" value="'+esc(dr.price)+'">'
    + '<button type="button" class="dice" data-a="dicePrice">🎲 Предложить варианты</button>';
  h += '<label>Срок исковой давности</label><div class="chips">'
    + LIMITS.map(function(d){
        return '<button type="button" class="chip'+(dr.limitDays===d?' on':'')+'" data-a="fgLimit" data-v="'+d+'">'+d+' дней</button>';
      }).join('')
    + '<button type="button" class="chip'+(dr.limitDays===0?' on':'')+'" data-a="fgLimit" data-v="0">∞ без срока</button>'
    + '</div>';
  h += '<div class="btnrow">'
    + '<button type="button" class="primary" data-a="saveGrudge"'+(canSave?'':' disabled')+'>'+(ui.editId?'Сохранить правки':'Зафиксировать косяк')+'</button>'
    + '<button type="button" class="ghost" data-a="cancelGrudge">Отмена</button>'
    + '</div></form>';
  return h;
}

function renderSuspects() {
  var h = '';
  if (ui.showSuspectForm) {
    var sf = ui.sdraft || (ui.sdraft = { name:'', emoji:EMOJIS[0], note:'' });
    h += '<form class="card" onsubmit="return false">';
    h += '<div class="pno" style="font-size:13px;text-transform:none;letter-spacing:0">Новый подозреваемый</div>';
    h += '<label>Имя</label><input type="text" id="s-name" placeholder="Имя обидчика" value="'+esc(sf.name)+'">';
    h += '<label>Аватар</label><div class="emojigrid">'
      + EMOJIS.map(function(e){ return '<button type="button" class="'+(sf.emoji===e?'on':'')+'" data-a="sfEmoji" data-v="'+e+'">'+e+'</button>'; }).join('')
      + '</div>';
    h += '<label>Характеристика (необязательно)</label><input type="text" id="s-note" placeholder="Краткая досье" value="'+esc(sf.note)+'">';
    h += '<div class="btnrow">'
      + '<button type="button" class="primary" data-a="saveSuspect"'+(sf.name.trim()?'':' disabled')+'>Внести в реестр</button>'
      + '<button type="button" class="ghost" data-a="cancelSuspect">Отмена</button>'
      + '</div></form>';
  } else {
    h += '<button class="full primary" data-a="openSuspect">+ Новый подозреваемый</button>';
  }
  state.suspects.forEach(function(s){
    var count = state.grudges.filter(function(g){ return g.suspectId===s.id && g.status==='active'; }).length;
    h += '<div class="card"><div class="susrow">'
      + '<div class="avatar big" style="cursor:pointer" data-a="openDossier" data-v="'+s.id+'">'+s.emoji+'</div>'
      + '<div class="grow" style="cursor:pointer" data-a="openDossier" data-v="'+s.id+'"><div class="reason">'+esc(s.name)+'</div>'
      + (s.note ? '<div class="who">'+esc(s.note)+'</div>' : '')
      + '</div>'
      + '<div class="count"><b>'+count+'</b><span>обид</span></div>'
      + '</div></div>';
  });
  return h;
}

/* ============ ДОСЬЕ ПОДОЗРЕВАЕМОГО ============ */
function openDossier(id) {
  ui.dossierId = id;
  render();
}
function closeDossier() { ui.dossierId = null; render(); }

function renderDossier() {
  if (!ui.dossierId) return '';
  var s = suspectById(ui.dossierId);
  if (!s) return '';
  var mine = state.grudges.filter(function(g){ return g.suspectId===s.id; });
  var active = mine.filter(function(g){ return g.status==='active'; });
  var forgiven = mine.filter(function(g){ return g.status==='forgiven'; });
  var expired = active.filter(isExpired);
  var avg = mine.length ? (mine.reduce(function(a,g){ return a+g.drama; },0)/mine.length) : 0;

  var h = '<div style="position:fixed;inset:0;background:rgba(122,36,64,.45);z-index:60;display:flex;align-items:flex-end;justify-content:center;padding:0" data-a="closeDossier">'
    + '<div class="card" style="max-width:430px;width:100%;margin:0;border-radius:20px 20px 0 0;max-height:88vh;overflow-y:auto;background:#FFF6EF;box-shadow:0 -8px 40px rgba(122,36,64,.35);animation:slide .25s ease-out" onclick="event.stopPropagation()">'
    + '<div style="text-align:center;padding:8px 0 16px">'
    + '<div style="font-size:44px">'+s.emoji+'</div>'
    + '<div class="pno" style="font-size:13px;text-transform:none;letter-spacing:0;font-family:Georgia,serif;font-size:22px">'+esc(s.name)+'</div>'
    + (s.note ? '<div class="who" style="margin-top:4px">'+esc(s.note)+'</div>' : '')
    + '<div class="pno" style="margin-top:8px">📁 Дело подозреваемого</div>'
    + '</div>';

  h += '<div class="row" style="gap:8px;flex-wrap:wrap">'
    + '<div class="stat" style="flex:1;min-width:70px"><b>'+mine.length+'</b><span>всего обид</span></div>'
    + '<div class="stat" style="flex:1;min-width:70px"><b>'+active.length+'</b><span>активных</span></div>'
    + '<div class="stat" style="flex:1;min-width:70px"><b>'+avg.toFixed(1)+'</b><span>ср. драма</span></div>'
    + '<div class="stat" style="flex:1;min-width:70px"><b>'+forgiven.length+'</b><span>прощено</span></div>'
    + '</div>';

  if (expired.length) h += '<div class="price" style="margin-top:10px;background:rgba(232,93,138,.25);font-weight:700">⏰ '+expired.length+' обид(ы) с истёкшим сроком</div>';

  if (mine.length === 0) {
    h += '<div class="empty" style="margin-top:14px">Чисто. Пока.<br>Но мы не забыли, кто ты. 🧐</div>';
  } else {
    h += '<div class="pno" style="margin-top:16px">Нарушения в реестре</div>';
    mine.slice().sort(function(a,b){ return b.ts-a.ts; }).forEach(function(g){
      var d = dramaOf(g.drama);
      h += '<div class="card" style="margin-top:10px;padding:12px'+(g.status==='forgiven'?';opacity:.65':'')+'">'
        + '<div class="reason" style="font-size:13px">'+esc(g.reason)+'</div>'
        + '<div class="when">'+fmtDate(g.ts)+' · '+(d?d.label:'')+' · '+(g.status==='active'?(isExpired(g)?'⏰ срок истёк':'активна'):'✅ прощено')+'</div>'
        + (g.price ? '<div class="price">Цена: '+esc(g.price)+'</div>' : '')
        + '</div>';
    });
  }

  h += '<div class="btnrow" style="position:sticky;bottom:0;background:#FFF6EF;padding:12px 0 16px;margin-top:12px">'
    + '<button class="primary" style="padding:14px" data-a="dossierAdd" data-v="'+s.id+'">+ Обида на '+esc(s.name)+'</button>'
    + '</div>'
    + '<div class="btnrow" style="margin-top:8px"><button class="ghost" style="width:100%" data-a="closeDossier">Закрыть дело</button></div>'
    + '</div></div>';
  return h;
}

/* ============ ДЕЙСТВИЯ ============ */
function makeSummons() {
  var active = state.grudges.filter(function(g){ return g.status==='active'; });
  var lines = active.map(function(g, i){
    var s = suspectById(g.suspectId);
    var d = dramaOf(g.drama);
    return (i+1)+'. '+g.reason+' — подозреваемый: '+(s?s.name:'???')+' — уровень драмы: '+(d?d.label:'')+(g.price?' — цена искупления: '+g.price:'');
  });
  return '📜 ОФИЦИАЛЬНАЯ ПОВЕСТКА\nОфициальный реестр косяков и недопониманий\nАктивных нарушений: '+active.length+'\n\n'+lines.join('\n')+'\n\nОбжалованию не подлежит. С любовью 💋';
}

function makeOneSummons(id) {
  var g = null;
  for (var i=0;i<state.grudges.length;i++) if (state.grudges[i].id===id) g = state.grudges[i];
  if (!g) return '';
  var s = suspectById(g.suspectId);
  var d = dramaOf(g.drama);
  var status = g.status==='forgiven' ? 'СТАТУС: ПРОЩЕНО (амнистия оформлена)' : 'СТАТУС: АКТИВНО — обжалованию не подлежит';
  return '📜 ПОВЕСТКА ПО ОДНОМУ НАРУШЕНИЮ\nОфициальный реестр косяков и недопониманий\n\nНарушение: '+g.reason+'\nПодозреваемый: '+(s?s.name:'???')+'\nУровень драмы: '+(d?d.label+' ('+d.text+')':'—')+'\nЗафиксировано: '+fmtDate(g.ts)+(g.price?'\nЦена искупления: '+g.price:'')+'\n'+status+'\n\nС любовью 💋';
}

function shareOne(id) {
  var text = makeOneSummons(id);
  if (!text) return;
  if (navigator.share) {
    navigator.share({ title:'Повестка', text:text }).catch(function(){});
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function(){ toast('Повестка скопирована в буфер'); }, function(){ toast('Не удалось скопировать'); });
  } else {
    prompt('Скопируй повестку вручную:', text);
  }
}

function shareSummons() {
  var text = makeSummons();
  if (navigator.share) {
    navigator.share({ title:'Повестка', text:text }).catch(function(){});
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function(){ toast('Повестка скопирована в буфер'); }, function(){ toast('Не удалось скопировать'); });
  } else {
    prompt('Скопируй повестку вручную:', text);
  }
}