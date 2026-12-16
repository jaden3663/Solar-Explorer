const G = 6.674e-11, GM_SUN = 1.32712440018e20, AU = 1.495978707e11;
const EARTH_M = 5.972e24, EARTH_R = 6371000;

const planets = [
 {name:"수성", mass:3.3011e23, radius:2439.7e3, dist:0.387, periodDays:88.0, rot:1407.6, temp:167, L0:252.25},
 {name:"금성", mass:4.8675e24, radius:6051.8e3, dist:0.723, periodDays:224.7, rot:5832.5, temp:464, L0:181.98},
 {name:"지구", mass:5.972e24,  radius:6371e3,   dist:1.000, periodDays:365.25,rot:23.93, temp:15,  L0:100.47},
 {name:"화성", mass:6.4171e23, radius:3389.5e3, dist:1.524, periodDays:687.0, rot:24.62, temp:-65, L0:355.43},
 {name:"목성", mass:1.8982e27, radius:69911e3,  dist:5.203, periodDays:4331,  rot:9.93,  temp:-110,L0:34.35},
 {name:"토성", mass:5.6834e26, radius:58232e3,  dist:9.537, periodDays:10747, rot:10.7,  temp:-140,L0:50.08},
 {name:"천왕성",mass:8.6810e25, radius:25362e3,  dist:19.191,periodDays:30589, rot:17.24, temp:-195,L0:314.20},
 {name:"해왕성",mass:1.02413e26,radius:24622e3,  dist:30.07, periodDays:59800, rot:16.11, temp:-200,L0:304.22},
];
planets.forEach(p=>{
  p.g = G*p.mass/(p.radius*p.radius);
  p.ve = Math.sqrt(2*G*p.mass/p.radius);
});
let virtualPlanet = null; // 가상 행성 (시뮬레이터에서 생성)
function getBodies(){ return virtualPlanet ? planets.concat([virtualPlanet]) : planets; }
function daysSinceJ2000(){ return (Date.now() - Date.UTC(2000,0,1,12,0,0))/86400000; }

function fmt(n,d=2){return Number(n).toLocaleString('ko-KR',{maximumFractionDigits:d})}

// tabs
document.querySelectorAll('#tabs button').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll('#tabs button').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.t).classList.add('active');
    if(btn.dataset.t==='compare') drawCompare();
    if(btn.dataset.t==='kepler') drawKepler();
    if(btn.dataset.t==='explore' && window.Solar3D) Solar3D.start();
  };
});

// 1. 행성 탐색 — 3D 뷰(solar3d.js)가 담당. 여기서는 공유 데이터(색상·시간·배속·영역)만 관리
const colors = ['#b5b0a8','#e8c27e','#6ea8ff','#d97a5a','#e0b087','#f0d9a8','#9fd8e8','#6a8fe0','#c77dff'];
let speedDaysPerSec = 1;   // 배속: 1 = 하루/초
let simDays = 0;
const belts = [
  {key:'asteroid', name:'소행성대', icon:'🪨', innerAU:2.1, outerAU:3.3},
  {key:'kuiper',   name:'카이퍼 벨트', icon:'❄️', innerAU:30, outerAU:50},
  {key:'oort',     name:'오르트 구름', icon:'☁️', innerAU:2000, outerAU:100000},
];
const speedOptions = [{l:'⏸ 정지',v:0},{l:'1일/초',v:1},{l:'1주/초',v:7},{l:'1달/초',v:30},{l:'1년/초',v:365},{l:'10년/초',v:3650}];
let lastT=null;
function animate(ts){
  if(lastT==null) lastT=ts;
  const dt=(ts-lastT)/1000; lastT=ts;
  simDays += dt*speedDaysPerSec;
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

function planetInfoHTML(p){
  return `<div class="datagrid">
      <div><div class="label">질량</div><div class="value">${fmt(p.mass/1e24)} × 10²⁴ kg</div></div>
      <div><div class="label">반지름</div><div class="value">${fmt(p.radius/1000,0)} km</div></div>
      <div><div class="label">태양 평균거리</div><div class="value">${fmt(p.dist,3)} AU</div></div>
      <div><div class="label">공전주기</div><div class="value">${fmt(p.periodDays,1)} 일</div></div>
      <div><div class="label">자전주기</div><div class="value">${p.rot!=null?fmt(p.rot,1)+' 시간':'—'}</div></div>
      <div><div class="label">평균 표면온도</div><div class="value">${p.temp!=null?p.temp+' °C':'—'}</div></div>
      <div><div class="label">표면중력</div><div class="value">${fmt(p.g)} m/s²</div></div>
      <div><div class="label">탈출속도</div><div class="value">${fmt(p.ve/1000)} km/s</div></div>
      ${p.vOrbit!=null?`<div><div class="label">공전속도</div><div class="value">${fmt(p.vOrbit/1000)} km/s</div></div>`:''}
    </div>`;
}

// 2. compare
const varOptions = [
  {k:'mass',l:'질량 (kg)'},{k:'radius',l:'반지름 (m)'},{k:'dist',l:'태양거리 (AU)'},
  {k:'periodDays',l:'공전주기 (일)'},{k:'rot',l:'자전주기 (시간)'},{k:'temp',l:'표면온도 (°C)'},
  {k:'g',l:'표면중력 (m/s²)'},{k:'ve',l:'탈출속도 (m/s)'}
];
['xVar','yVar'].forEach((id,idx)=>{
  const sel=document.getElementById(id);
  varOptions.forEach(o=>{const op=document.createElement('option');op.value=o.k;op.textContent=o.l;sel.appendChild(op)});
  sel.value = idx===0?'dist':'periodDays';
  sel.onchange=drawCompare;
});
function drawCompare(){
  const xk=document.getElementById('xVar').value, yk=document.getElementById('yVar').value;
  Plotly.newPlot('compareChart',[{
    x:planets.map(p=>p[xk]), y:planets.map(p=>p[yk]), text:planets.map(p=>p.name),
    mode:'markers+text', textposition:'top center',
    marker:{size:12,color:'#6ea8ff'}, type:'scatter'
  }],{
    paper_bgcolor:'transparent', plot_bgcolor:'transparent', font:{color:'#e8ecff'},
    xaxis:{title:varOptions.find(o=>o.k===xk).l, gridcolor:'#2a3358'},
    yaxis:{title:varOptions.find(o=>o.k===yk).l, gridcolor:'#2a3358'},
    margin:{t:20}
  },{responsive:true,displayModeBar:false});
}

// 3. calc
const calcSel=document.getElementById('calcPlanet');
planets.forEach((p,i)=>{const op=document.createElement('option');op.value=i;op.textContent=p.name;calcSel.appendChild(op)});
calcSel.value=2; calcSel.onchange=drawCalc;
function drawCalc(){
  const p=planets[calcSel.value];
  document.getElementById('calcResult').innerHTML=`
    <div class="result-line"><span>입력값</span><span>M = ${p.mass.toExponential(3)} kg, R = ${p.radius.toExponential(3)} m</span></div>
    <div class="result-line"><span>표면중력 g</span><span>${fmt(p.g)} m/s²</span></div>
    <div class="result-line"><span>탈출속도 v_e</span><span>${fmt(p.ve/1000)} km/s</span></div>
    <p class="muted">G = 6.674×10⁻¹¹ N·m²/kg² 사용</p>`;
}
drawCalc();

// 4. kepler
function drawKepler(){
  const a3=planets.map(p=>Math.pow(p.dist,3));
  const t2=planets.map(p=>Math.pow(p.periodDays/365.25,2));
  Plotly.newPlot('keplerChart',[{
    x:a3, y:t2, text:planets.map(p=>p.name), mode:'markers+text', textposition:'top center',
    marker:{size:12,color:'#ffb86e'}, type:'scatter'
  },{x:[0,Math.max(...a3)],y:[0,Math.max(...a3)],mode:'lines',line:{dash:'dot',color:'#8b93b8'},name:'T²=a³'}],{
    paper_bgcolor:'transparent', plot_bgcolor:'transparent', font:{color:'#e8ecff'}, showlegend:false,
    xaxis:{title:'a³ (AU³)', gridcolor:'#2a3358'}, yaxis:{title:'T² (년²)', gridcolor:'#2a3358'}, margin:{t:20}
  },{responsive:true,displayModeBar:false});
  let rows='<tr><th>행성</th><th>a (AU)</th><th>T (년)</th><th>T²/a³</th></tr>';
  planets.forEach(p=>{
    const T=p.periodDays/365.25;
    rows+=`<tr><td>${p.name}</td><td>${fmt(p.dist,3)}</td><td>${fmt(T,3)}</td><td>${fmt(T*T/Math.pow(p.dist,3),4)}</td></tr>`;
  });
  document.getElementById('keplerTable').innerHTML=rows;
}

// 5. simulator
function runSim(fromUser){
  const mE=parseFloat(document.getElementById('simMass').value)||0;
  const rE=parseFloat(document.getElementById('simRadius').value)||0;
  const aAU=parseFloat(document.getElementById('simDist').value)||0;
  const M=mE*EARTH_M, R=rE*EARTH_R, a=aAU*AU;
  const g=G*M/(R*R), ve=Math.sqrt(2*G*M/R);
  const Tyears=Math.sqrt(Math.pow(aAU,3));
  const vOrbit=Math.sqrt(GM_SUN/a);
  document.getElementById('simResult').innerHTML=`
    <div class="result-line"><span>표면중력</span><span>${fmt(g)} m/s² (지구의 ${fmt(g/9.81)}배)</span></div>
    <div class="result-line"><span>탈출속도</span><span>${fmt(ve/1000)} km/s</span></div>
    <div class="result-line"><span>공전주기</span><span>${fmt(Tyears,2)} 년 (T²=a³ 적용)</span></div>
    <div class="result-line"><span>공전속도</span><span>${fmt(vOrbit/1000)} km/s</span></div>
    <p class="muted">태양 질량 기준 GM☉=1.327×10²⁰ m³/s² 로 계산${fromUser?" · '행성 탐색' 탭 태양계 모형에 반영됨":''}</p>`;

  if(fromUser){
    virtualPlanet = {
      name:'가상행성', isVirtual:true, mass:M, radius:R, dist:aAU,
      periodDays:Tyears*365.25, L0:0, g:g, ve:ve, vOrbit:vOrbit, rot:null, temp:null
    };
  }
}
runSim(false);
