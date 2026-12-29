function connectCalendarGlass({onDate,onTab,onDetail,onSwipe}) {
  const dock={host:document.getElementById('dock'),dock:true,img:document.getElementById('wallpaper'),alpha:.84,items:[]};
  const dates={host:null,dock:false,img:new Image(),items:[]};
  const paper=document.getElementById('paper'), art=document.getElementById('design');
  dates.paper=getComputedStyle(paper).backgroundColor;
  const lens=document.getElementById('lens');
  const pool=createPool(dock.host);
  const primary=createDroplet(lens,cover);
  let secondary, single=true, active=dock, press, surfaceURL, impact;
  const sample=document.createElement('canvas');
  sample.width=sample.height=5;
  const reader=sample.getContext('2d',{willReadFrequently:true});
  // Read a small patch only after an upload or a change in layout. Changing
  // the ink keeps the glass clear, including over very dark photographs.
  function isDark(area,box,alpha) {
    const {texture:s,img}=area;
    if (!s || !img.src.startsWith('blob:') || alpha<.4) return false;
    const k=img.naturalWidth/s.w;
    reader.fillStyle='#fffdf5';
    reader.fillRect(0,0,5,5);
    reader.drawImage(img,(box.left-s.x)*k,(box.top-s.y)*k,box.width*k,box.height*k,0,0,5,5);
    const pixels=reader.getImageData(0,0,5,5).data;
    let sum=0;
    for(let i=0;i<pixels.length;i+=4) sum+=.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2];
    return sum/25*alpha+252*(1-alpha)<145;
  }
  function ink(area) {
    if (area===dock) {
      const brand=document.querySelector('.brand');
      brand.classList.toggle('dark-photo',isDark(dock,brand.getBoundingClientRect(),1));
    } else {
      paper.classList.toggle('dark-photo',isDark(dates,paper.getBoundingClientRect(),dates.alpha));
    }
    for(const item of area.items) {
      item.button.classList.toggle('dark-photo',isDark(area,item.button.getBoundingClientRect(),area===dock ? 1 : area.alpha));
    }
  }
  const dropFor=zone=>zone===dates && secondary?secondary:primary;
  const selection=zone=>zone.items.find(item=>item.button.matches('.picked,[aria-current="page"]'));
  function cover(x,y,w,h,angle,zone,vx=0,vy=0) {
    if (single || zone.dock) pool.follow(x,y,w,h,angle,vx);
    // Trigger on the first actual arrival, regardless of how long the spring,
    // a held drag or an incoming drop from the page took to reach the end.
    if (impact && zone===dock) {
      const {target,side}=impact;
      impact.speed=Math.max(impact.speed,Math.hypot(vx,vy*.7));
      if (Math.hypot(target.x-x,target.y-y)<target.h*.1) {
        const force=clamp(.64+.36*Math.sqrt(impact.speed/1650),.64,1.08);
        impact=null;
        pool.spill(side,force);
      }
    }
    const cos=Math.cos(angle), sin=Math.sin(angle);
    for (const area of single?[dates,dock]:[zone]) {
      for (const item of area.items) {
        item.refract?.(x,y,w,h,cos,sin);
        const dx=item.x-x, dy=item.y-y;
        const along=Math.max(0,Math.abs(dx*cos+dy*sin)-(w-h)/2);
        const distance=Math.hypot(along,dy*cos-dx*sin);
        const value=clamp((h*.5+item.h*.35-distance)/(item.h*.68),0,1).toFixed(3);
        if (item.cover===value) continue;
        item.cover=value;
        item.button.style.setProperty('--cover',value);
      }
    }
  }
  function measure(zone) {
    if (!zone.host) return;
    const rect=zone.host.getBoundingClientRect();
    zone.box=rect;
    if (zone.dock) pool.resize(rect);
    zone.items=Array.from(zone.host.querySelectorAll('button:not(:disabled)'),button=>{
      const b=button.getBoundingClientRect();
      // Only the visible lens shrinks. Each date keeps the entire cell as its hit area.
      const h=zone.dock?rect.height-10:Math.min(b.width*.79,b.height*.82,56);
      const w=zone.dock?b.width*.95:Math.min(b.width*.93,h*1.22);
      const item={button,zone,x:b.left+b.width/2,y:b.top+b.height/2,w,h};
      if (button.hasAttribute('data-date') && button.getAttribute('aria-current')==='date') {
        item.refract=prepareInk(item);
      }
      return item;
    });
    if (!zone.dock && zone.items.length) {
      zone.host.style.setProperty('--drop-h',zone.items[0].h+'px');
    }
    align(zone);
  }
  function align(zone) {
    zone.texture=null;
    if (!zone.host || !zone.img.complete || !zone.img.naturalWidth || (zone===dates && !surfaceURL)) {
      if (zone===dates) paper.classList.remove('dark-photo');
      return;
    }
    const rect=(zone.dock?zone.img:art).getBoundingClientRect();
    const ratio=Math.max(rect.width/zone.img.naturalWidth,rect.height/zone.img.naturalHeight);
    const w=zone.img.naturalWidth*ratio,h=zone.img.naturalHeight*ratio;
    const x=rect.left+(rect.width-w)/2,y=rect.top+(rect.height-h)/2;
    zone.texture={w,h,x,y};
    ink(zone);
    if (zone.dock) pool.sample(zone.img,zone.texture,zone.alpha);
  }
  function surface(url,veil) {
    dates.alpha=1-veil/100;
    if (surfaceURL===url) return;
    surfaceURL=url;
    dates.texture=null;
    paper.classList.remove('dark-photo');
    dates.items.forEach(item=>item.button.classList.remove('dark-photo'));
    if (url) dates.img.src=url;
    else dates.img.removeAttribute('src');
  }
  function layout() {
    if (press) return;
    measure(dock); measure(dates);
    primary.aim(selection(single?active:dock),true);
    if (secondary && dates.host) secondary.aim(selection(dates),true);
  }
  const observer=new ResizeObserver(entries=>{
    for (const {target} of entries) {
      const zone=target===dock.host?dock:dates;
      if (!zone.host) continue;
      const b=target.getBoundingClientRect(), a=zone.box;
      if (!a || Math.abs(a.width-b.width)>.1 || Math.abs(a.height-b.height)>.1) {
        layout();
        break;
      }
    }
  });
  function startIndependentDrop() {
    if (single || secondary || !dates.host) return;
    const clone=lens.cloneNode(true);
    clone.removeAttribute('id');
    secondary=createDroplet(clone,(x,y,w,h,angle,zone,vx)=>{
      if (zone===dates) cover(x,y,w,h,angle,zone);
      if (clone.classList.contains('flying')) pool.follow(x,y,w,h,angle,vx);
    });
    secondary.aim(selection(dock),true);
  }
  function clearIndependentDrop() {
    if (!secondary) return;
    secondary.remove();
    secondary=null;
    if (!single && dates.host) {
      const {x,y,w,h}=selection(dock);
      cover(x,y,w,h,0,dates);
    }
  }
  function mount(grid,shared) {
    const modeChanged=shared!==single;
    // A restored preference should not start an animation on entry.
    const drawFromPool=!shared && grid && !secondary && (active===dates || (modeChanged && dates.host));
    single=shared;
    if (dates.host) observer.unobserve(dates.host);
    dates.host=grid;
    dates.items=[];
    if (grid) {
      measure(dates);
      observer.observe(grid);
    }
    if (single || !grid) clearIndependentDrop();
    if (!grid && active===dates) {
      active=dock;
      primary.aim(selection(dock));
    } else if (modeChanged || (single && active===dates)) {
      primary.aim(selection(single?active:dock),modeChanged || !lens.classList.contains('dock-lens'));
    } else primary.draw();
    if (drawFromPool) startIndependentDrop();
    if (secondary) secondary.aim(selection(dates),!drawFromPool);
  }
  function moveTo(button) {
    const item=dates.items.find(item=>item.button===button);
    if (!item) return;
    impact=null;
    active=dates;
    startIndependentDrop();
    dropFor(dates).aim(item);
  }
  function navigate(name,releaseSpeed=0) {
    const target=dock.items.find(item=>item.button.dataset.tab===name);
    if (!target) return;
    const old=selection(dock);
    const source=selection(single?active:dock);
    const side=name==='calendar' ? -1 : name==='theme' ? 1 : 0;
    impact=null;
    if (side && source!==target && !lessMotion.matches) {
      impact={target,side,speed:releaseSpeed};
    }
    active=dock;
    old?.button.removeAttribute('aria-current');
    target.button.setAttribute('aria-current','page');
    primary.aim(target);
    if (old!==target) onTab(name);
  }
  function nearest(zone,x,y) {
    let best=null, min=Infinity;
    for (const item of zone.items) {
      const dist=Math.hypot(item.x-x,item.y-y);
      if (dist<min) { best=item; min=dist }
    }
    return best;
  }
  function inside(zone,x,y) {
    if (!zone.host) return false;
    const b=zone.box;
    return x>=b.left && x<=b.right && y>=b.top && y<=b.bottom;
  }
  function down(e) {
    if (press || e.button!==0 || !e.isPrimary) return;
    const button=e.target.closest('button');
    const zone=dock.host.contains(e.target)?dock:dates;
    const item=zone.items.find(item=>item.button===button);
    if (!item) return;
    impact=null;
    const {clientX:x,clientY:y}=e;
    const previous=selection(single?active:zone);
    const fresh=zone===dates && !single && !secondary;
    if (fresh) startIndependentDrop();
    press={id:e.pointerId,item,previous,fresh,x,y,time:performance.now(),drag:false,swipe:false,
      lastX:x,lastY:y,lastMove:performance.now(),speed:0,
      dx:item.x-x,dy:item.y-y,canSwipe:zone===dates && item!==selection(dates)};
    button.setPointerCapture(e.pointerId);
    if (zone===dock) {
      dock.host.classList.add('held');
      pool.ripple(x-dock.box.left,y-dock.box.top,.56);
    }
    dropFor(zone).aim(item);
  }
  function move(e) {
    const p=press;
    if (!p || p.id!==e.pointerId || p.swipe) return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if (!p.drag) {
      if (Math.hypot(dx,dy)<5) return;
      // A short horizontal swipe on unselected paper still pages the calendar.
      if (p.canSwipe && performance.now()-p.time<210 && Math.abs(dx)>Math.abs(dy)*1.65) {
        p.swipe=true;
        dropFor(p.item.zone).aim(p.previous);
        return;
      }
      p.drag=true;
      dates.host?.classList.add('dragging');
    }
    const zone=p.item.zone;
    const now=performance.now(), ms=Math.max(8,now-p.lastMove);
    const speed=Math.hypot(e.clientX-p.lastX,e.clientY-p.lastY)*1000/ms;
    p.speed+=(speed-p.speed)*(1-Math.exp(-ms/23));
    p.lastX=e.clientX;p.lastY=e.clientY;p.lastMove=now;
    let x=e.clientX+p.dx,y=e.clientY+p.dy;
    let hit=zone;
    if (single && dates.host) {
      hit=inside(dock,e.clientX,e.clientY)?dock:inside(dates,e.clientX,e.clientY)?dates:null;
    }
    if (hit) {
      if (hit!==zone) { x=e.clientX; y=e.clientY }
      const first=hit.items[0],last=hit.items.at(-1);
      x=clamp(x,first.x,last.x);
      y=hit===dock?first.y:clamp(y,first.y,last.y);
    }
    p.target=hit?nearest(hit,x,y):null;
    dropFor(zone).track(x,y,p.target||p.item,hit);
  }
  function finish(e) {
    const p=press;
    if (!p || (e.pointerId!==undefined && p.id!==e.pointerId)) return;
    press=null;
    dates.host?.classList.remove('dragging');
    dock.host.classList.remove('held');
    const drop=dropFor(p.item.zone);
    const dest=p.drag?p.target:p.item;
    if (e.type!=='pointerup' || !dest) {
      if (p.fresh) clearIndependentDrop();
      else drop.aim(p.previous);
      return;
    }
    if (p.swipe) {
      const dx=e.clientX-p.x;
      if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(e.clientY-p.y)*1.65) onSwipe(dx>0?-1:1);
      else if (p.fresh) clearIndependentDrop();
      return;
    }
    if (dest.zone===dock) navigate(dest.button.dataset.tab,p.speed*Math.exp(-(performance.now()-p.lastMove)/76));
    else if (dest===p.previous && !p.drag && !p.fresh && dest.button.classList.contains('picked')) {
      drop.aim(dest);
      onDetail();
    } else {
      active=dates;
      onDate(dest.button.dataset.date);
    }
  }
  for (const area of [dock,dates]) {
    area.img.addEventListener('load',()=>{ align(area); dropFor(area).draw() });
  }
  dock.host.addEventListener('pointerdown',down);
  paper.addEventListener('pointerdown',e=>{if (e.target.closest('.day')) down(e)});
  window.addEventListener('pointermove',move);
  for (const type of ['pointerup','pointercancel','lostpointercapture','blur']) window.addEventListener(type,finish);
  dock.host.addEventListener('click',e=>{
    const button=e.target.closest('[data-tab]');
    if (button && !e.detail) navigate(button.dataset.tab);
  });
  dock.host.addEventListener('keydown',e=>{
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const i=dock.items.findIndex(item=>item.button===e.target);
    const target=dock.items[(i+(e.key==='ArrowLeft'?3:1))%4];
    target.button.focus();
    navigate(target.button.dataset.tab);
  });
  window.addEventListener('resize',layout);
  window.addEventListener('scroll',layout,{passive:true});
  paper.addEventListener('animationend',e=>{
    if (e.animationName!=='enter' || !dates.host || press) return;
    // Only the paper moved. Re-measuring the fixed dock here would stop
    // its spring on the way back to the Calendar tab.
    measure(dates);
    if (single && active===dates) primary.aim(selection(dates),true);
    if (secondary) secondary.aim(selection(dates),true);
  });
  measure(dock);
  primary.aim(selection(dock),true);
  window.addEventListener('pageshow',e=>{
    if (!e.persisted || !dates.host) return;
    active=dock;
    impact=null;
    clearIndependentDrop();
    dates.host.querySelectorAll('.wet-print').forEach(mark=>mark.remove());
    layout();
  });
  observer.observe(dock.host);
  return {mount,surface,navigate,moveTo,hasDateDrop:()=>single?active===dates:!!secondary,
          focusDate(){impact=null;active=dates}};
}
