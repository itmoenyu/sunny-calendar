// Dimensions in CSS pixels, time in seconds. A fixed timestep keeps short
// collisions and the surface-tension spring stable across display refresh rates.
function createWaterPhysics(onContact) {
  const step=1/180, gravity=1850, drops=[];
  let width,height,left,right,floor,clock;
  function clear() {
    drops.length=0;
    clock=null;
  }
  function resize(w,h,l,r,bottom) {
    if (width!==w || height!==h) clear();
    width=w; height=h; left=l; right=r; floor=bottom;
  }
  function emit(x,y,vx,vy,r,delay=0,crest=false) {
    if(drops.length>=36) drops.shift();
    const mass=r*r*r;
    drops.push({x,y,vx,vy,r,mass,age:-delay,crest,ox:x,oy:y,
      squash:0,rate:0,bounces:0,drain:0});
  }
  function jet(side,force,now) {
    advance(now);
    const inset=height*.15,x=side<0?inset:width-inset,y=height*.19;
    const speed=force*Math.sqrt(height/70);
    // Launch impulses only. Once detached, the beads are free to meet one
    // another, hit glass or fall back into the pool at different times.
    const spread=side*speed;
    emit(x,y,122*spread,-368*speed,4.15*force,0,true);
    emit(x-3*side,y-3,10*spread,-416*speed,3*force,.018);
    emit(x+2*side,y+2,158*spread,-229*speed,2.36*force,.032);
    emit(x-5*side,y-3,-42*spread,-294*speed,2*force,.052);
    emit(x,y,61*spread,-269*speed,1.65*force,.073);
    onContact(x,y,.8*force,now);
  }
  function detach(x,y,vx,now) {
    advance(now);
    const drift=clamp(vx*.09,-42,42);
    emit(x-3,y,drift-46,-96,2.95);
    emit(x+4,y*.7,drift+57,-67,1.82,.02);
  }
  function bounce(p,nx,ny,depth,elasticity) {
    p.x+=nx*depth; p.y+=ny*depth;
    const incoming=-(p.vx*nx+p.vy*ny);
    if (incoming<=0) return;
    const impulse=incoming*(1+elasticity);
    p.vx+=nx*impulse;
    p.vy+=ny*impulse;
    p.rate-=Math.min(19,incoming*.07);
  }
  function move(p,time) {
    p.age+=step;
    if (p.age<=0) return;
    if (p.drain>0) {
      p.drain+=step;
      p.y+=step*22;
      return;
    }
    const speed=Math.hypot(p.vx,p.vy);
    // Air drag per unit mass increases as radius decreases.
    const resistance=1/(1+step*(.16+.0034*speed/p.r));
    p.vx*=resistance;
    p.vy=(p.vy+gravity*step)*resistance;
    p.x+=p.vx*step; p.y+=p.vy*step;
    const rim=p.r*1.27+1;
    if(p.x<left+rim) bounce(p,1,0,left+rim-p.x,.62);
    if(p.x>right-rim) bounce(p,-1,0,p.x+rim-right,.62);
    if(p.y>floor-rim) {
      bounce(p,0,-1,p.y+rim-floor,.31);
      p.vx*=.78;
      if (++p.bounces>1 || Math.abs(p.vy)<52) p.drain=step;
    }
    // Rounded glass wall and open surface. Only a returning bead can re-enter.
    if (p.vy>0 && !p.drain && p.y>-p.r) {
      const radius=height*.5,cx=clamp(p.x,radius,width-radius);
      const dx=p.x-cx,dy=p.y-radius,d=Math.hypot(dx,dy);
      const depth=radius+p.r-d;
      if (depth>0 && d>0) {
        const normalY=dy/d;
        if (normalY<-.28) {
          p.drain=step;
          onContact(p.x,p.y+p.r,clamp(p.r*p.vy/2400,.12,.58),time);
        } else {
          bounce(p,dx/d,normalY,depth,.48);
        }
      }
    }
    // Damped return to a round bead after stretching, collision or coalescence.
    const target=Math.min(.24,speed*speed*.0000017);
    p.rate+=((target-p.squash)*1480-p.rate*20)*step;
    p.squash=clamp(p.squash+p.rate*step,-.34,.34);
  }
  function merge() {
    for (let i=0;i<drops.length;i++) {
      const a=drops[i];
      if (a.age<.055 || a.drain) continue;
      for (let j=drops.length-1;j>i;j--) {
        const b=drops[j];
        if (b.age<.055 || b.drain) continue;
        const dx=b.x-a.x,dy=b.y-a.y;
        if (dx*dx+dy*dy>(a.r+b.r)**2 || dx*(b.vx-a.vx)+dy*(b.vy-a.vy)>=0) continue;
        // Preserve volume and momentum when the two surfaces join.
        const m=a.mass+b.mass, ratio=b.mass/m;
        a.x+=dx*ratio; a.y+=dy*ratio;
        a.vx+=(b.vx-a.vx)*ratio; a.vy+=(b.vy-a.vy)*ratio;
        a.r=Math.cbrt(m);a.mass=m; a.rate+=8;
        drops.splice(j,1);
      }
    }
  }
  function advance(now) {
    if (!drops.length) {clock=now;return}
    if (clock==null) clock=now;
    if (now-clock>1000) {clear();clock=now;return}
    while (clock+1000*step<=now && drops.length) {
      clock+=1000*step;
      for (const p of drops) move(p,clock);
      merge();
      for(let i=drops.length-1;i>=0;i--){
        if (drops[i].drain>.066 || drops[i].age>1) drops.splice(i,1);
      }
    }
    if(!drops.length) clock=now;
  }
  return {resize,clear,jet,detach,advance,drops};
}
