// Uploaded pictures are kept out of localStorage so large months do not crowd out events.
const pictures = new Map();
const imageDb = new Promise((resolve,reject)=>{
  const req = indexedDB.open('sunny-calendar-images',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('pictures');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(new Error('blocked'));
}).catch(()=>null);
let themedMonth = monthKey(selected);
function themePage() {
  const month = parse(themedMonth+'-01');
  const control = (id,text) => `<section class="design-line">
    <div class="preview ${id==='wall'?'scenery':'backing'}" data-preview="${id}"></div>
    <div class="design-content"><h3>${text}</h3>
      <div class="row">${action('upload',icon('upload')+'上传图片','upload','','data-image="'+id+'"')}
      ${action('remove-image',icon('reset'),'square','恢复默认'+text,'data-image="'+id+'" '+(pictures.has(id)?'':'disabled'))}
      </div></div></section>`;
  return `<div class="page-head dashed"><h1>装扮</h1></div>
    <div class="scroll design-body">
      ${control('wall','页面背景')}
      <div class="month-control">
        ${action('theme-prev',icon('left'),'square','上个月')}
        <b>${month.getFullYear()} 年 ${month.getMonth()+1} 月</b>
        ${action('theme-next',icon('right'),'square','下个月')}</div>
      ${control(themedMonth,'本月日历底板')}
      <label class="range">纸张遮罩<input type="range" min="22" max="93" aria-label="底板遮罩" value="${opts.veils[themedMonth]??64}" ${pictures.has(themedMonth)?'':'disabled'}><output>${opts.veils[themedMonth]??64}%</output></label>
      <p class="hint">背景用于整个应用，底板仅用于所选月份。图片只保存在这台设备上。</p>
      ${action('preview-month','查看这个月','primary')}
    </div>`;
}
function applyDesign() {
  const id=tab==='theme'?themedMonth:monthKey(selected);
  const url=pictures.get(id);
  design.style.backgroundImage=url?'url("'+url+'")':'';
  design.classList.toggle('custom',!!url);
  design.style.setProperty('--veil',(opts.veils[id]??64)/100);
  dateGlass.surface(url,opts.veils[id]??64);
  if (tab==='theme') {
    document.querySelectorAll('[data-preview]').forEach(div=>{
      const src=pictures.get(div.dataset.preview);
      if (src) div.style.backgroundImage='url("'+src+'")';
    });
  }
}
function showPicture(id,blob) {
  if (pictures.has(id)) URL.revokeObjectURL(pictures.get(id));
  if (blob) pictures.set(id,URL.createObjectURL(blob));
  else pictures.delete(id);
  if (id==='wall') wall.src = pictures.get('wall') || defaultWall;
}
async function restorePictures() {
  const db=await imageDb;
  if (!db) return;
  const cursor=db.transaction('pictures').objectStore('pictures').openCursor();
  cursor.onsuccess=()=>{
    const item=cursor.result;
    if (!item) { if (tab==='theme') render(); else applyDesign(); return }
    showPicture(item.key,item.value);
    item.continue();
  };
}
async function storePicture(id,blob) {
  const db=await imageDb;
  if (db) {
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('pictures','readwrite');
      const table=tx.objectStore('pictures');
      if (blob) table.put(blob,id); else table.delete(id);
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error);
    });
  }
  showPicture(id,blob);
  if (!blob) { delete opts.veils[id]; save() }
  render();
  toast(!db?'存储不可用，图片仅在当前页面有效':blob?'已应用图片':'已恢复默认');
}
function upload(id) {
  const file=document.createElement('input');
  file.type='file';
  file.accept='image/jpeg,image/png,image/webp,image/avif,image/gif';
  file.onchange=async()=>{
    const source=file.files[0];
    if (!source) return;
    const url=URL.createObjectURL(source);
    let blob;
    try {
      const img=new Image();
      img.src=url;
      await img.decode();
      const factor=Math.min(1,(id==='wall'?2600:1600)/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.91));
      if (!blob) throw Error();
    } catch { toast('无法读取这张图片，请换一张 JPG 或 PNG 图片'); return }
    finally { URL.revokeObjectURL(url) }
    try { await storePicture(id,blob) }
    catch { toast('图片未保存，请检查浏览器存储空间') }
  };
  file.click();
}

$('.brand').innerHTML=wordmark;
$('#binding').innerHTML=('<span>'+ring+ring+'</span>').repeat(2);
$('#cat').innerHTML=kitten;
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const quickSearch=connectSearch();
const dateGlass=connectCalendarGlass({
  onTab(name) {
    $('#toast').classList.remove('visible');
    tab=name;
    if (tab==='theme') themedMonth=monthKey(selected);
    render(true);
    if (scrollY) scrollTo(0,0);
  },
  onDate:id=>select(parse(id)),
  onDetail:()=>openSheet('当日安排',details()),
  onSwipe:shift
});
const navigate=dateGlass.navigate;
function goHome(d=today()) {
  view='month';
  if (tab==='calendar') select(d);
  else { selected=d; navigate('calendar') }
}
let swipe, suppressClick=0;
paper.addEventListener('pointerdown',e=>{
  suppressClick=0;
  if (tab!=='calendar' || e.button!==0 || !e.isPrimary || e.target.closest('.month-head,.add,.day')) return;
  swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
});
paper.addEventListener('pointercancel',()=>swipe=null);
// A mobile browser can omit the synthesized click directly after a flick.
paper.addEventListener('pointerup',e=>{
  if (e.pointerType!=='touch' || !e.isPrimary || !e.target.closest('.today')) return;
  if (!document.elementFromPoint(e.clientX,e.clientY)?.closest('.today')) return;
  suppressClick=performance.now()+300;
  select(today());
});
window.addEventListener('pointerup',e=>{
  if (swipe?.id!==e.pointerId) return;
  const dx=e.clientX-swipe.x, dy=e.clientY-swipe.y;
  swipe=null;
  if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.65) {
    suppressClick=performance.now()+300;
    shift(dx>0?-1:1);
  }
});
document.addEventListener('click',e=>{
  if (paper.contains(e.target) && performance.now()<suppressClick && e.detail) return;
  const b=e.target.closest('button[data-do]');
  if (!b || b.disabled) return;
  const data=b.dataset;
  switch (data.do) {
    case 'home': goHome(); break;
    case 'today': select(today()); break;
    case 'prev': case 'next': shift(data.do==='prev'?-1:1); break;
    case 'jump': jumpSheet(); break;
    case 'set-today': $('#jump-form').elements.date.value=key(today()); break;
    case 'month':
      view='month';
      select(fitDay(selected.getFullYear(),Number(data.month),selected.getDate()));
      break;
    case 'date': {
      if (e.detail) return; // Pointer gestures already committed on release.
      if (data.date===key(selected) && dateGlass.hasDateDrop()) openSheet('当日安排',details());
      else { select(parse(data.date)); if (!e.detail) $('.picked')?.focus() }
      break;
    }
    case 'detail': openSheet('当日安排',details()); break;
    case 'close': sheet.close(); break;
    case 'settings': settingsSheet(); break;
    case 'search': quickSearch.toggle(); break;
    case 'edit':
      quickSearch.close(true);
      editSheet(opts.events.find(x=>x.id===data.id).type,data.id);
      break;
    case 'new': case 'new-ann': editSheet(data.do==='new'?'agenda':'anniversary'); break;
    case 'delete': {
      const item=opts.events.find(x=>x.id===data.id);
      openSheet('确认删除',`<p class="question">删除「${esc(item.title)}」${item.repeat==='none'?'':'和全部重复事项'}？</p>
        <div class="actions">${action('edit','取消','ghost','','data-id="'+data.id+'"')}${action('confirm-delete','删除','danger solid','','data-id="'+data.id+'"')}</div>`);
      break;
    }
    case 'confirm-delete':
      opts.events=opts.events.filter(item=>item.id!==data.id);
      if (save()) toast('已删除');
      sheet.close(); render();
      break;
    case 'theme-prev': case 'theme-next': {
      const d=parse(themedMonth+'-01');
      const next=at(d.getFullYear(),d.getMonth()+(data.do==='theme-prev'?-1:1),1);
      if (inRange(next)) { themedMonth=monthKey(next); render() }
      break;
    }
    case 'upload': upload(data.image); break;
    case 'remove-image': storePicture(data.image,null).catch(()=>toast('暂时无法恢复默认图片')); break;
    case 'preview-month': {
      const d=parse(themedMonth+'-01');
      goHome(fitDay(d.getFullYear(),d.getMonth(),selected.getDate()));
      break;
    }
  }
});
sheet.addEventListener('click',e=>{
  if (e.target!==sheet) return;
  const r=sheet.getBoundingClientRect();
  if (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) sheet.close();
});
sheet.addEventListener('submit',e=>{
  e.preventDefault();
  if (e.target.id==='jump-form') {
    view=e.target.elements.view.value;
    sheet.close();
    select(parse(e.target.elements.date.value));
  } else submitEvent(e.target);
});
document.addEventListener('input',e=>{
  const el=e.target;
  if (el.dataset.opt) { opts[el.dataset.opt]=el.checked; save(); render() }
  if (el.name==='reminder') $('.reminder-hint').hidden=el.value==='off';
  if (el.type==='range') {
    opts.veils[themedMonth]=Number(el.value);
    $('output').textContent=el.value+'%';
    applyDesign(); save();
  }
});
document.addEventListener('keydown',e=>{
  if (sheet.open || tab!=='calendar' || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('#dock,#quick-search')) return;
  const arrow={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
  if (e.key in arrow && ['month','week'].includes(view)) {
    e.preventDefault();
    select(addDays(selected,arrow[e.key]));
    $('.picked')?.focus({preventScroll:true});
  }
  if (e.key==='PageUp'||e.key==='PageDown') { e.preventDefault(); shift(e.key==='PageUp'?-1:1) }
  if (e.key==='Home') { e.preventDefault(); select(today()) }
});
render();
restorePictures();
checkReminders();
setInterval(checkReminders,15000);
document.addEventListener('visibilitychange',()=>{ if (!document.hidden) checkReminders() });
