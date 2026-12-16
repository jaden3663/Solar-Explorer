// 3D 태양계 뷰 (Three.js r128 + OrbitControls). script.js의 행성 데이터·시간·배속을 공유한다.
window.Solar3D = (function(){
  let inited=false, renderer, scene, camera, controls, wrap, labelsBox, group, sunMesh;
  let stars, modeBtn, objs=[], mode='compressed', showOrbits=true, showLabels=true;
  let focusIdx=null, focusFrames=0, desiredDist=100, resetPos=null, lastVirt=null, down=null;
  const ORIGIN = ()=> new THREE.Vector3(0,0,0);
  const U = d => mode==='real' ? d*8 : 8*Math.sqrt(d);          // AU → 화면 단위
  const PR = r => (mode==='real'?0.5:0.7)*Math.pow(r/6371e3,0.45); // 행성 반지름(보기 좋게 과장)
  const SUN_R = () => mode==='real' ? 1.2 : 3;
  const $ = id => document.getElementById(id);

  // ---- 행성 표면 질감 ----
  // 1) textures/<이름>.jpg 파일이 있으면 그 이미지를 사용 (예: textures/earth.jpg)
  // 2) 없으면 코드로 생성한 절차적 질감(노이즈 기반)을 사용
  const KEY={수성:'mercury',금성:'venus',지구:'earth',화성:'mars',목성:'jupiter',토성:'saturn',천왕성:'uranus',해왕성:'neptune'};
  const procCache={}, real={};
  const Hh=(x,y,s)=>{const n=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return n-Math.floor(n);};
  function vn(x,y,per,s){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const w=i=>((i%per)+per)%per,a=Hh(w(ix),iy,s),b=Hh(w(ix+1),iy,s),c=Hh(w(ix),iy+1,s),d=Hh(w(ix+1),iy+1,s);
    return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy;}
  function fbm(u,v,s,oct,base){let t=0,a=0.5,f=base,n=0;for(let o=0;o<oct;o++){t+=a*vn(u*f,v*f*0.5,f,s+o);n+=a;a*=0.5;f*=2;}return t/n;}
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*Math.max(0,Math.min(1,t)));
  const band=(v,k,u,s,w)=>Math.sin(v*k+fbm(u,v*3,s,4,2)*w)*0.5+0.5;
  const spot=(u,v,cu,cv,ru,rv)=>Math.pow((u-cu)/ru,2)+Math.pow((v-cv)/rv,2);
  const F={
    mercury:(u,v)=>{const c=80+fbm(u,v,1,5,6)*120,k=fbm(u,v,2,3,18)>0.62?0.72:1;return [c*k,c*k*0.97,c*k*0.93];},
    venus:(u,v)=>mix([196,160,100],[240,214,150],fbm(u+fbm(u,v,3,3,3)*0.3,v*0.7,4,5,3)),
    earth:(u,v)=>{const h=fbm(u,v,5,6,3);let c=h<0.54?mix([8,40,110],[30,90,170],h/0.54):mix([50,125,55],[145,118,75],(h-0.54)/0.25);
      if(Math.abs(v-0.5)>0.43)c=[236,241,246];const cl=fbm(u,v,9,5,4);if(cl>0.56)c=mix(c,[255,255,255],(cl-0.56)*3.5);return c;},
    mars:(u,v)=>{let c=mix([175,85,48],[120,55,35],fbm(u,v,7,6,4));if(fbm(u,v,8,4,3)>0.58)c=mix(c,[70,42,34],0.6);
      if(v<0.06||v>0.94)c=[238,232,228];return c;},
    jupiter:(u,v)=>{let c=mix([208,172,130],[150,100,65],band(v,40,u,11,5));if(fbm(u,v,12,3,2)>0.6)c=mix(c,[236,226,206],0.4);
      const d=spot(u,v,0.65,0.62,0.07,0.045);if(d<1)c=mix(c,[185,75,45],1-d);return c;},
    saturn:(u,v)=>mix([226,201,151],[190,165,115],band(v,30,u,13,3)*0.8),
    uranus:(u,v)=>mix([130,205,215],[165,228,232],fbm(u,v*2,14,3,2)),
    neptune:(u,v)=>{let c=mix([30,70,190],[75,125,228],band(v,24,u,15,4));const d=spot(u,v,0.3,0.4,0.06,0.04);
      if(d<1)c=mix(c,[18,32,105],1-d);if(fbm(u,v,16,4,5)>0.68)c=mix(c,[235,240,255],0.5);return c;},
    sun:(u,v)=>mix([255,150,40],[255,238,150],fbm(u,v,18,6,8)),
    virtual:(u,v)=>mix([90,50,140],[195,145,215],fbm(u,v,17,6,4))
  };
  function procTex(key){
    if(procCache[key]) return procCache[key];
    const W=384,H=192,cv=document.createElement('canvas');cv.width=W;cv.height=H;
    const ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),f=F[key]||F.virtual;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=f(x/W,y/H),i=(y*W+x)*4;img.data[i]=c[0];img.data[i+1]=c[1];img.data[i+2]=c[2];img.data[i+3]=255;}
    ctx.putImageData(img,0,0);
    return procCache[key]=new THREE.CanvasTexture(cv);
  }
  function applyTex(mat,key){
    mat.map=real[key]||procTex(key); mat.needsUpdate=true;
    if(real[key]===undefined){ real[key]=false;
      new THREE.TextureLoader().load('textures/'+key+'.jpg',t=>{real[key]=t;if(inited)build();},undefined,()=>{}); }
  }

  function init(){
    if(typeof THREE==='undefined' || !THREE.OrbitControls){
      $('view3dWrap').innerHTML='<p class="muted" style="padding:20px">3D 라이브러리를 불러오지 못했어요. 인터넷 연결을 확인해주세요.</p>';
      return false;
    }
    wrap=$('view3dWrap'); labelsBox=$('labels3d');
    renderer=new THREE.WebGLRenderer({antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    wrap.insertBefore(renderer.domElement, labelsBox);
    scene=new THREE.Scene(); scene.background=new THREE.Color(0x05070f);
    camera=new THREE.PerspectiveCamera(50,1,0.1,1e7);
    controls=new THREE.OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true; controls.dampingFactor=0.08; controls.minDistance=1; controls.maxDistance=3000;
    scene.add(new THREE.AmbientLight(0x404868,0.9));
    scene.add(new THREE.PointLight(0xfff2d6,1.6,0));
    // 별
    const sp=[]; for(let i=0;i<1800;i++){const a=Math.random()*6.283,b=Math.acos(2*Math.random()-1),r=3000;
      sp.push(r*Math.sin(b)*Math.cos(a),r*Math.cos(b),r*Math.sin(b)*Math.sin(a));}
    const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
    stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:1.3,sizeAttenuation:false})); scene.add(stars);
    new ResizeObserver(resize).observe(wrap);
    // 클릭(드래그와 구분)
    const el=renderer.domElement;
    el.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
    el.addEventListener('pointerup',e=>{ if(down && Math.hypot(e.clientX-down[0],e.clientY-down[1])<5) pick(e); down=null; });
    buildUI(); build(); resetView(true); tick();
    return true;
  }

  function resize(){
    const w=wrap.clientWidth,h=wrap.clientHeight; if(!w||!h) return;
    renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix();
  }

  function build(){
    if(group){ scene.remove(group); }
    group=new THREE.Group(); scene.add(group); objs=[]; labelsBox.innerHTML='';
    lastVirt=virtualPlanet;
    const sunMat=new THREE.MeshBasicMaterial({color:0xffffff});applyTex(sunMat,'sun');
    sunMesh=new THREE.Mesh(new THREE.SphereGeometry(SUN_R(),48,32),sunMat);
    sunMesh.userData.idx=-1; group.add(sunMesh);
    getBodies().forEach((p,i)=>{
      const r=PR(p.radius);
      const mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.9});applyTex(mat,KEY[p.name]||'virtual');
      const mesh=new THREE.Mesh(new THREE.SphereGeometry(r,48,32),mat);
      mesh.userData.idx=i; group.add(mesh);
      if(p.name==='토성'){
        const ring=new THREE.Mesh(new THREE.RingGeometry(r*1.3,r*2.3,64),
          new THREE.MeshBasicMaterial({color:0xd9c58f,side:THREE.DoubleSide,transparent:true,opacity:0.7}));
        ring.rotation.x=Math.PI/2-0.45; mesh.add(ring);
      }
      const pts=[]; for(let k=0;k<=128;k++){const a=k/128*6.283; pts.push(new THREE.Vector3(U(p.dist)*Math.cos(a),0,U(p.dist)*Math.sin(a)));}
      const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x3a4570}));
      line.visible=showOrbits; group.add(line);
      const lb=document.createElement('div'); lb.className='label3d'; lb.textContent=(p.isVirtual?'🧪 ':'')+p.name;
      lb.style.display=showLabels?'':'none'; labelsBox.appendChild(lb);
      objs.push({p,mesh,line,lb});
    });
    belt(2.1,3.3,1800,0x8b93b8); belt(30,50,2500,0x9fd8e8); // 소행성대, 카이퍼 벨트
    if(mode==='real'){ // 오르트 구름: 실제 거리 비율일 때만 (2,000~100,000 AU 구면 껍질)
      const ob=belts[2];
      group.add(new THREE.Mesh(new THREE.SphereGeometry(U(ob.outerAU),48,24),new THREE.MeshBasicMaterial({color:0xb49cff,transparent:true,opacity:0.06,side:THREE.BackSide,depthWrite:false})));
      group.add(new THREE.Mesh(new THREE.SphereGeometry(U(ob.innerAU),32,16),new THREE.MeshBasicMaterial({color:0xb49cff,wireframe:true,transparent:true,opacity:0.12})));
    }
    buildButtons();
  }

  function belt(a,b,n,color){
    const v=[]; for(let i=0;i<n;i++){const d=a+(b-a)*Math.random(),t=Math.random()*6.283,r=U(d);
      v.push(r*Math.cos(t),(Math.random()-0.5)*r*0.04,r*Math.sin(t));}
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    group.add(new THREE.Points(g,new THREE.PointsMaterial({color,size:1.4,sizeAttenuation:false,opacity:0.8,transparent:true})));
  }

  function buildUI(){
    const sb=$('speedBar3d');
    speedOptions.forEach((o,i)=>{
      const b=document.createElement('button'); b.textContent=o.l; b.className=o.v===speedDaysPerSec?'active':'';
      b.onclick=()=>{ speedDaysPerSec=o.v;
        document.querySelectorAll('#speedBar3d button').forEach((x,k)=>x.classList.toggle('active',k===i)); };
      sb.appendChild(b);
    });
    const c=$('ctrl3d');
    const add=(txt,fn,active)=>{const b=document.createElement('button');b.textContent=txt;if(active)b.classList.add('active');b.onclick=()=>fn(b);c.appendChild(b);return b;};
    add('🔭 전체보기',()=>resetView());
    add('궤도선',b=>{showOrbits=!showOrbits;b.classList.toggle('active',showOrbits);objs.forEach(o=>o.line.visible=showOrbits);},true);
    add('이름표',b=>{showLabels=!showLabels;b.classList.toggle('active',showLabels);objs.forEach(o=>o.lb.style.display=showLabels?'':'none');},true);
    modeBtn=add('거리: 압축',()=>{setMode(mode==='real'?'compressed':'real');resetView();});
  }

  function setMode(m){
    mode=m; modeBtn.textContent=m==='real'?'거리: 실제 비율':'거리: 압축';
    controls.maxDistance=m==='real'?5e6:3000; build();
  }
  function mark(k){ document.querySelectorAll('#buttons3d button').forEach(b=>b.classList.toggle('active',b.dataset.k===k)); }

  function region(key){
    const bl=belts.find(b=>b.key===key);
    if(key==='oort' && mode!=='real') setMode('real');
    focusIdx=null; focusFrames=150;
    desiredDist=U(bl.outerAU)*(key==='oort'?2.6:2.4);
    resetPos=new THREE.Vector3(0,desiredDist*0.55,desiredDist*0.83);
    mark(key);
    $('info3d').innerHTML=`<div class="datagrid">
      <div><div class="label">영역</div><div class="value">${bl.name}</div></div>
      <div><div class="label">안쪽 경계</div><div class="value">약 ${fmt(bl.innerAU,1)} AU</div></div>
      <div><div class="label">바깥쪽 경계</div><div class="value">약 ${fmt(bl.outerAU,0)} AU</div></div></div>`+
      (key==='oort'?'<p class="muted">실제 거리 비율로 표시 중이에요 — 태양계 전체(해왕성 궤도까지)는 중심의 점 하나에 불과해요.</p>':'');
  }

  function buildButtons(){
    const w=$('buttons3d'); w.innerHTML='';
    const mk=(txt,idx,cls)=>{const b=document.createElement('button');b.className='planet-btn'+(cls||'');b.dataset.k=String(idx);b.textContent=txt;b.onclick=()=>select(idx);w.appendChild(b);};
    mk('☀️ 태양',-1);
    getBodies().forEach((p,i)=>mk((p.isVirtual?'🧪 ':'')+p.name,i,p.isVirtual?' virtual':''));
    belts.forEach(bl=>{const b=document.createElement('button');b.className='belt-btn';b.dataset.k=bl.key;b.textContent=bl.icon+' '+bl.name;b.onclick=()=>region(bl.key);w.appendChild(b);});
  }

  function resetView(instant){
    focusIdx=null; focusFrames=120;
    desiredDist = mode==='real' ? 420 : 110;
    resetPos=new THREE.Vector3(0,desiredDist*0.55,desiredDist*0.83);
    if(instant){ controls.target.set(0,0,0); camera.position.copy(resetPos); focusFrames=0; }
    mark(null);
    $('info3d').innerHTML='';
  }

  function select(idx){
    focusIdx=idx; focusFrames=120; resetPos=null;
    desiredDist = idx<0 ? SUN_R()*5 : Math.max(PR(getBodies()[idx].radius)*7,3);
    mark(String(idx));
    if(idx<0){ $('info3d').innerHTML='<p class="muted" style="margin:0">태양 — 태양계 질량의 99.8%를 차지하는 중심 별이에요. (반지름 약 696,000 km)</p>'; return; }
    $('info3d').innerHTML=planetInfoHTML(getBodies()[idx]);
  }

  function pick(e){
    const r=renderer.domElement.getBoundingClientRect();
    const m=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
    const rc=new THREE.Raycaster(); rc.setFromCamera(m,camera);
    const hit=rc.intersectObjects([sunMesh,...objs.map(o=>o.mesh)],false)[0];
    if(hit) select(hit.object.userData.idx);
  }

  function tick(){
    requestAnimationFrame(tick);
    if(!$('explore').classList.contains('active')) return;
    if(virtualPlanet!==lastVirt){ build(); }
    const now=daysSinceJ2000()+simDays;
    objs.forEach(o=>{
      const p=o.p, ang=((p.L0+360*now/p.periodDays)%360)*Math.PI/180, d=U(p.dist);
      o.mesh.position.set(d*Math.cos(ang),0,-d*Math.sin(ang));
      o.mesh.rotation.y+=0.01;
    });
    // 포커스 추적: 대상이 움직이면 카메라도 같이 이동
    if(focusIdx!==null || focusFrames>0){
      const tgt = focusIdx!==null && focusIdx>=0 ? objs[focusIdx].mesh.position : ORIGIN();
      const prev=controls.target.clone();
      controls.target.lerp(tgt,0.15);
      camera.position.add(controls.target.clone().sub(prev));
      if(focusFrames>0){
        if(resetPos) camera.position.lerp(resetPos,0.08);
        else { const dir=camera.position.clone().sub(controls.target), len=dir.length();
          camera.position.copy(controls.target).add(dir.setLength(len+(desiredDist-len)*0.08)); }
        focusFrames--;
      }
    }
    controls.update();
    stars.position.copy(camera.position);
    renderer.render(scene,camera);
    // 이름표(화면 좌표로 투영)
    const w=wrap.clientWidth,h=wrap.clientHeight;
    objs.forEach(o=>{
      const v=o.mesh.position.clone().project(camera);
      o.lb.style.left=((v.x*0.5+0.5)*w)+'px'; o.lb.style.top=((-v.y*0.5+0.5)*h)+'px';
      if(showLabels) o.lb.style.display=(v.z<1&&v.z>-1)?'':'none';
    });
    const dt=new Date(Date.UTC(2000,0,1,12)+now*86400000);
    $('date3d').textContent='시뮬레이션 날짜: '+dt.getUTCFullYear()+'.'+(dt.getUTCMonth()+1)+'.'+dt.getUTCDate();
  }

  return { start(){ if(!inited) inited=init(); if(inited) resize(); } };
})();
window.addEventListener('load',()=>window.Solar3D.start());
