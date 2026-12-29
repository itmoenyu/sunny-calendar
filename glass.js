// The glass tank and the droplet share the same optics. Limit sideways
// displacement on long pieces of glass so a stem stays recognisable.
function paintLens(ctx, img, base, x, y, w, height, angle = 0, rimOnly = false) {
  if (!base || !img.naturalWidth || !img.complete) return;
  const canvas = ctx.canvas, scale = Math.min(2, window.devicePixelRatio || 1);
  const widthPx = Math.ceil(w * scale), heightPx = Math.ceil(height * scale);
  if (canvas.width !== widthPx) canvas.width = widthPx;
  if (canvas.height !== heightPx) canvas.height = heightPx;
  ctx.setTransform(widthPx/w, 0, 0, heightPx/height, 0, 0);
  ctx.clearRect(0, 0, w, height);
  const rim = ctx.roundRect ? Math.min(7,Math.floor(height*.13)) : 0;
  for (let inset=0; inset<=rim; inset++) {
    const bend = rim ? .32*(1-inset/rim)**2 : 0;
    const zx=1+bend*Math.min(1,1.9*height/w), zy=1+bend;
    ctx.save();
    if (inset) {
      ctx.beginPath();
      ctx.roundRect(inset, inset, w - inset*2, height - inset*2, height/2);
      ctx.clip();
    }
    if (rimOnly && inset===rim) {
      // The calendar already shows the unblurred image and its paper overlay.
      // A second copy in the centre would double the contrast under the date.
      ctx.clearRect(0,0,w,height);
    } else {
      ctx.translate(w/2,height/2);
      ctx.rotate(-angle);
      ctx.drawImage(img,(base.x-x)*zx,(base.y-y)*zy,base.w*zx,base.h*zy);
    }
    ctx.restore();
  }
}

// 'color' changes hue and saturation while preserving the source luminance.
// Sky colour stays in the tank. The lens over paper is colourless.
function skyReflection(ctx,top,bottom) {
  const sky=ctx.createLinearGradient(0,top,0,bottom);
  sky.addColorStop(0,'#53baffd4');
  sky.addColorStop(.38,'#86d3ffa6');
  sky.addColorStop(.77,'#c6eeff85');
  sky.addColorStop(1,'#ffffff95');
  return sky;
}

// Keep highlights oriented towards the light as a moving droplet turns.
function lightLens(lens, angle, drift, w, h) {
  const ray = -.55 + drift*.93 - angle;
  const sx=Math.sin(ray), sy=-Math.cos(ray);
  lens.style.setProperty('--ray',ray+'rad');
  lens.style.setProperty('--tilt',angle+'rad');
  // Keep the glint on the rounded shoulder even as the capsule stretches.
  // In the tank the original elliptical reflection is kept intact.
  const onPaper=lens.classList.contains('date-lens');
  const offset=onPaper ? sx*h*.446+Math.tanh(4*sx)*(w-h)/2 : sx*w*.41;
  lens.style.setProperty('--glow-x',(50+offset/w*100)+'%');
  lens.style.setProperty('--glow-y',(50+sy*(onPaper?44.6:41))+'%');
  lens.style.setProperty('--reflection-span',h*.875+'px');
  lens.style.setProperty('--shade-x',-sx);
  lens.style.setProperty('--shade-y',-sy);
}

const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (n,lo,hi)=>Math.max(lo,Math.min(hi,n));

// A flat, damp impression, with a centre that dries sooner than its edges.
// Only a place where the drop actually rested can leave a print.
function leavePrint(spot) {
  const {zone,x,y,w,h,button}=spot;
  if (lessMotion.matches || zone.dock || !button.isConnected) return;
  const host=zone.host;
  const old=host.querySelectorAll('.wet-print');
  if (old.length>=2) old[0].remove();
  const mark=document.createElement('canvas');
  mark.setAttribute('aria-hidden','true');
  mark.className='wet-print';
  const size=1.4;
  mark.style.width=(w*size)+'px';
  mark.style.height=(h*size)+'px';
  mark.style.left=(x-zone.box.left-w*size/2)+'px';
  mark.style.top=(y-zone.box.top-h*size/2)+'px';
  host.append(mark);
  spot.mark=mark;
  const absorb=wetPaper(mark,spot);
  const start=performance.now(), life=2150;
  function dry(time) {
    const t=clamp((time-start)/life,0,1);
    if (!mark.isConnected || t>=1 || lessMotion.matches) {
      mark.remove();
      if (spot.mark===mark) spot.mark=null;
      return;
    }
    absorb(t);
    requestAnimationFrame(dry);
  }
  dry(start);
}

// Viewport coordinates allow the very same node to move between the two
// clipping contexts. At rest it sits behind the ink, never over the text.
function createDroplet(lens,updateCoverage) {
  const canvas=lens.querySelector('canvas'), ctx=canvas.getContext('2d');
  let x=0,y=0,vx=0,vy=0,width=0,height=0,stretch=0,angle=0,light=0;
  let goal, parked, frame, lastTime, curve, held, layer;
  function draw() {
    if (!goal) return;
    const forming=curve?.lift && curve.elapsed<0;
    const zone=forming?curve.source:goal.zone;
    const local=forming || layer===zone;
    const parent=local?zone.host:document.body;
    if (lens.parentNode!==parent) parent.append(lens);
    const kind=local?(zone.dock?'dock-lens':'date-lens'):'flying';
    if (!lens.classList.contains(kind)) lens.className='water-lens '+kind;
    const airborne=kind==='flying';
    const w=width*(1+(airborne ? .29 : .52)*stretch);
    const h=height*(1-(airborne ? .11 : .18)*stretch);
    const ox=local?zone.box.left:0, oy=local?zone.box.top:0;
    lens.style.width=w+'px';
    lens.style.height=h+'px';
    lens.style.transform='translate3d('+(x-ox-w/2)+'px,'+(y-oy-h/2)+'px,0) rotate('+angle+'rad)';
    lightLens(lens,angle,light,w,h);
    const showSurface=local && !!zone.texture;
    canvas.hidden=!showSurface;
    if (showSurface) {
      canvas.style.opacity=zone.alpha;
      paintLens(ctx,zone.img,zone.texture,x,y,w,h,angle,!zone.dock);
      if (zone.dock) {
        ctx.save();
        ctx.globalCompositeOperation='color';
        ctx.fillStyle=skyReflection(ctx,0,h);
        ctx.fillRect(0,0,w,h);
        ctx.restore();
      } else {
        // A flat patch of the photo should stay the same tone through the rim.
        // Match the paper veil on refracted pixels, leaving the centre empty.
        ctx.save();
        ctx.globalCompositeOperation='source-atop';
        ctx.globalAlpha=1-zone.alpha;
        ctx.fillStyle=zone.paper;
        ctx.fillRect(0,0,w,h);
        ctx.restore();
      }
    }
    if (parked && Math.hypot(parked.x-x,parked.y-y)>parked.h*.26) {
      leavePrint(parked);
      parked=null;
    }
    if (!parked && held==null && Math.hypot(goal.x-x,goal.y-y)<2 &&
        Math.hypot(vx,vy)<35 && goal.button.matches('.picked,[aria-current="page"]')) parked=goal;
    updateCoverage(x,y,w,h,angle,zone,vx,vy);
  }
  function settle() {
    curve=held=null;
    x=goal.x; y=goal.y; width=goal.w; height=goal.h;
    layer=goal.zone;
    vx=vy=stretch=angle=light=0;
    if (goal.button.matches('.picked,[aria-current="page"]')) parked=goal;
  }
  function run() {
    if (frame!=null) return;
    lastTime=performance.now();
    frame=requestAnimationFrame(step);
  }
  function turn(dt) {
    const c=curve;
    c.elapsed+=dt;
    if (c.elapsed<0) return;
    const t=Math.min(1,c.elapsed/c.duration);
    if (c.lift) {
      // Rise almost vertically first. A strand of water has time to stretch
      // before the drop veers sideways towards its destination on the paper.
      const v=t*t*(3-2*t), u=v*v;
      const dv=6*t*(1-t)/c.duration;
      x=c.x+c.dx*u; y=c.y+c.dy*v;
      vx=2*c.dx*v*dv; vy=c.dy*dv;
      if (t===1) curve=null;
      return;
    }
    // A quadratic Bézier via (target column, start row). The control point
    // shapes the tangent but never becomes an intermediate selection.
    const u=t*t*(3-c.exit+(c.exit-2)*t);
    const du=t*(2*(3-c.exit)+3*(c.exit-2)*t)/c.duration;
    x=c.x+c.dx*u*(2-u);
    y=c.y+c.dy*u*u;
    vx=2*c.dx*(1-u)*du;
    vy=2*c.dy*u*du;
    if (t===1) curve=null;
  }
  function step(t) {
    frame=null;
    const dt=clamp((t-lastTime)/1000,.001,.05);
    lastTime=t;
    if (held!=null) {
      if (t-held>34) {
        vx*=Math.exp(-26*dt);
        vy*=Math.exp(-26*dt);
      }
    } else if (curve) turn(dt);
    else {
      // Let the spring pick up the last tangent of the curve or the gesture.
      const count=Math.ceil(dt*160), s=dt/count;
      for (let i=0;i<count;i++) {
        const drag=Math.hypot(goal.x-x,goal.y-y)>goal.h*1.6?27:20;
        vx+=((goal.x-x)*258-drag*vx)*s;
        vy+=((goal.y-y)*258-drag*vy)*s;
        x+=vx*s; y+=vy*s;
      }
    }
    const dist=Math.hypot(goal.x-x,goal.y-y), speed=Math.hypot(vx,vy);
    if (held==null && dist<goal.h*(curve?.lift ? .035 : .3)) layer=goal.zone;
    const dock=layer?.dock || (curve?.lift && curve.elapsed<0);
    if (layer && !dock) {
      // A short capsule has a visible axis. Follow motion along the shortest
      // turn and ease back to horizontal when the finger or spring stops.
      const heading=speed>24 ? Math.atan2(vy,vx) : 0;
      const delta=heading-angle;
      angle+=(delta-Math.round(delta/Math.PI)*Math.PI)*(1-Math.exp(-dt*24));
    } else if (speed>20 && !dock && width<height*1.06) {
      const heading=Math.atan2(vy,vx);
      angle=heading+Math.round((angle-heading)/Math.PI)*Math.PI;
    }
    if (dock) angle=0;
    const k=1-Math.exp(-dt*22);
    const size=layer ? goal.h : Math.min(goal.h,49);
    const targetWidth=curve?.lift && dock
      ? curve.height+(curve.width-curve.height)*clamp((-curve.elapsed-.075)/.06,0,1)
      : layer ? goal.w : size;
    width+=(targetWidth-width)*k;
    height+=((curve?.lift && dock ? curve.height : size)-height)*k;
    const intensity=lessMotion.matches?0:Math.min(1,speed/(dock?960:height*10))*(layer?1:clamp(dist/goal.h,0,1));
    stretch+=(intensity-stretch)*(1-Math.exp(-dt*(intensity>stretch?40:16)));
    light+=(clamp((vx+.5*vy)/440,-1,1)-light)*(1-Math.exp(-dt*24));
    const still=speed<1 && stretch<.003 && Math.abs(width-targetWidth)<.12;
    if (lessMotion.matches || (still && (held!=null || dist<.1))) {
      if (held==null) settle();
      else vx=vy=angle=light=stretch=0;
    } else frame=requestAnimationFrame(step);
    draw();
  }
  function aim(target, instant=false, delay=0) {
    if (!target) return;
    const previous=goal, released=held!=null;
    goal=target;
    held=null;
    goal.mark?.remove();
    if (instant || !previous || lessMotion.matches) {
      cancelAnimationFrame(frame); frame=null;
      settle(); draw(); return;
    }
    if (previous===goal && !released) {
      if (frame==null) settle();
      draw();
      return;
    }
    curve=null;
    if (released) {
      vx=clamp(vx,-250,250); vy=clamp(vy,-250,250);
    } else if (previous.zone!==goal.zone) {
      if (layer?.dock && !goal.zone.dock) {
        const dx=goal.x-x, dy=goal.y-y;
        curve={lift:true,x,y,dx,dy,width,height,source:layer,
          duration:clamp(.325+Math.abs(dy)*.0004+(delay ? .103 : 0),.37,.63),elapsed:-Math.max(delay,.075)};
      }
      layer=null;
    } else if (!goal.zone.dock && layer===goal.zone) {
      const dx=goal.x-x, dy=goal.y-y;
      if (Math.abs(goal.x-previous.x)>1 && Math.abs(goal.y-previous.y)>1 &&
          Math.abs(dx)>1 && Math.abs(dy)>1) {
        const duration=clamp(.205+.025*Math.hypot(dx,dy)/goal.h,.23,.36);
        const exit=Math.min(.46,1.25*goal.h*duration/Math.abs(dy));
        curve={x,y,dx,dy,duration,exit,elapsed:0};
      }
    }
    run();
  }
  function track(nx,ny,nearest,zone) {
    const time=performance.now();
    const dt=Math.max(8,time-(held??time-16))/1000;
    vx=(nx-x)/dt; vy=(ny-y)/dt;
    x=nx; y=ny; held=time;
    goal=nearest;
    curve=null; layer=zone;
    run();
  }
  function remove() {
    cancelAnimationFrame(frame);
    frame=goal=parked=held=curve=layer=null;
    lens.remove();
  }
  return {aim,track,remove,draw};
}
