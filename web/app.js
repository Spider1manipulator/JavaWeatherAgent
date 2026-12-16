const pad=n=>String(n).padStart(2,'0');
const weekday=d=>'周'+'日一二三四五六'[new Date(d+'T12:00:00+08:00').getUTCDay()];
const dateLabel=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日';
const clockLabel=ts=>new Date(ts).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const modeName={ONLINE:'网课', ROOM:'教室', UNKNOWN:'待确认'};
const modeIcon={ONLINE:'video', ROOM:'room', UNKNOWN:'clock'};
const modeLong={ONLINE:'线上授课', ROOM:'教室上课', UNKNOWN:'待确认'};
const modeText=m=>`<span class="badge ${m}">${icon(modeIcon[m])}${modeLong[m]}</span>`;
let week,selected,theme='auto',pending=false,timer,toastTimer,stopped=false;
function toast(message){
  clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2700);
}
function weatherType(s){
  const c=s.code;
  if(c>=95)return 'storm';
  if((c>=71&&c<=77)||c===85||c===86)return 'snow';
  if(s.mm>0||c>=51)return 'rain';
  if(c===null||s.mm===null)return 'unknown';
  return c===0?'sun':c<=2?'part':'cloud';
}
function summary(day){
  const slots=day.slots;
  const types=slots.map(weatherType);
  const type=['storm','snow','rain','unknown','cloud','part','sun'].find(x=>types.includes(x));
  const label={storm:'雷雨',snow:'降雪',rain:'有雨',cloud:slots.some(s=>s.code===45||s.code===48)?'有雾':'阴天',sun:'晴天',part:'多云',unknown:'数据不全'}[type];
  const temp=slots.every(s=>s.temp!==null)?Math.round(slots.reduce((n,s)=>n+s.temp,0)/slots.length)+'°':'—';
  const wet=slots.find(s=>['storm','snow','rain'].includes(weatherType(s)));
  const reason=day.mode==='UNKNOWN'?'预报尚不完整，暂不确定授课方式。':wet?
    `${pad(wet.hour)}:00 时段预计有降水，上午 3 节课均转为网课。`:'三个上课时段均无降水，上午 3 节课安排在教室。';
  return {type,label,temp,reason};
}
function current(){return week?.days.find(d=>d.date===selected)}
function scene(play=false){
  const name=theme==='auto'?(current()?.mode==='ONLINE'?'rain':'sun'):theme;
  const changed=document.body.dataset.scene!==name;
  document.body.dataset.scene=name;
  const visual=theme==='auto'&&current()?summary(current()).type:name;
  if($('ornament').dataset.type!==visual){
    $('ornament').innerHTML=weatherIcon(visual);$('ornament').dataset.type=visual;
  }
  document.querySelector('.brand img').src=name==='sun'?'sun-logo.svg':'logo.svg';
  $('preview').hidden=theme==='auto';
  document.querySelectorAll('[data-theme]').forEach((b,i)=>{
    b.setAttribute('aria-pressed',theme===b.dataset.theme);
    if(theme===b.dataset.theme)$('scene').style.setProperty('--tab',i);
  });
  if(changed&&moving()){
    $('ornament').animate([{opacity:0,transform:'translate(10px,-18px) scale(.64)'},{opacity:1,transform:'none'}],{duration:620,easing:'cubic-bezier(.2,.9,.22,1.18)'});
    document.querySelector('.hero').animate([{filter:'brightness(1.22)'},{filter:'brightness(1)'}],{duration:700});
  }
  if(play)tone(changed);
}
function renderDays(){
  $('days').innerHTML=week.days.map((d,i)=>{
    const {temp,type,label}=summary(d);
    return `<button class="day" data-date="${d.date}" aria-pressed="${selected===d.date}" aria-label="${dateLabel(d.date)} ${weekday(d.date)} ${label} ${temp} ${modeName[d.mode]}">
      <span class="dayTop"><span>${i===0?'今天':weekday(d.date)}</span><b>${+d.date.slice(8)}</b></span>
      <span class="forecast">${weatherIcon(type)}<span><b>${temp}</b><small>${modeName[d.mode]}</small></span></span>
    </button>`;
  }).join('');
}
function renderSelected(play){
  const day=current(); if(!day)return;
  scene(play);
  const {reason}=summary(day);
  for(const b of $('days').children)b.setAttribute('aria-pressed',b.dataset.date===selected);
  const agenda=lessons[day.unit];
  $('schedule').innerHTML=`<div class="panel-head"><h2>上午课程</h2><span class="date">${dateLabel(selected)} ${weekday(selected)}</span>${modeText(day.mode)}</div>
    <div class="rows">${day.slots.map((s,i)=>`<button class="row" data-index="${i}">
      <span class="time"><b>${pad(s.hour)}:00</b><small>${pad(s.hour)}:45</small></span>
      <span class="tile">${icon(['laptop','code','box'][i])}</span>
      <span class="lesson"><b>${agenda[i][0]}</b><small>第 ${i+1} 节<span>·</span>45 分钟</small></span>
      ${icon('arrow')}</button>`).join('')}</div>`;
  $('weather').innerHTML=`<div class="panel-head"><h2>上午天气</h2><span class="date">${icon('pin')}杭州</span><button id="more" title="逐时预报详情" aria-label="逐时预报详情">${icon('info')}</button></div>
    <div class="hourly">${day.slots.map(s=>`<div><span>${pad(s.hour)}:00</span>${weatherIcon(weatherType(s))}<b>${s.temp===null?'—':Math.round(s.temp)+'°'}</b><small title="一小时降水量">${icon('drop')}${s.mm===null?'—':s.mm+' mm'}</small></div>`).join('')}</div>
    <div class="reason"><b>${icon('spark')}排课判断</b><p>${reason}</p></div>`;
  $('more').onclick=showWeather;
  if(play&&moving()){
    for(const el of document.querySelectorAll('.row,.hourly,.reason')) el.animate([{opacity:.25,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'ease-out'});
  }
}
function render(data){
  const prev=week;
  week=data;
  if(!current()||selected===prev?.days[0].date) selected=data.days[0].date;
  const last=data.days.at(-1).date;
  $('range').textContent=dateLabel(data.days[0].date)+' – '+dateLabel(last);
  const messages={cache:'天气服务暂时不可用，正使用两小时内的缓存。3 分钟后自动重试。',offline:'暂时无法获取有效天气，授课方式待确认。3 分钟后自动重试。',loading:'正在获取杭州逐小时预报…'};
  if(data.status==='live'&&data.days.some(d=>d.mode==='UNKNOWN'))messages.live='部分日期的预报不完整，相应课程暂时待确认。';
  $('notice').hidden=!messages[data.status];$('notice').textContent=messages[data.status]||'';
  $('agent').textContent=({live:'智能排课中',cache:'缓存预报',offline:'等待预报',loading:'同步天气中'})[data.status];
  $('agent').parentElement.classList.toggle('warning',data.status!=='live');
  $('time').textContent=data.updated?clockLabel(data.updated)+' 更新':'尚未更新';
  $('export').disabled=false;
  if(JSON.stringify(prev?.days)!==JSON.stringify(data.days)){
    renderDays();renderSelected(Boolean(prev));
  }
}
async function post(path){return fetch('/api/'+path,{method:'POST',headers:{'X-Morning':'1'}})}
async function sync(manual=false){
  if(pending||stopped)return;
  pending=true;$('refresh').disabled=true;clearTimeout(timer);
  let next=15000;
  try{
    const r=await (manual?post('refresh'):fetch('/api/week'));
    if(!r.ok)throw Error();
    const data=await r.json();
    render(data);
    if(data.busy||data.status==='loading')next=1400;
    if(manual)toast(data.status==='live'?'已同步杭州天气':'暂未获取新预报');
  }catch{
    $('agent').textContent='后台未连接';$('agent').parentElement.classList.add('warning');
    $('notice').hidden=false;$('notice').textContent='无法连接后台，页面中的数据暂未更新。请重新运行「启动晨课」。';
    $('export').disabled=true;next=5000;
  }finally{
    pending=false;$('refresh').disabled=false;if(!stopped)timer=setTimeout(sync,next);
  }
}

function modal(title,body){
  $('modal-title').textContent=title;$('details').innerHTML=body;
  if(!$('modal').open)$('modal').showModal();
}
function showWeather(){
  const day=current(),s=summary(day);
  modal(dateLabel(selected)+' · 杭州',`<p>上午${s.label}，三节课的平均气温为 ${s.temp}。下表为北京时间预报。</p>
    <table><thead><tr><th>时段</th><th>天气</th><th>预计降水</th><th>降水概率</th></tr></thead><tbody>
    ${day.slots.map(t=>`<tr><td>${pad(t.hour)}:00</td><td>${weatherIcon(weatherType(t))}</td><td>${t.mm===null?'—':t.mm+' mm'}</td><td>${t.prob===null?'—':t.prob+'%'}</td></tr>`).join('')}</tbody></table>
    <p>${s.reason}</p><small>降水量为该整点起一小时的总量。天气代码取整点预报，降水概率仅供参考。</small>`);
}
function showCourse(i){
  const d=current(),h=pad(d.slots[i].hour),[name,aim,exercise]=lessons[d.unit][i];
  modal(name,`<div class="courseMeta">${modeText(d.mode)} ${dateLabel(selected)} · ${h}:00 – ${h}:45</div><h3>学习目标</h3><p>${aim}</p><h3>动手练习</h3><p>${exercise}</p><div class="lessonNav"><button id="back" ${i===0?'disabled':''}>上一节</button><span>${i+1} / 3</span><button id="next" ${i===2?'disabled':''}>下一节</button></div>`);
  $('back').onclick=()=>showCourse(i-1);$('next').onclick=()=>showCourse(i+1);
}
function soundButton(){
  $('sound').innerHTML=icon(prefs.sound?'volume':'mute');
  $('sound').title=prefs.sound?'关闭音效':'开启音效';$('sound').setAttribute('aria-label',$('sound').title);
}
function toggle(key,value){
  prefs[key]=value;localStorage.setItem(key,value?'on':'off');
  if(key==='motion')motion();
  else{soundButton();enableAudio();tone(true)}
}
function settings(){
  modal('设置',`<div class="switches">${[['motion','场景动效与指针拖尾'],['sound','切换音效']].map(([k,label])=>`<label>${label}<input type="checkbox" role="switch" data-pref="${k}" ${prefs[k]?'checked':''}></label>`).join('')}</div>
    <p>${motionQuery.matches?'系统已启用减少动态效果。':''}顶部晴雨按钮仅预览主题。选择「自动」时，界面跟随所选日期的预报。</p><h3>本机后台</h3><p>关闭网页后，晨课仍会每 15 分钟查询杭州预报。重启电脑后，请双击「启动晨课」。</p><button id="stop">停止后台服务</button>`);
  $('details').querySelectorAll('input').forEach(el=>el.onchange=()=>toggle(el.dataset.pref,el.checked));
  $('stop').onclick=()=>{
    modal('停止后台服务？','<p>停止后不再自动检查天气。下次双击「启动晨课」即可恢复。</p><button id="confirm">确认停止</button>');
    $('confirm').onclick=async()=>{
      try{
        if(!(await post('stop')).ok)throw Error();
        stopped=true;clearTimeout(timer);$('modal').close();$('agent').textContent='后台已停止';
        $('agent').parentElement.classList.add('warning');$('export').disabled=$('refresh').disabled=true;
        $('notice').hidden=false;$('notice').textContent='后台已停止，当前课表不再更新。请双击「启动晨课」恢复。';
      }catch{$('confirm').textContent='未连接，重试'}
    };
  };
}
function exportCalendar(){
  if(!week)return;
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Morning//Java Week//ZH','CALSCALE:GREGORIAN','X-WR-CALNAME:晨课 · Java 一周课表'];
  const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  for(const d of week.days)d.slots.forEach((slot,i)=>{
    const [title,goal]=lessons[d.unit][i];
    const start=d.date.replaceAll('-','')+'T'+pad(slot.hour-8);
    lines.push('BEGIN:VEVENT','UID:'+start+'-java@morning.local','DTSTAMP:'+stamp,
      'DTSTART:'+start+'0000Z','DTEND:'+start+'4500Z','SUMMARY:Java · '+title,
      'LOCATION:'+modeLong[d.mode],'DESCRIPTION:'+goal,'STATUS:'+(d.mode==='UNKNOWN'?'TENTATIVE':'CONFIRMED'),'END:VEVENT');
  });
  lines.push('END:VCALENDAR','');
  const encoder=new TextEncoder();
  const content=lines.map(line=>{
    let n=0,out='';
    for(const c of line){const size=encoder.encode(c).length;if(n+size>75){out+='\r\n ';n=1}out+=c;n+=size}
    return out;
  }).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=UTF-8'}));
  a.download='晨课-Java-'+week.days[0].date+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  toast('已导出 21 节课，天气变化后需重新导出');
}
$('close').onclick=()=>$('modal').close();
$('modal').onclick=e=>{
  const r=$('modal').getBoundingClientRect();
  if(e.target===$('modal')&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))$('modal').close();
};
$('options').onclick=settings;
$('sound').onclick=()=>{toggle('sound',!prefs.sound);toast(prefs.sound?'切换音效已开启':'已静音')};
$('refresh').onclick=()=>sync(true);
$('export').onclick=exportCalendar;
$('export').disabled=true;
$('rules').onclick=()=>modal('排课规则',`<h3>每天上午 3 节课</h3><p>从 2026 年 12 月 16 日起，按北京时间每天 08:00、09:00 和 10:00 开课，每节 45 分钟。每天零点滚动显示未来 7 天，课程内容每 7 天循环一次。</p>
  <h3>根据杭州天气自动选择</h3><p>任一上课时段有预计降水，或整点预报为雨、雪、雷暴，上午统一上网课。三个时段均无降水则去教室。降水概率不单独触发切换。</p>
  <h3>定期复查</h3><p>后台每 15 分钟刷新一次。更新失败后每 3 分钟重试，缓存满 2 小时或信息不足时显示待确认。已导出的日历是导出时的课表副本。</p>`);
$('days').onclick=e=>{const el=e.target.closest('button');if(el&&el.dataset.date!==selected){selected=el.dataset.date;renderSelected(true)}};
$('schedule').onclick=e=>{const el=e.target.closest('[data-index]');if(el)showCourse(+el.dataset.index)};
$('scene').onclick=e=>{const el=e.target.closest('[data-theme]');if(el){theme=el.dataset.theme;scene(true)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
soundButton();sync();
