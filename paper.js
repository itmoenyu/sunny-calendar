// The paper, the pen and the water are separate layers. Only points in the
// footprint of the lens are displaced. Original pen paths are never mutated.
function prepareInk(item) {
  const ring=item.button.querySelector('.today-ring');
  const size=item.h*1.085, unit=size/100;
  ring.style.setProperty('--ink-size',size+'px');
  const strokes=Array.from(ring.querySelectorAll('path'),path=>{
    const original=path.dataset.source||path.getAttribute('d');
    path.dataset.source=original;
    path.setAttribute('d',original);
    const length=path.getTotalLength(), n=Math.ceil(length/1.3);
    const pts=Array.from({length:n+1},(_,i)=>path.getPointAtLength(length*i/n));
    return {path,original,pts};
  });
  let bent=false;
  return (x,y,w,h,cos,sin)=>{
    const dx=item.x-x, dy=item.y-y;
    if (Math.hypot(dx,dy)>(size+w)*.5 || lessMotion.matches) {
      if (bent) strokes.forEach(s=>s.path.setAttribute('d',s.original));
      bent=false;
      return;
    }
    bent=true;
    const axis=(w-h)*.5, r=h*.5;
    for (const s of strokes) {
      let path='';
      for (const p of s.pts) {
        const u=dx+(p.x-50)*unit,v=dy+(p.y-50)*unit;
        const a=clamp(u*cos+v*sin,-axis,axis);
        const bx=u-a*cos,by=v-a*sin;
        const d=Math.hypot(bx,by)/r;
        let k=0;
        if (d<1) {
          // Magnification in the centre gives way to a tight bend at the rim.
          k=(.055*(1-d*d)-.063*Math.exp(-(((d-.865)/.105)**2))*Math.min(1,(1-d)*15))/unit;
        }
        path+=(path?'L':'M')+(p.x+bx*k).toFixed(2)+' '+(p.y+by*k).toFixed(2);
      }
      s.path.setAttribute('d',path);
    }
  };
}

// The sheet's grain stays stationary as the wet front advances across it.
const fibreNoise=(()=>{
  let seed=3817;
  const field=Float32Array.from({length:128*128},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2147483648-1;
  });
  const get=(i,j)=>field[(i&127)+((j&127)<<7)];
  return (x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    return (get(i,j)*(1-a)+get(i+1,j)*a)*(1-b)+(get(i,j+1)*(1-a)+get(i+1,j+1)*a)*b;
  };
})();

function wetPaper(canvas,spot) {
  // Use square samples even on a wide print, so the circular pen line stays
  // round while the damp front follows the two ends of the capsule.
  const n=144, cols=Math.round(n*spot.w/spot.h), count=cols*n;
  const halfAxis=(spot.w-spot.h)/spot.h;
  canvas.width=cols;
  canvas.height=n;
  const ctx=canvas.getContext('2d');
  const image=ctx.createImageData(cols,n), rgba=image.data;
  const dark=spot.button.classList.contains('dark-photo');
  const ink=spot.button.querySelector('.today-ring');
  const radius=n/2.8;
  let pigment;
  if (ink) {
    // Sample the actual dry pen strokes, not a perfect circular approximation.
    ctx.save();
    ctx.translate(cols/2,n/2);
    ctx.scale(radius*.0217,radius*.0217);
    ctx.translate(-50,-50);
    ctx.lineCap='round';
    ctx.lineWidth=6;
    ctx.filter='blur(4px)';
    for (const path of ink.querySelectorAll('path')) ctx.stroke(new Path2D(path.dataset.source));
    ctx.restore();
    pigment=ctx.getImageData(0,0,cols,n).data;
  }
  const dist=new Float32Array(count), absorption=new Float32Array(count), dryAt=new Float32Array(count);
  const pool=new Float32Array(count);
  let id=0;
  const ox=spot.x*.125,oy=spot.y*.125;
  for (let j=0;j<n;j++) for(let i=0;i<cols;i++,id++) {
    const x=(i-cols/2)/radius,y=(j-n/2)/radius;
    const wide=fibreNoise(ox+x*3.3,oy+y*3.3);
    const vein=fibreNoise(ox+x*11+y*3,oy+y*10);
    const pulp=fibreNoise(ox+x*13+y*5,oy+y*38-x*8);
    const grain=fibreNoise(ox+i,oy+j);
    const r=Math.hypot(Math.max(0,Math.abs(x)-halfAxis),y*1.015)-.073*wide-.037*vein-.025*pulp-.014*grain;
    const bleed=pigment?pigment[4*id+3]/255:0;
    dist[id]=r;
    absorption[id]=.108+.033*wide+.026*vein+.042*pulp+.034*grain;
    pool[id]=bleed*(.39+.13*vein+.18*pulp);
    dryAt[id]=.16+.39*r*r+.1*wide+.12*vein+.075*pulp+.055*grain+.11*bleed;
    rgba[4*id]=dark?155:38;
    rgba[4*id+1]=dark?211:65+bleed*47;
    rgba[4*id+2]=dark?239:76+bleed*115;
  }
  const smooth=t=>{const a=clamp(t,0,1); return a*a*(3-2*a)};
  let last=-1;
  return t=>{
    if (t-last<.014) return;
    last=t;
    const front=.84+.265*(1-(1-Math.min(t/.29,1))**3);
    for(let k=0;k<dist.length;k++) {
      const into=front-dist[k];
      if (into<=0) {rgba[4*k+3]=0;continue}
      const damp=1-smooth((t-dryAt[k])/.38);
      const rim=Math.max(0,1-Math.abs(into-.06)/.07);
      const amount=(absorption[k]+.11*rim+pool[k]*(.62+.38*smooth(t/.25)));
      rgba[4*k+3]=255*amount*damp*smooth(into/.074)*(1-smooth((t-.76)/.24));
    }
    ctx.putImageData(image,0,0);
  };
}
