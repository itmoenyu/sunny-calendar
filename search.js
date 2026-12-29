const upcomingDays=7;

// Use the calendar's recurrence rules. Only mark a series seen after
// finding its next occurrence, since today's time may have passed.
function upcomingEvents(now) {
  const time=pad(now.getHours())+':'+pad(now.getMinutes());
  const seen=new Set(), list=[];
  for (let offset=0; offset<upcomingDays; offset++) {
    const day=addDays(now,offset);
    for (const event of eventsFor(day)) {
      if (seen.has(event) || (!offset && event.time && event.time<time)) continue;
      seen.add(event);
      list.push({event,day,offset});
    }
  }
  return list;
}

function connectSearch() {
  const root=$('#quick-search'), trigger=$('[data-do=search]',root);
  const query=$('#query'), reset=$('#search-reset'), results=$('#results');
  const summary=$('#search-summary'), hits=$('#search-matches');
  let refreshTimer;

  function showUpcoming() {
    const now=new Date(), list=upcomingEvents(now);
    const focused=hits.contains(document.activeElement) && document.activeElement.dataset.id;
    const range='接下来 '+upcomingDays+' 天';
    summary.innerHTML=icon('clock')+(list.length
      ? '<b>'+range+'</b><small>共 '+list.length+' 件</small>'
      : '<span>'+range+'暂无安排</span>');
    hits.innerHTML=list.map(({event:e,day,offset})=>{
      const ann=e.type==='anniversary';
      const when=['今天','明天','后天'][offset] || offset+' 天后';
      const detail=md(day)+' · '+(ann?'纪念日':e.time||'全天');
      const stamp=key(day)+(e.time?'T'+e.time:'');
      return action('edit',icon(ann?'heart':'agenda')+
        '<b>'+esc(e.title)+'</b><small>'+esc(detail)+'</small>'+
        '<time datetime="'+esc(stamp)+'" class="'+(offset?'':'due-today')+'">'+when+'</time>',
        'search-hit','编辑'+e.title+'，'+when+'，'+detail,'data-id="'+esc(e.id)+'"');
    }).join('');
    if (focused) (Array.from(hits.children).find(el=>el.dataset.id===focused)||query).focus();

    // Refresh only when the next timed event elapses or the local day changes.
    const next=list.find(item=>!item.offset && item.event.time);
    const refreshAt=next ? +new Date(key(now)+'T'+next.event.time)+60000
                         : addDays(now,1).setHours(0,0,0,0);
    refreshTimer=setTimeout(showUpcoming,refreshAt-now);
  }

  function update() {
    clearTimeout(refreshTimer);
    const term=query.value.trim().toLowerCase();
    reset.title=query.value?'清空搜索':'收起搜索';
    reset.setAttribute('aria-label',reset.title);
    results.hidden=!root.classList.contains('open');
    results.scrollTop=0;
    hits.scrollTop=0;
    results.classList.toggle('upcoming',!term && !results.hidden);
    if (results.hidden) {
      summary.textContent='';
      hits.replaceChildren();
      return;
    }
    if (!term) return showUpcoming();
    const list=opts.events.filter(e=>[e.title,e.note,e.date].some(value=>
      value && value.toLowerCase().includes(term)));
    function highlight(value) {
      const start=value.toLowerCase().indexOf(term);
      if (start<0) return esc(value);
      const end=start+term.length;
      return esc(value.slice(0,start))+'<mark>'+esc(value.slice(start,end))+'</mark>'+esc(value.slice(end));
    }
    summary.innerHTML=icon(list.length?'note':'empty')+'<span>'+
      (list.length?'找到 '+list.length+' 条记录':'没有找到相关记录')+'</span>';
    hits.innerHTML=list.map(e=>{
      const ann=e.type==='anniversary';
      const detail=[e.date,ann?'纪念日':e.time||'全天',e.note].filter(Boolean).join(' · ');
      return action('edit',icon(ann?'heart':'agenda')+
        '<b>'+highlight(e.title)+'</b><small>'+highlight(detail)+'</small>'+icon('right'),
        'search-hit','编辑'+e.title+'，'+detail,'data-id="'+esc(e.id)+'"');
    }).join('');
  }

  function close(restore=false) {
    if (!root.classList.contains('open')) return;
    root.classList.remove('open');
    trigger.setAttribute('aria-expanded','false');
    query.disabled=reset.disabled=true;
    query.value='';
    update();
    if (restore) trigger.focus({preventScroll:true});
  }
  function toggle() {
    if (root.classList.contains('open')) return close(true);
    root.classList.add('open');
    trigger.setAttribute('aria-expanded','true');
    query.disabled=reset.disabled=false;
    update();
    query.focus({preventScroll:true});
  }
  query.addEventListener('input',update);
  reset.addEventListener('click',()=>{
    if (!query.value) return close(true);
    query.value='';
    update();
    query.focus({preventScroll:true});
  });
  root.addEventListener('keydown',e=>{
    if (e.isComposing || e.keyCode===229) return;
    if (e.key==='Escape') {
      e.preventDefault();
      close(true);
      return;
    }
    if (!hits.childElementCount) return;
    if (e.key==='Enter' && e.target===query && query.value.trim()) {
      e.preventDefault();
      hits.firstElementChild.click();
    } else if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      const hit=e.target.closest('.search-hit');
      if (!hit && e.target!==query) return;
      e.preventDefault();
      const down=e.key==='ArrowDown';
      const next=hit ? (down?hit.nextElementSibling:hit.previousElementSibling)
                     : (down?hits.firstElementChild:hits.lastElementChild);
      (next||query).focus();
    }
  });
  function dismiss(e) {
    if (!root.contains(e.target)) close();
  }
  document.addEventListener('pointerdown',dismiss,true);
  document.addEventListener('focusin',dismiss);
  return {toggle,close};
}
