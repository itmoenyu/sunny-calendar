const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const make=vm.runInNewContext(fs.readFileSync('water-physics.js','utf8')+'\ncreateWaterPhysics',{clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});
function launch(force,interval,side=-1){
  const splashes=[];
  const sim=make((x,y,m,t)=>splashes.push({x,y,m,t}));
  sim.resize(347,71,-21,368,83);
  sim.jet(side,force,0);
  let high=100,angle=0,wall=false,ground=false,stretch=0,tmp=0;
  for(let i=1;i<=Math.ceil(1050/interval);i++){
    sim.advance(interval*i);
    const p=sim.drops[0];
    if(p){if(p.vx*side<0)wall=true;high=Math.min(high,p.y)}
    for(const d of sim.drops){
      assert(d.x>=-21&&d.x<=368&&d.y<86);
      if(d.bounces)ground=true;
      stretch=Math.max(stretch,Math.abs(d.squash));
    }
  }
  assert.equal(sim.drops.length,0);assert(splashes.length>=3);
  return {high,wall,ground,stretch,splashes};
}
const gentle=launch(.65,5),hard=launch(1.08,5),left=launch(1,5),right=launch(1,5,1);
assert(hard.high<gentle.high-13);
assert(left.wall&&right.wall&&left.ground&&left.stretch>.1);
assert(Math.abs(left.high-right.high)<.001);
assert.deepEqual(launch(1,1000/30).splashes,launch(1,1000/144).splashes);
const sim=make(()=>{});sim.resize(347,71,-21,368,83);
sim.detach(170,-32,0,0);
const [a,b]=sim.drops;
for(const [index,p] of sim.drops.entries())Object.assign(p,{age:.1,x:170+index*2,y:-20,vx:index?-50:50,vy:0});
const mass=a.mass+b.mass;
const dt=1/180;
const mv=sim.drops.reduce((sum,p)=>sum+p.vx*p.mass/(1+dt*(.16+.0034*50/p.r)),0);
sim.advance(6);
assert.equal(sim.drops.length,1);
assert(Math.abs(a.r**3-mass)<1e-6);
assert(Math.abs(a.vx*a.mass-mv)<1e-6);
sim.advance(1200);assert.equal(sim.drops.length,0);
console.log('PASS speed, symmetric flight, wall and floor rebounds, drips, merge volume + momentum, 30/144Hz, idle cleanup. Peak heights:',Math.round(13.5-gentle.high),Math.round(13.5-hard.high));
