const paths = {
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1114 0 M14.4 10a2.4 2.4 0 11-4.8 0 2.4 2.4 0 014.8 0',
  spark:'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9Z M19 2v6m-3-3h6M19 17v4m-2-2h4',
  wand:'M16 4a9 9 0 00-13 9M3 8v5h5M8 20a9 9 0 0013-9m0 5v-5h-5',
  sun:'M17 12a5 5 0 11-10 0 5 5 0 0110 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  rain:'M6 15a4 4 0 01-.2-8 6.3 6.3 0 0112.1 1.5A3.4 3.4 0 0118 15H6ZM8 18l-1 2m6-2-1 3m6-3-1 2',
  mute:'M11 4 5.8 9H2v6h3.8l5.2 5ZM16 10l5 5m0-5-5 5',
  volume:'M11 4 5.8 9H2v6h3.8l5.2 5ZM15 9q3 3 0 6m3-9q6 6 0 12',
  settings:'M10 3l.3-1h3.4l.6 2.3 2.6 1.5 2.3-.6 1.8 3-1.7 1.8v3.8l1.7 1.9-1.8 3-2.4-.6-2.5 1.5-.6 2.4h-3.4l-.6-2.4-2.5-1.5-2.4.6-1.8-3 1.7-1.9V10L3 8.2l1.8-3 2.3.6 2.6-1.5L10 3ZM15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0',
  refresh:'M20 10a8 8 0 10-1.2 6M20 4v6h-6',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18',
  download:'M12 2v13m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  close:'M6 6l12 12M6 18 18 6', arrow:'M9 5l7 7-7 7',
  code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  laptop:'M4 17V5q0-1 1-1h14q1 0 1 1v12M2 17h20l-1 3H3Z',
  video:'M3 6h12v12H3q-1 0-1-1V7q0-1 1-1ZM15 10l6-3v10l-6-3',
  room:'M3 9l9-6 9 6H3Zm2 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 1v13',
  box:'M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9.2 5',
  clock:'M21 12a9 9 0 11-18 0 9 9 0 0118 0M12 7v5l3 2',
  drop:'M12 2c-3 5-7 9-7 13a7 7 0 0014 0c0-4-4-8-7-13Z',
  info:'M21 12a9 9 0 11-18 0 9 9 0 0118 0M12 11v5m0-9v.25',
  check:'M4 12l5 5L20 6'
};
function icon(key){return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));

// 同一套光源和渐变用于预报图标及场景中的大图标。
let serial=0;
function weatherIcon(type){
  if(type==='unknown') return icon('clock');
  const id='wx'+(++serial);
  const sun=type==='sun'||type==='part';
  const rain=type==='rain'||type==='storm';
  const drops=[26,47,68].map((x,i)=>'<path transform="translate('+x+' '+(i===1?75:69)+') rotate(25)" d="M0 0C-1 4-6 10-5 14A5 5 0 005 14C6 10 1 4 0 0Z" fill="url(#'+id+'d)"/>').join('');
  return `<svg class="wx" viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <radialGradient id="${id}s" cx="36%" cy="25%" r="75%"><stop stop-color="#fff9a5"/><stop offset=".53" stop-color="#ffcf37"/><stop offset=".9" stop-color="#ff9320"/><stop offset="1" stop-color="#ffbc4b"/></radialGradient>
    <radialGradient id="${id}c" cx="40%" cy="12%" r="92%"><stop stop-color="#fff"/><stop offset=".49" stop-color="#f0f7ff"/><stop offset=".9" stop-color="${rain?'#9bb8ef':'#bacff1'}"/><stop offset="1" stop-color="#d5e9ff"/></radialGradient>
    <linearGradient id="${id}d" x2="1" y2=".3"><stop stop-color="#3271fa"/><stop offset=".5" stop-color="#51cdff"/><stop offset="1" stop-color="#447bff"/></linearGradient>
  </defs>
  ${sun?'<g class="sunray" transform="'+(type==='sun'?'translate(50 50)':'translate(33 37) scale(.74)')+'"><circle r="29" fill="url(#'+id+'s)"/>'+Array.from({length:10},(_,i)=>'<rect x="-3.7" y="-46" rx="3.7" width="7.4" height="11" transform="rotate('+i*36+')" fill="#ffb526"/>').join('')+'</g>':''}
  ${type==='sun'?'':'<path transform="translate(0 '+(rain||type==='snow'?'-2':type==='part'?'18':'9')+')" d="M25 66C2 66 1 34 21 31C25 12 49 5 63 21C78 17 87 29 85 39C102 47 94 66 79 66Z" fill="url(#'+id+'c)" stroke="#fff" stroke-opacity=".44"/>'}
  ${rain?'<g class="drops">'+drops+'</g>':''}
  ${type==='snow'?'<text x="20" y="87" fill="#8adfff" font-size="26">✳ ✳</text>':''}
  ${type==='storm'?'<path d="M50 45L35 68H47L42 88 65 59H53L60 45Z" fill="#ffbd35"/>':''}
  </svg>`;
}
