const $=id=>document.getElementById(id);
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
const prefs={motion:localStorage.getItem('motion')!=='off',sound:localStorage.getItem('sound')==='on'};
function moving(){return prefs.motion && !motionQuery.matches}
let audio;
function enableAudio(){
  if(!prefs.sound || !window.AudioContext) return;
  audio??=new AudioContext();
  if(audio.state==='suspended') audio.resume().catch(()=>{});
}
function tone(change=false){
  if(!prefs.sound||!audio||audio.state!=='running') return;
  const notes=change?(document.body.dataset.scene==='sun'?[523,659,784]:[880,659,494]):[740];
  notes.forEach((hz,i)=>{
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.07;
    osc.frequency.value=hz;
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.045,t+.015);
    gain.gain.exponentialRampToValueAtTime(.0001,t+(change?.65:.2));
    osc.connect(gain).connect(audio.destination);
    osc.start(t);osc.stop(t+.8);
  });
}
document.addEventListener('pointerdown',enableAudio,{passive:true});
const sky=$('atmosphere'),trail=$('trail');
const ctx=sky.getContext('2d'),pen=trail.getContext('2d');
let w,h,motes=[],points=[],last=0,frame,visible=true;
function fitCanvas(el,c){
  const scale=Math.min(devicePixelRatio,1.6);
  el.width=el.clientWidth*scale;el.height=el.clientHeight*scale;
  c.setTransform(scale,0,0,scale,0,0);
}
function resize(){
  fitCanvas(sky,ctx);fitCanvas(trail,pen);
  w=sky.clientWidth;h=sky.clientHeight;
  motes=Array.from({length:Math.floor(w*.105)},()=>({x:Math.random()*w,y:Math.random()*h,k:Math.random(),phase:Math.random()*6.28}));
}
const orbit=$('filaments');
orbit.innerHTML=Array.from({length:25},(_,i)=>`<path opacity="${.54-i*.017}" d="M160 ${265+i*3} C560 ${444-i*4} 570 ${67+i*6} 900 ${212+i*3} Q1040 ${272+i} 1210 ${130+i*6}"/>`).join('');
function draw(t){
  frame=requestAnimationFrame(draw);
  if(t-last<(points.length?12:30)) return;
  const dt=Math.min(55,t-last);last=t;
  const rain=document.body.dataset.scene==='rain';
  if(visible){
    ctx.clearRect(0,0,w,h);
    ctx.lineWidth=1.1;
    for(const p of motes){
      p.y+=dt*(rain?.09+p.k*.26:-.008-p.k*.017);
      p.x+=dt*(rain?-.025-p.k*.072:.009*Math.cos(t/1300+p.phase));
      if(p.y>h+22||p.y< -22||p.x<0){p.y=rain?-19:h+18;p.x=Math.random()*w;}
      ctx.globalAlpha=(p.x<w*.4?.12:1)*(.17+p.k*.45)*(.8+.2*Math.sin(t/500+p.phase));
      ctx.beginPath();
      if(rain){
        ctx.strokeStyle='#c8eaff';ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+1+p.k*4,p.y-4-p.k*14);ctx.stroke();
      }else{
        ctx.fillStyle='#fff';ctx.arc(p.x,p.y,1+2.2*p.k,0,Math.PI*2);ctx.fill();
      }
    }
  }
  if(!points.length)return;
  pen.clearRect(0,0,innerWidth,innerHeight);
  points=points.filter(p=>t-p.at<285);
  const colors=rain?['#45efdd','#68adff','#ad97ff']:['#ff7445','#ffab28','#ff6666'];
  pen.lineCap='round';
  for(let i=1;i<points.length;i++){
    const p=points[i],q=points[i-1],k=Math.min(1,1-(t-p.at)/285);
    if(p.at-q.at>80||Math.hypot(p.x-q.x,p.y-q.y)>120)continue;
    pen.strokeStyle=colors[Math.min(2,Math.floor(k*3))];pen.globalAlpha=k*.48;pen.lineWidth=k*3;
    pen.beginPath();pen.moveTo(q.x,q.y);pen.lineTo(p.x,p.y);pen.stroke();
  }
}
function motion(){
  cancelAnimationFrame(frame);points=[];resize();
  document.body.classList.toggle('still',!moving());
  if(moving()&&!document.hidden) frame=requestAnimationFrame(draw);
}
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting}).observe(sky);
window.addEventListener('pointermove',e=>{
  if(!moving()||e.pointerType!=='mouse')return;
  points.push({x:e.clientX,y:e.clientY,at:performance.now()});
  if(points.length>36)points.shift();
},{passive:true});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',motion);
motionQuery.addEventListener('change',motion);
motion();
