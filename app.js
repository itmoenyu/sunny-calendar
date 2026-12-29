'use strict';
const $ = (selector, element = document) => element.querySelector(selector);
const page = $('#page'), sheet = $('#sheet'), paper = $('#paper'), design = $('#design');
const wall = $('#wallpaper');
const defaultWall = wall.getAttribute('src');
const names = '日一二三四五六';
const palette = ['#e27155','#579e74','#548fce','#a87ac6','#e7a12f'];
const order = ['month','year','week','day'];
const viewNames = {month:'月',year:'年',week:'周',day:'日'};
const pad = n => String(n).padStart(2,'0');
const key = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const monthKey = d => key(d).slice(0,7);
const parse = value => new Date(value+'T12:00:00');
const at = (year,month,day) => new Date(year,month,day,12);
const addDays = (d,n) => at(d.getFullYear(),d.getMonth(),d.getDate()+n);
const diff = (a,b) => Math.round((parse(key(a))-parse(key(b)))/86400000);
const inRange = d => d.getFullYear() >= 1901 && d.getFullYear() <= 2099;
const fitDay = (year,month,day) => at(year,month,Math.min(day,at(year,month+1,0).getDate()));
const md = d => (d.getMonth()+1)+'月'+d.getDate()+'日';
const label = d => d.getFullYear()+'年'+md(d)+' 周'+names[d.getDay()];
const esc = x => String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => parse(key(new Date()));
let currentDay = key(today()), selected = today(), tab = 'calendar', view = 'month';
let opts = { monday:true, lunar:true, marks:true, weekends:true, singleDrop:true, events:[], veils:{} };
try { Object.assign(opts, JSON.parse(localStorage.getItem('sunny-v1')) || {}) } catch {}
function save() {
  try { localStorage.setItem('sunny-v1',JSON.stringify(opts)); return true }
  catch { toast('浏览器存储不可用，本次更改仅在当前页面有效'); return false }
}
let toastId;
function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.add('visible');
  clearTimeout(toastId);
  toastId = setTimeout(()=>t.classList.remove('visible'),2800);
}
const action = (doWhat, body, cls='', title='', extra='') =>
  `<button type="button" data-do="${doWhat}" class="${cls}" ${title ? `aria-label="${esc(title)}" title="${esc(title)}"` : ''} ${extra}>${body}</button>`;
const addButton = (mode='new') => action(mode,icon('plus'),'add',mode==='new'?'添加日程':'添加纪念日');
const dateInput = (value,name='date') => `<input type="date" name="${name}" required value="${value}" min="1901-01-01" max="2099-12-31">`;
const choices = (map,active) => Object.entries(map).map(([v,t])=>`<option value="${v}" ${String(active)===v?'selected':''}>${t}</option>`).join('');
const lunarCache = new Map();
function almanac(date) {
  const id = key(date);
  if (!lunarCache.has(id)) {
    const solar = Solar.fromYmd(date.getFullYear(), date.getMonth()+1, date.getDate());
    const lunar = solar.getLunar(), holiday = HolidayUtil.getHoliday(id);
    const term = lunar.getJieQi(), dayName = lunar.getDayInChinese(), month = lunar.getMonthInChinese()+'月';
    const festivals = [...lunar.getFestivals(),...solar.getFestivals()];
    const fest = (festivals[0] || '').replace(/^(元旦|国庆|劳动)节$/, '$1');
    const mark = holiday ? (holiday.isWork()?'班':'休') : '';
    const shortFest = fest.replace(/^(?:世界|全国|中国|国际)/,'');
    const minor = term || (shortFest.length<=4 ? shortFest : '') || (lunar.getDay()===1 ? month : dayName);
    lunarCache.set(id,{term,fest,mark,minor,full:'农历'+lunar.getYearInGanZhi()+'年 · '+month+dayName,
      notes:[...festivals,term,mark ? (mark==='班'?'调休上班':'休息日') : ''].filter(Boolean).join(' · ')});
  }
  return lunarCache.get(id);
}
function firstDayOfWeek(d) { return addDays(d,-((d.getDay()+(opts.monday?6:0))%7)) }
function matches(event,d) {
  const id = key(d);
  if (event.date === id) return true;
  if (event.date > id || !event.repeat) return false;
  const start = parse(event.date);
  switch (event.repeat) {
    case 'day': return true;
    case 'week': return start.getDay()===d.getDay();
    case 'month': return start.getDate()===d.getDate();
    case 'year': return id.slice(5)===event.date.slice(5);
    default: return false;
  }
}
const eventsFor = d => opts.events.filter(x=>matches(x,d)).sort((a,b)=>a.time.localeCompare(b.time));
function shift(n) {
  let next;
  if (view==='year' || view==='month') next = fitDay(selected.getFullYear(),selected.getMonth()+n*(view==='year'?12:1),selected.getDate());
  else next = addDays(selected,n*(view==='week'?7:1));
  select(next);
}
function select(date) {
  if (!inRange(date)) return toast('支持 1901 年至 2099 年');
  const grid = $('.days');
  const target = grid?.querySelector('[data-date="'+key(date)+'"]:not(.other)');
  const sameView = grid && (grid.classList.contains('rows1') ? view==='week' : view==='month');
  selected = date;
  if (view==='month' || view==='week') dateGlass.focusDate();
  if (!target || !sameView) return render();
  // Keep the grid, lens, pointer and keyboard focus alive during a change of day.
  const last = $('.picked',grid);
  last.classList.remove('picked');
  last.setAttribute('aria-pressed','false');
  target.classList.add('picked');
  target.setAttribute('aria-pressed','true');
  $('.month-head').outerHTML=header();
  if (view==='month') $('.summary').outerHTML=summary();
  else {
    $('.detail-scroll').innerHTML=details();
    $('.detail-scroll').scrollTop=0;
    applyDesign();
  }
  dateGlass.moveTo(target);
}
function header() {
  const y = selected.getFullYear(), m = selected.getMonth()+1;
  const text = view==='year' ? y+'年' : m+'月';
  const extra = view==='year'?'':y+'年';
  const title = `<span class="big-month">${digits(view==='year'?y:m,2.95)}${text.slice(-1)}</span>
    <span class="year-label">${extra}${icon('down')}</span>`;
  const direction = view==='day' ? ['前一天','后一天'] : ['上一'+viewNames[view],'下一'+viewNames[view]];
  return `<div class="month-head">
    ${action('jump',title,'month-title',label(selected)+'，跳转日期或切换视图')}
    <div class="shift">${action('prev',icon('left'),'small-btn',direction[0])}
    ${action('today','今天','today','回到今天')}${action('next',icon('right'),'small-btn',direction[1])}</div>
    </div>`;
}
function weekdayRow() {
  return `<div class="weekdays dashed">${Array.from({length:7},(_,i)=>{
    let n=(i+Number(opts.monday))%7;
    return `<span class="${opts.weekends && (n===0||n===6)?'weekend':''}">${names[n]}</span>`;
  }).join('')}</div>`;
}
function cell(d) {
  const id=key(d), a=almanac(d), picked = id===key(selected), isToday=id===currentDay;
  const classes = ['day',d.getMonth()!==selected.getMonth() && view==='month'?'other':'',
    opts.weekends && [0,6].includes(d.getDay())?'weekend':'',picked?'picked':''].join(' ');
  const items = eventsFor(d);
  const dots = items.slice(0,3).map(e=>`<i style="--color:${e.color}"></i>`).join('');
  const info = [label(d),a.full,a.notes,isToday?'今天':'',items.length?items.length+'项安排':''].filter(Boolean).join('，');
  return action('date', `${isToday?todayRing:''}${digits(d.getDate())}
    ${opts.lunar ? `<span class="lunar ${a.term?'solar-term':a.fest?'festival':''}">${a.minor}</span>` : ''}
    ${a.mark && opts.marks ? `<span class="status ${a.mark==='班'?'work':''}">${a.mark}</span>` : ''}
    ${dots?`<span class="dots">${dots}</span>`:''}`,classes,info,
    `data-date="${id}" aria-pressed="${picked}" ${isToday?'aria-current="date"':''} ${inRange(d)?'':'disabled'}`);
}
function summary() {
  const items=eventsFor(selected), cur=key(selected)===currentDay;
  const head=cur?'今日日程':md(selected);
  const first=items[0], text=first ? [first.time,first.title,items.length>1?'等 '+items.length+' 项':''].filter(Boolean).join(' ') : '暂无日程';
  return `<div class="summary dashed">
    ${action('detail',icon('note')+'<b>'+head+'</b><span class="teaser">'+esc(text)+'</span>','summary-main','查看'+label(selected)+'日程')}
    ${addButton()}</div>`;
}
function calendarPage() {
  let html = header();
  if (view==='year') {
    html += '<div class="year-grid">';
    for (let m=0;m<12;m++) {
      let year = selected.getFullYear(), start = at(year,m,1);
      let skip = diff(start,firstDayOfWeek(start));
      const days = Array.from({length:at(year,m+1,0).getDate()},(_,i)=>{
        let id=key(at(year,m,i+1));
        return `<i class="${id===currentDay?'mini-today':''}" style="${i===0?'grid-column:'+(skip+1):''}">${id===currentDay?todayRing:''}${i+1}</i>`;
      }).join('');
      html += action('month',`<b>${m+1}月</b><span>${days}</span>`,'mini '+(m===selected.getMonth()?'chosen':''),'查看'+(m+1)+'月',`data-month="${m}"`);
    }
    return html+'</div>';
  }
  if (view==='day') return html+`<div class="detail-scroll scroll">${details()}</div>`;
  const start=firstDayOfWeek(view==='week'?selected:at(selected.getFullYear(),selected.getMonth(),1));
  const rows = view==='week' ? 1 : Math.max(5,Math.ceil(diff(at(selected.getFullYear(),selected.getMonth()+1,1),start)/7));
  html += weekdayRow()+`<div class="days rows${rows}">`;
  for (let i=0;i<rows*7;i++) html+=cell(addDays(start,i));
  return html+'</div>'+(view==='week'?`<div class="detail-scroll scroll">${details()}</div>`:summary());
}
function empty(text) { return `<div class="empty">${icon('empty')}<p>${text}</p></div>` }
const repeats = {none:'不重复',day:'每天',week:'每周',month:'每月',year:'每年'};
function countdown(e) {
  let target = parse(e.date);
  if (e.repeat==='year' && target<today()) {
    const m=target.getMonth(), d=target.getDate();
    for (let y=today().getFullYear(); y<=today().getFullYear()+8;y++) {
      target=at(y,m,d);
      if (target>=today() && target.getMonth()===m) break;
    }
  }
  const days=diff(target,today());
  return days===0?'就是今天':days<0?'已过 '+(-days)+' 天':'还有 '+days+' 天';
}
function entry(e,all=false) {
  const desc = [all?e.date:'',e.type==='anniversary'?'纪念日':e.time||'全天',e.repeat!=='none'?repeats[e.repeat]+'重复':'',e.note].filter(Boolean).join(' · ');
  return action('edit',`<span class="color" style="--color:${e.color}"></span><span class="entry-body">
    <b>${esc(e.title)}</b><small>${esc(desc)}</small></span>
    ${e.type==='anniversary'?`<strong>${countdown(e)}</strong>`:''}${icon('right')}`,'item', '编辑'+e.title,`data-id="${e.id}"`);
}
function details() {
  const a = almanac(selected), entries=eventsFor(selected);
  return `<div class="detail-head"><div><h3>${label(selected)}</h3>
    <p>${a.full}</p>${a.notes?`<p class="festival">${a.notes}</p>`:''}</div>${addButton()}</div>
    ${entries.length?entries.map(e=>entry(e)).join(''):empty('这一天还没有安排')}`;
}
function listPage() {
  const isAgenda=tab==='agenda';
  const title = isAgenda?'日程':'纪念日';
  const entries=opts.events.filter(e=>e.type===tab).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const heading = `<div class="page-head dashed"><h1>${title}</h1>${addButton(isAgenda?'new':'new-ann')}</div>`;
  if (!entries.length) return heading+`<div class="blank">${icon(isAgenda?'agenda':'heart')}<h3>还没有${title}</h3>
    ${action(isAgenda?'new':'new-ann','添加'+title,'primary')}</div>`;
  return heading+`<div class="scroll library">${entries.map(e=>entry(e,true)).join('')}</div>`;
}
function render(enter=false) {
  page.innerHTML = tab==='calendar'?calendarPage():tab==='theme'?themePage():listPage();
  page.classList.remove('enter');
  if (enter) { void page.offsetWidth; page.classList.add('enter') }
  applyDesign();
  dateGlass.mount($('.days'),opts.singleDrop);
}
function openSheet(title,content) {
  sheet.innerHTML = `<header class="sheet-top"><h2 id="sheetTitle">${title}</h2>${action('close',icon('close'),'square','关闭')}</header>${content}`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  const focus = $('[data-focus]',sheet);
  if (focus) focus.focus({preventScroll:true});
}
function jumpSheet() {
  openSheet('日期与视图',`<form id="jump-form"><div class="segments">
    ${order.map(v=>`<label><input type="radio" name="view" value="${v}" ${view===v?'checked':''}><span>${viewNames[v]}视图</span></label>`).join('')}
    </div><label class="field">跳转到${dateInput(key(selected))}</label>
    <div class="actions">${action('set-today','今天','ghost')}<button class="primary">确定</button></div></form>`);
}
function settingsSheet() {
  const settings=[['singleDrop','日历与导航共用一滴水'],['monday','以周一为每周第一天'],['lunar','显示农历、节日和节气'],['marks','标记调休和补班'],['weekends','周末使用珊瑚色']];
  openSheet('日历设置',settings.map(([name,label])=>`<label class="switch">${label}<input type="checkbox" data-opt="${name}" ${opts[name]?'checked':''}></label>`).join('')+
    '<p class="hint">调休标记以本地历法库已收录的年份为准。图片和日程只保存在当前浏览器。</p>');
}
function editSheet(type,id) {
  const ann=type==='anniversary';
  const base = opts.events.find(e=>e.id===id) || {type, title:'', time:'', date:key(selected), note:'', repeat:'none', color:palette[ann?0:1], reminder:'off'};
  const title = (id?'编辑':'添加')+(ann?'纪念日':'日程');
  openSheet(title,`<form id="event-form" data-id="${id||''}" data-type="${type}">
    <input data-focus type="text" name="title" required maxlength="60" aria-label="名称" placeholder="${ann?'纪念日名称':'日程标题'}" value="${esc(base.title)}">
    <div class="form-line"><label class="field">日期${dateInput(base.date)}</label>
    ${ann?'':`<label class="field">时间（留空为全天）<input type="time" name="time" value="${base.time}"></label>`}</div>
    <div class="form-line"><label class="field">重复<select name="repeat">${choices(ann?{none:'不重复',year:'每年'}:repeats,base.repeat)}</select></label>
    <label class="field">提醒<select name="reminder">${choices({off:'不提醒',0:'准时',10:'提前 10 分钟',60:'提前 1 小时',1440:'提前 1 天'},base.reminder)}</select></label></div>
    <p class="hint reminder-hint" ${base.reminder==='off'?'hidden':''}>页面保持打开时弹出提醒，全天事项默认在 09:00 提醒。</p>
    <label class="field">备注<textarea name="note" rows="2" maxlength="400" placeholder="写点什么…">${esc(base.note)}</textarea></label>
    <div class="swatches">${palette.map((color,i)=>`<label style="--color:${color}"><input type="radio" name="color" aria-label="${'红绿蓝紫黄'[i]}色" value="${color}" ${color===base.color?'checked':''}><span>${icon('check')}</span></label>`).join('')}</div>
    ${id && base.repeat!=='none'?'<p class="hint">修改或删除会应用到整个重复系列。</p>':''}
    <div class="actions">${id?action('delete',icon('trash')+'删除','danger','','data-id="'+id+'"'):action('close','取消','ghost')}
    <button class="primary">保存</button></div></form>`);
}
function submitEvent(form) {
  const id=form.dataset.id, data=Object.fromEntries(new FormData(form));
  if (!data.title.trim()) { form.elements.title.focus(); return }
  const e={ time:'', ...data, title:data.title.trim(), id:id || (Date.now().toString(36)+Math.random().toString(36).slice(2,6)), type:form.dataset.type };
  opts.events=opts.events.filter(item=>item.id!==id).concat(e);
  if (tab==='calendar' && !matches(e,selected)) selected=parse(e.date);
  sheet.close();
  if (save()) toast('已保存');
  render();
  checkReminders();
}
const shown=new Set();
function checkReminders() {
  const now = new Date();
  if (currentDay!==key(now)) {
    if (currentDay===key(selected)) selected=today();
    currentDay=key(now);
    render();
  }
  for (const e of opts.events) {
    if (e.reminder==='off') continue;
    const future = new Date(+now+Number(e.reminder)*60000);
    const tag=e.id+key(future)+(e.time||'09:00');
    if (matches(e,future) && pad(future.getHours())+':'+pad(future.getMinutes())===(e.time||'09:00') && !shown.has(tag)) {
      shown.add(tag);
      const notice = document.createElement('button');
      notice.className='notice';
      notice.textContent='提醒 · '+md(future)+' '+(e.time||'全天')+' '+e.title+'　知道了';
      notice.onclick=()=>notice.remove();
      (sheet.open ? sheet : document.body).append(notice);
    }
  }
}
