// The bar is a shallow pool. Its reflections are cached, and only a tug
// on the surface or an impact needs an animation frame.
function createPool(host) {
  const surface=document.createElement('canvas'), neck=document.createElement('canvas');
  surface.id='pool-surface';
  neck.id='water-thread';
  surface.setAttribute('aria-hidden','true');
  neck.setAttribute('aria-hidden','true');
  host.prepend(surface);
  document.body.append(neck);
  const water=surface.getContext('2d'), thread=neck.getContext('2d');
  const bed=document.createElement('canvas'), glass=bed.getContext('2d');
  const shine=document.createElement('canvas'), ctx=shine.getContext('2d');
  let box, scale, width, height, sky, waves=[], frame, link, splash, previous, wakeX;
  const pad=104, above=148, below=48;
  const physics=createWaterPhysics(ripple);
  function init(canvas,w,h) {
    canvas.width=Math.ceil(w*scale);
    canvas.height=Math.ceil(h*scale);
    canvas.getContext('2d').setTransform(scale,0,0,scale,0,0);
  }
  function line(c,colour,thick=1) {
    c.strokeStyle=colour;
    c.lineWidth=thick;
    c.lineCap='round';
    c.stroke();
  }
  function reflection() {
    // The shallow water catches the sky. The caustics brighten at the walls.
    // Warp a small caustic field in two directions. The brighter, narrower
    // ridges are places where nearby rays would meet on the bottom.
    const rays=document.createElement('canvas');
    rays.width=shine.width;rays.height=shine.height;
    const r=rays.getContext('2d'), pixels=r.createImageData(rays.width,rays.height);
    const centres=[];
    for (let j=-2;j<height/18+3;j++) {
      centres[j+2]=[];
      for (let i=-2;i<width/42+3;i++) {
        centres[j+2][i+2]=[i+.5+.43*Math.sin(i*18+j*4),j+.5+.43*Math.cos(i*7-j*31)];
      }
    }
    let p=0;
    for (let j=0;j<rays.height;j++) for (let i=0;i<rays.width;i++) {
      const a=i/scale, b=j/scale;
      const x=a/42+.22*Math.sin(b*.15+a*.055)+.08*Math.sin(a*.146-b*.1);
      const y=b/18+.25*Math.sin(a*.064-b*.07)+.09*Math.sin(b*.25+a*.15);
      const u=Math.floor(x),v=Math.floor(y);
      let d=10,e=10;
      for(let m=v+1;m<=v+3;m++) for(let n=u+1;n<=u+3;n++) {
        const c=centres[m][n], q=(c[0]-x)**2+(c[1]-y)**2;
        if (q<d) {e=d;d=q} else if (q<e) e=q;
      }
      const s=(Math.sqrt(e)-Math.sqrt(d))*18;
      pixels.data[p++]=pixels.data[p++]=pixels.data[p++]=255;
      const edge=Math.abs(b/height*2-1);
      pixels.data[p++]=(108/(1+s*s)+20/(1+.056*s*s))*(.71+.26*Math.sin(7*x-4*y))*(.38+.62*edge);
    }
    r.putImageData(pixels,0,0);
    ctx.drawImage(rays,0,0,width,height);
    // A few pinpricks of reflected sky along the two banks.
    for (let i=0;i<19;i++) {
      const x=18+(width-36)*((i*.618)%1),y=(i%2?height-10:10)+4*Math.sin(i*10);
      ctx.beginPath();ctx.ellipse(x,y,1+1.5*(1+Math.sin(i*7)),.95,-.13,0,Math.PI*2);
      ctx.fillStyle='#ffffffad';ctx.fill();
    }
  }
  function sample(img,texture,alpha) {
    // Use the original cover crop, before any glints, icons or moving glass.
    // The centre is registered to the wallpaper at 1:1, including on upload.
    surface.style.opacity=alpha;
    paintLens(glass,img,texture,box.left+width/2,box.top+height/2,width,height);
    glass.drawImage(shine,0,0,width,height);
    drawSurface(performance.now());
  }
  function resize(rect) {
    box=rect;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    neck.style.left=(box.left-pad)+'px';
    neck.style.top=(box.top-above)+'px';
    physics.resize(rect.width,rect.height,-rect.left,window.innerWidth-rect.left,
      Math.min(rect.height+below,window.innerHeight-rect.top)-2);
    if (width===rect.width && height===rect.height && dpr===scale) return;
    width=rect.width;height=rect.height;scale=dpr;
    init(surface,width,height);
    init(bed,width,height);
    init(shine,width,height);
    sky=skyReflection(water,5,height);
    init(neck,width+2*pad,above+height+below);
    neck.style.width=(width+2*pad)+'px';
    neck.style.height=(above+height+below)+'px';
    waves=[];link=splash=previous=null;
    reflection();
    paint(performance.now());
  }
  function ripple(x,y,strength=1,start=performance.now()) {
    if (lessMotion.matches) return;
    if (waves.length>=4) waves.shift();
    waves.push({x,y,strength,start});
    run();
  }
  function ring(w,t,r) {
    const alpha=w.strength*(1-t)**1.55;
    water.save();
    water.globalAlpha=alpha;
    water.beginPath();
    water.ellipse(w.x,w.y,r,.38*r,0,0,Math.PI*2);
    line(water,'#23768d66',3.6);
    water.beginPath();
    water.ellipse(w.x,w.y-1,r+1,.38*r+.4,0,0,Math.PI*2);
    line(water,'white',2.1);
    water.restore();
  }
  function drawSurface(now) {
    water.clearRect(0,0,width,height);
    waves=waves.filter(w=>now-w.start<1000);
    if (!waves.length) water.drawImage(bed,0,0,width,height);
    else {
      const wave=waves.at(-1), age=clamp((now-wave.start)/1000,0,1);
      // A passing ripple bends just the strip of scenery under its crest.
      // No zoom or jump at either end of the ripple.
      for (let i=0;i<bed.width;i+=4) {
        const d=Math.abs(i*width/bed.width-wave.x)-218*age;
        const offset=2.8*(1-age)*wave.strength*Math.sin(d*.11)*Math.exp(-((d/76)**2));
        const crop=Math.abs(offset)*bed.height/height;
        water.drawImage(bed,i,crop-offset*bed.height/height,4,bed.height-2*crop,
                        i*width/bed.width,0,4*width/bed.width,height);
      }
    }
    water.beginPath();
    for(let x=0;x<=width+2;x+=2) {
      let y=6+1.45*Math.sin(.055*x)+.82*Math.sin(.117*x);
      for(const w of waves) {
        const t=clamp((now-w.start)/1000,0,1);
        const d=Math.abs(w.x-x)-235*t;
        y+=5*w.strength*Math.sin(.114*d)*Math.exp(-((d/55)**2))*(1-t);
      }
      water.lineTo(x,y);
    }
    line(water,'#1d78aa61',3.1);
    line(water,'#ffffffef',1.35);
    water.lineTo(width,height);
    water.lineTo(0,height);
    water.closePath();
    water.save();
    water.globalCompositeOperation='color';
    water.fillStyle=sky;
    water.fill();
    water.restore();
    for(const w of waves) {
      const t=clamp((now-w.start)/1000,0,1);
      const r=11+205*(1-(1-t)**2);
      ring(w,t,r);
      if(r>37) ring(w,t,r-30);
    }
  }
  function filament(bx,tx,ty,thin) {
    // Two curved flanks with a narrow waist join the lower cap to the bank.
    const base=4, foot=33-13*thin, tip=15-10*thin;
    const mid=(bx+tx)/2, waist=1.2+10*(1-thin)**2;
    const d=base-ty;
    const shape=new Path2D();
    shape.moveTo(bx-foot,base);
    shape.bezierCurveTo(bx-foot*.32,base,mid-waist,ty+d*.68,mid-waist,ty+d*.46);
    shape.bezierCurveTo(mid-waist,ty+d*.22,tx-tip,ty+d*.22,tx-tip,ty);
    shape.lineTo(tx+tip,ty);
    shape.bezierCurveTo(tx+tip,ty+d*.22,mid+waist,ty+d*.22,mid+waist,ty+d*.46);
    shape.bezierCurveTo(mid+waist,ty+d*.68,bx+foot*.32,base,bx+foot,base);
    const light=thread.createLinearGradient(bx-foot,base,bx+foot,base);
    light.addColorStop(0,'#a5eeff80');
    light.addColorStop(.32,'#e3fcffcc');
    light.addColorStop(.64,'#79caeb77');
    light.addColorStop(.94,'#baf4fd99');
    thread.fillStyle=light;
    thread.fill(shape);
    const rim=thread.createLinearGradient(0,ty,0,base);
    rim.addColorStop(0,'#ffffff00');rim.addColorStop(.15,'#fffffffa');
    thread.shadowColor='#19567691';thread.shadowBlur=2;
    thread.strokeStyle=rim;thread.lineWidth=1.8;thread.stroke(shape);
    thread.shadowBlur=0;
    thread.beginPath();thread.moveTo(bx-foot*.61,base);
    thread.quadraticCurveTo(mid-waist*.25,base-d*.1,mid-waist*.45,ty+d*.4);
    line(thread,'#ffffffcc',1.5);
  }
  function bead(x,y,r) {
    thread.beginPath();thread.ellipse(x,y,r,r*1.22,0,0,Math.PI*2);
    thread.fillStyle='#8fdbeb96';thread.fill();line(thread,'#ffffffff',1.05);
    thread.beginPath();thread.arc(x-r*.25,y-r*.53,.34*r,0,Math.PI*2);
    thread.fillStyle='white';thread.fill();
  }
  function spill(side,force) {
    if (!lessMotion.matches) physics.jet(side,force,performance.now());
  }
  function sprayBead(p) {
    const fade=clamp(1-p.drain/.066,0,1);
    const r=p.r*(.42+.58*fade);
    const speed=Math.hypot(p.vx,p.vy);
    const tail=clamp((speed-70)/290,0,1);
    const stretch=(1+p.squash)*(.65+.35*fade);
    thread.save();
    thread.globalAlpha=fade;
    thread.translate(p.x,p.y);
    thread.save();
    thread.rotate(Math.atan2(p.vx,-p.vy));
    thread.scale(1/stretch,stretch);
    // A slow bead is round. The trailing end narrows as the bead accelerates.
    const tip=r*(1+.28*tail), shoulder=r*(1-.17*tail);
    thread.beginPath();
    thread.moveTo(0,tip);
    thread.bezierCurveTo(-r*.55,shoulder,-r,r*(.55-.16*tail),-r,0);
    thread.bezierCurveTo(-r,-r*.552,-r*.552,-r,0,-r);
    thread.bezierCurveTo(r*.552,-r,r,-r*.552,r,0);
    thread.bezierCurveTo(r,r*(.55-.16*tail),r*.55,shoulder,0,tip);
    thread.closePath();
    // Leave the light fixed in screen space while the water turns.
    thread.restore();
    const wash=thread.createLinearGradient(0,-r,0,r);
    wash.addColorStop(0,'#d2f8ffeb');
    wash.addColorStop(.48,'#54c6f6e3');
    wash.addColorStop(1,'#c5f3ffe0');
    thread.fillStyle=wash;
    thread.shadowColor='#17456899';thread.shadowBlur=1.8*scale;
    thread.shadowOffsetY=scale;
    thread.fill();
    thread.shadowColor='transparent';
    line(thread,'#ffffffdd',.9);
    thread.beginPath();
    thread.ellipse(-r*.24,-r*.46,.33*r,.19*r,-.55,0,Math.PI*2);
    thread.fillStyle='#fff';thread.fill();
    thread.restore();
  }
  function drawSpray() {
    for (const p of physics.drops) {
      if (p.age<=0) continue;
      if (p.crest && p.age<.176) {
        const recoil=1-clamp((p.age-.078)/.098,0,1);
        thread.save();
        thread.translate(p.ox,p.oy);
        thread.rotate(Math.atan2(p.x-p.ox,p.oy-p.y));
        thread.scale(.44*recoil,1);
        const tip=-Math.hypot(p.x-p.ox,p.y-p.oy)*recoil*recoil;
        filament(0,0,tip,Math.min(p.age/.096,1));
        if (recoil<1) bead(0,tip,2.4);
        thread.restore();
      }
      sprayBead(p);
    }
  }
  function paint(now) {
    if (lessMotion.matches) physics.clear();
    else physics.advance(now);
    drawSurface(now);
    thread.clearRect(0,0,width+2*pad,above+height+below);
    thread.save();thread.translate(pad,above);
    drawSpray();
    if (link) filament(link.base,link.x,link.y,link.thin);
    if (splash) {
      const t=clamp((now-splash.start)/305,0,1);
      const {base,x,y}=splash;
      if (t>=1) splash=null;
      else {
        const u=Math.min(1,t*2.4);
        if (u<1) filament(base,x+(base-x)*u,y*(1-u)**2,1-u);
      }
    }
    thread.restore();
  }
  function run() {
    if (frame==null) frame=requestAnimationFrame(t=>{
      frame=null;
      paint(t);
      if (waves.length || splash || physics.drops.length) run();
    });
  }
  function follow(cx,cy,w,h,angle,vx=0) {
    const x=cx-box.left,y=cy-box.top;
    const near=x>0 && x<width && y>=0 && y<=height+5;
    if (!previous || lessMotion.matches) {
      previous={x,y,inPool:near};
      return;
    }
    const old=previous;
    if (near && old.inPool) {
      if (wakeX==null) wakeX=old.x;
      if (Math.abs(x-wakeX)>48) {
        ripple(wakeX,y,.4);
        wakeX=x;
      }
    } else wakeX=null;
    const leaving=old.inPool && y<0;
    const arriving=!old.inPool && near;
    previous={x,y,inPool:near};
    if (leaving) {
      splash=null;
      link={base:clamp(old.x,32,width-32)};
      ripple(link.base,8,.73);
    }
    if (arriving) {
      ripple(x,12);
      splash=null;
    }
    const edge=h*.5+Math.abs(Math.sin(angle))*(w-h)*.5;
    if (!link && y>old.y && y<0 && y+edge>-18 && x>22 && x<width-22) {
      link={base:clamp(x,32,width-32)};
    }
    if (!link) return;
    const reach=Math.hypot(x-link.base,Math.min(y+edge,0));
    link.x=clamp(x,link.base-64,link.base+64);
    link.y=clamp(y+edge*.76,-68,1);
    link.thin=clamp(reach/53,0,1);
    if (near || y>0) link=null;
    else if (reach>=53) {
      splash={...link,x:(link.x+link.base)/2,y:Math.max(-34,link.y*.52),start:performance.now()};
      physics.detach(splash.x,splash.y,vx,splash.start);
      ripple(link.base,6);
      link=null;
    }
    paint(performance.now());
    run();
  }
  return {resize,sample,follow,ripple,spill};
}
