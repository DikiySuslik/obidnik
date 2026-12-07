'use strict';
/* ============ ДАННЫЕ ============ */
var STORAGE_KEY = 'obidnik_v1';
var DRAMA = [
  { n:1, label:'🙄', text:'Мелочь' },
  { n:2, label:'😤', text:'Замечено' },
  { n:3, label:'😭', text:'Трагедия' },
  { n:4, label:'😱', text:'Скандал' },
  { n:5, label:'💀', text:'Разрыв' },
];
var REASONS = [
  'Не ответила на сообщение 4 часа',
  'Смотрела сериал без меня',
  'Съела мою последнюю конфету',
  'Поставил(а) лайк чужому фото',
  'Забыл(а) важное событие',
  'Опоздал(а) на 15 минут',
  'Фразой «да ладно тебе» обесценил(а) мои чувства',
  'Рассказал(а) мой секрет третьим лицам',
  'Не понял(а) шутку. Совсем',
  'Выбрал(а) пиццу вместо меня',
  'Молчал(а), когда я явно ждал(а) извинений',
  'Снял(а) это всё на камеру',
  'Перевёл(а) тему, когда я драматизировал(а)',
  'Обещал(а) и не сделал(а)',
  'Посмотрел(а) мем и прошёл мимо',
  'Нарушил(а) договорённости',
  'Предал(а) доверие в мелочах',
];
var PRICE_IDEAS = ['Куплю кофе','Цветы без повода','100 поклонов','Серенада под окном','Освободить место справа','Пожалуйста, навсегда','Плюшевый медведь','Официальный пирожок'];
var EMOJIS = ['🤴','🦊','🐱','👑','💘','🌸','🐸','🦄','🍓','🫶','😼','🐰','🧁','🍒','🫠'];

function seedData() {
  var now = Date.now(), day = 86400000;
  return {
    suspects: [
      { id:'s1', name:'Любимый', emoji:'🤴', note:'Главный подозреваемый' },
      { id:'s2', name:'Подруга Лена', emoji:'🦊', note:'Подельщик(ца) интриг' },
      { id:'s3', name:'Кот Барсик', emoji:'🐱', note:'Холоден и недоступен' },
    ],
    grudges: [
      { id:'g1', suspectId:'s1', reason:'Не ответил(а) на «я скучаю» целые сутки', drama:4, price:'Официальные цветы', status:'active', ts: now - day*3, forgivenTs:null },
      { id:'g2', suspectId:'s3', reason:'Лёг на человека, когда не хотелось', drama:2, price:'Пожалуйста, навсегда', status:'active', ts: now - day, forgivenTs:null },
      { id:'g3', suspectId:'s2', reason:'Сказал(а), что мой план «нереалистичен»', drama:3, price:'Серенада под окном', status:'forgiven', ts: now - day*5, forgivenTs: now - day*4 },
      { id:'g4', suspectId:'s1', reason:'Выбрал(а) пиццу с ананасами', drama:5, price:'Разрыв отношений (обжалованию не подлежит)', status:'active', ts: now - day*0.2, forgivenTs:null },
    ],
  };
}
function loadState() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) { var p = JSON.parse(raw); if (p && p.suspects && p.grudges) return p; }
  } catch (e) {}
  return seedData();
}
function fmtDate(ts) {
  var d = new Date(ts);
  return d.toLocaleDateString('ru-RU', { day:'numeric', month:'long' }) + ' ' + d.toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit' });
}
function uid() { return Math.random().toString(36).slice(2, 9); }
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function dramaOf(n) { for (var i=0;i<DRAMA.length;i++) if (DRAMA[i].n===n) return DRAMA[i]; return null; }

/* ============ ИСКОВАЯ ДАВНОСТЬ ============ */
var DAY = 86400000;
var LIMITS = [3, 7, 30]; // дней
function deadlineOf(g) { return g.ts + (g.limitDays || 7) * DAY; }
function daysLeft(g) { return Math.ceil((deadlineOf(g) - Date.now()) / DAY); }
function isExpired(g) { return g.status === 'active' && Date.now() > deadlineOf(g); }

/* эскалация просроченных обид (драма +1, максимум 5) */
function checkEscalation() {
  var changed = false, escalated = [];
  state.grudges.forEach(function(g){
    if (g.status !== 'active') return;
    var dl = deadlineOf(g);
    var next = (g.escalatedAt || 0) + DAY;
    if (Date.now() > dl && Date.now() >= next && g.drama < 5) {
      g.drama += 1;
      g.escalatedAt = Date.now();
      changed = true;
      escalated.push(g);
    }
  });
  if (changed) { save(); render(); }
  return escalated;
}