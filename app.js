import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { isClick, createSceneRaycaster } from './interaction.mjs';
import { chairShape, scarfProfile, plantBranches } from './structure.mjs';
import { enableContactHardening } from './soft-shadows.mjs';
import { casterPositions, keyboardRows, createSurfaceMaps } from './craft.mjs';
import { sectionDimensions, monitorDepth } from './sections.mjs';
const $ = id => document.getElementById(id);
let renderer;
try { renderer = new THREE.WebGLRenderer({antialias:true,alpha:true}); } catch(e) { $('loading').hidden=true; $('error').hidden=false; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; const compactShadows=matchMedia('(max-width: 700px), (pointer: coarse)').matches; if(!compactShadows)enableContactHardening(THREE); renderer.shadowMap.type=compactShadows?THREE.PCFSoftShadowMap:THREE.PCFShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.08;
$('scene').appendChild(renderer.domElement); $('loading').hidden=true;
const studioCameraPosition=new THREE.Vector3(6.8,5.85,8.4), startupCameraPosition=new THREE.Vector3(22.44,19.3,27.72);
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(44,1,.1,100); camera.position.copy(startupCameraPosition);
const controls=new OrbitControls(camera,renderer.domElement); controls.target.set(0,1.25,0); controls.enableDamping=true; controls.dampingFactor=.075; controls.minDistance=4; controls.maxDistance=80; controls.minPolarAngle=.12; controls.maxPolarAngle=Math.PI/2-.035; controls.enablePan=true; controls.screenSpacePanning=true; controls.enabled=false; controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}; controls.update();
scene.add(new THREE.HemisphereLight(0xf7f7f3,0x9a9ba1,.52)); const sun=new THREE.DirectionalLight(0xfff7ef,2.42); sun.position.set(-4.5,10,5); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.5,far:30}); sun.shadow.bias=-.0002; sun.shadow.normalBias=.025; sun.shadow.radius=.65; scene.add(sun); const fill=new THREE.DirectionalLight(0xf6dfcd,.24); fill.position.set(6,6,-4); scene.add(fill);
// A small procedural softbox environment supplies broad reflections; it is not rendered as the background.
const studioEnvironment=new THREE.Scene();studioEnvironment.background=new THREE.Color('#9da49c');function softbox(w,h,color,x,y,z,ry=0,rx=0){const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));panel.position.set(x,y,z);panel.rotation.set(rx,ry,0);studioEnvironment.add(panel)}softbox(6,5,'#fffaf0',-5,5,4,.7,-.35);softbox(5,4,'#d5ded8',5,3,-4,-.8,-.15);softbox(8,8,'#e0e4dc',0,8,0,0,Math.PI/2);const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(studioEnvironment,0).texture;pmrem.dispose();scene.environmentIntensity=.34;
const mat=(c,r=.87,metalness=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness}); const ivory=mat('#d9c4ac'), white=mat('#f0dfc7'), dark=mat('#362b2b',.7), grey=mat('#9d9f99',.65,.12), green=mat('#84998b',.95), brown=mat('#916b57',.96), paper=mat('#eee0c8');
const chairMaps=createSurfaceMaps(THREE,'chair'),earMaps=createSurfaceMaps(THREE,'ear'),knitMaps=createSurfaceMaps(THREE,'knit'),plasticMaps=createSurfaceMaps(THREE,'plastic'),rubberMaps=createSurfaceMaps(THREE,'rubber');for(const maps of [chairMaps,earMaps,knitMaps,plasticMaps,rubberMaps])for(const texture of Object.values(maps))texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const geometries=new Map(); function boxGeometry(w,h,d){const key=[w,h,d].join(',');if(!geometries.has(key)){const radius=Math.min(.018,w*.12,h*.18,d*.12);geometries.set(key, Math.min(w,h,d)>.04 ? new RoundedBoxGeometry(w,h,d,3,radius) : new THREE.BoxGeometry(w,h,d));}return geometries.get(key)}
const sections=sectionDimensions();
const objects=[]; function box(w,h,d,m,x,y,z,parent=scene){const o=new THREE.Mesh(boxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o} function cyl(rt,rb,h,m,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,24),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o} function interactive(group,name){group.userData.name=name;objects.push(group);return group} function group(name){return interactive(new THREE.Group(),name)}
// Soft contact shading supports the real shadow map without adding lights or postprocessing.
const shadowCanvas=document.createElement('canvas'); shadowCanvas.width=128; shadowCanvas.height=128; const shadowContext=shadowCanvas.getContext('2d'); const gradient=shadowContext.createRadialGradient(64,64,4,64,64,64); gradient.addColorStop(0,'rgba(38,42,38,.38)'); gradient.addColorStop(.42,'rgba(38,42,38,.18)'); gradient.addColorStop(1,'rgba(38,42,38,0)'); shadowContext.fillStyle=gradient; shadowContext.fillRect(0,0,128,128); const contactTexture=new THREE.CanvasTexture(shadowCanvas); contactTexture.colorSpace=THREE.SRGBColorSpace; const contactMaterial=new THREE.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,opacity:.36,polygonOffset:true,polygonOffsetFactor:-1}); const tightContact=contactMaterial.clone();tightContact.opacity=.57;function contact(x,z,w,d,y,material=contactMaterial){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d),material);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);scene.add(mesh)}
contact(-1.75,-.57,1.15,.78,1.767); contact(0,.02,1.8,.75,1.768); contact(-1.78,.33,1.1,.9,1.769); contact(1.7,.17,1.45,1.05,1.77); contact(1.67,-.8,1.25,.9,1.771); contact(-2.5,-1.1,.72,.65,1.772); contact(3.05,-1.9,.72,.72,.112,tightContact); for(const x of [-2.35,2.35])for(const z of [-1.25,.6]) contact(x,z,.32,.32,.114,tightContact); for(const c of casterPositions())for(const lateral of [-.05,.05])contact(c.x+Math.cos(c.angle)*lateral,c.z-Math.sin(c.angle)*lateral,.15,.15,.115,tightContact);
// Keep the office open on every side so the surrounding camera never hits a room boundary.
// Table and tapered legs.
const tabletopMat=new THREE.MeshStandardMaterial({color:'#493f38',roughness:.83,normalMap:plasticMaps.normalMap,normalScale:new THREE.Vector2(.06,.06),roughnessMap:plasticMaps.roughnessMap});
// The wide corner radius shapes the tabletop in plan; the much smaller bevel keeps its edge slim.
const tableWidth=5.4,tableDepth=2.55,corner=.24,bevel=.018;
const tabletopOutline=new THREE.Shape();
const x0=-tableWidth/2+bevel,x1=tableWidth/2-bevel,z0=-tableDepth/2+bevel,z1=tableDepth/2-bevel,r=corner-bevel;
tabletopOutline.moveTo(x0+r,z0);tabletopOutline.lineTo(x1-r,z0);tabletopOutline.quadraticCurveTo(x1,z0,x1,z0+r);tabletopOutline.lineTo(x1,z1-r);tabletopOutline.quadraticCurveTo(x1,z1,x1-r,z1);tabletopOutline.lineTo(x0+r,z1);tabletopOutline.quadraticCurveTo(x0,z1,x0,z1-r);tabletopOutline.lineTo(x0,z0+r);tabletopOutline.quadraticCurveTo(x0,z0,x0+r,z0);
const tabletopGeometry=new THREE.ExtrudeGeometry(tabletopOutline,{depth:sections.tableThickness-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:12});
const tabletop=new THREE.Mesh(tabletopGeometry,tabletopMat);tabletop.rotation.x=-Math.PI/2;tabletop.position.set(0,sections.tableTop-sections.tableThickness+bevel,-.32);tabletop.castShadow=true;tabletop.receiveShadow=true;scene.add(tabletop);
for(const x of [-2.35,2.35])for(const z of [-1.25,.6]){const bottom=sections.platformTop,top=sections.tableTop-sections.tableThickness;box(.15,top-bottom,.15,mat('#858983',.75,.1),x,(top+bottom)/2,z)}
// Curved front, rear and edge strips share one curvature and stay in the computer's pick group.
// Temporary layout: the image area is deliberately marked, not presented as a real project.
const screenCanvas=document.createElement('canvas');screenCanvas.width=1400;screenCanvas.height=600;const sc=screenCanvas.getContext('2d');sc.fillStyle='#e1e1d9';sc.fillRect(0,0,1400,600);sc.fillStyle='#3c4744';sc.fillRect(30,30,865,540);sc.strokeStyle='#84918a';sc.lineWidth=3;sc.strokeRect(83,75,758,425);sc.strokeStyle='#687873';sc.beginPath();sc.moveTo(83,75);sc.lineTo(841,500);sc.moveTo(841,75);sc.lineTo(83,500);sc.stroke();sc.fillStyle='#d6dcd4';sc.textAlign='center';sc.font='bold 32px Microsoft YaHei, sans-serif';sc.fillText('作品静帧待提供',462,267);sc.font='25px Microsoft YaHei, sans-serif';sc.fillText('FEATURED IMAGE PLACEHOLDER',462,311);sc.textAlign='left';sc.fillStyle='#a66f58';sc.fillRect(950,64,46,5);sc.fillStyle='#65736a';sc.font='bold 24px Microsoft YaHei, sans-serif';sc.fillText('FEATURED WORK',950,114);sc.fillStyle='#263831';sc.font='bold 44px Microsoft YaHei, sans-serif';sc.fillText('[项目名称]',950,210);sc.font='27px Microsoft YaHei, sans-serif';sc.fillText('[作品类型]',950,267);sc.fillStyle='#6f796f';sc.font='25px Microsoft YaHei, sans-serif';sc.fillText('[姓名 / 身份]',950,370);sc.fillText('作品详情 · 待接入',950,455);sc.fillText('查看简历 · 待接入',950,506);const screenTexture=new THREE.CanvasTexture(screenCanvas);screenTexture.colorSpace=THREE.SRGBColorSpace;screenTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
// A real photograph sits on the existing curved display; the HTML profile remains readable separately.
function drawScreenPortrait(img){
  sc.fillStyle='#d8dce4';sc.fillRect(0,0,screenCanvas.width,screenCanvas.height);
  if(img){
    const scale=Math.min(screenCanvas.width/img.width,screenCanvas.height/img.height);
    const w=img.width*scale,h=img.height*scale,x=(screenCanvas.width-w)/2,y=(screenCanvas.height-h)/2;
    // Continue the edge colors across the ultrawide display without stretching the poster itself.
    const left=x,right=screenCanvas.width-x-w;
    sc.drawImage(img,0,0,1,img.height,0,y,left,h);
    sc.drawImage(img,img.width-1,0,1,img.height,x+w,y,right,h);
    sc.drawImage(img,x,y,w,h);
  }
  screenTexture.needsUpdate=true;
}
drawScreenPortrait();const screenPhoto=new Image();screenPhoto.onload=()=>drawScreenPortrait(screenPhoto);screenPhoto.src='assets/profile/screen-poster-final.png';
function curvedPanel(w,h,z,material){const n=64,positions=[],uvs=[],indices=[];for(let j=0;j<2;j++)for(let i=0;i<=n;i++){const x=(i/n-.5)*w;positions.push(x,(j-.5)*h,z+.095*x*x);uvs.push(i/n,j)}for(let i=0;i<n;i++){const a=i,b=i+1,c=i+n+1,d=c+1;indices.push(a,b,c,b,d,c)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return new THREE.Mesh(g,material)}
function monitorBack(w,h,z,material){const nx=64,ny=20,positions=[],uv=[],idx=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx*2-1,v=j/ny*2-1,x=u*w/2;positions.push(x,v*h/2,z+.095*x*x-monitorDepth(u,v));uv.push(i/nx,j/ny)}for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;idx.push(a,b,c,b,d,c)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return new THREE.Mesh(g,material)}
function curvedEdge(w,h,z,depth,material){const n=64,p=[],idx=[];for(const y of [-h/2,h/2]){const base=p.length/3;for(let i=0;i<=n;i++){const x=(i/n-.5)*w;for(const dz of [0,-depth])p.push(x,y,z+.095*x*x+dz)}for(let i=0;i<n;i++){const a=base+i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return new THREE.Mesh(g,material)}
const computer=group('电脑');scene.add(computer);computer.position.set(0,2.67,0);const shellMat=mat('#343b39',.58,.1),edgeMat=mat('#48514d',.55,.18),screenMat=new THREE.MeshBasicMaterial({map:screenTexture,side:THREE.DoubleSide,toneMapped:false});shellMat.side=edgeMat.side=THREE.DoubleSide;const shellFront=curvedPanel(2.65,1.25,-.865,shellMat);shellFront.castShadow=true;computer.add(shellFront);const rear=monitorBack(2.65,1.25,-.865,shellMat);rear.castShadow=true;computer.add(rear);computer.add(curvedEdge(2.65,1.25,-.865,.035,edgeMat));for(const x of [-1.325,1.325]){let side=box(.015,1.25,.035,edgeMat,x,0,-.865+.095*x*x-.0175,computer);side.rotation.y=-Math.atan(.19*x)}const screen=curvedPanel(2.55,1.09,-.851,screenMat);computer.add(screen);box(.15,.34,.13,mat('#5a625e',.55,.35),0,-.77,-.96,computer);box(.82,.055,.43,mat('#5a625e',.55,.35),0,-.91,-.86,computer);box(.22,.17,.025,mat('#424a46',.6,.18),0,-.20,-.992,computer);

// Compact keyboard with a real row layout, printed legends and distinct key sizes.
const keyShell=mat('#c4c7bf',.86),keyMat=new THREE.MeshStandardMaterial({color:'#e1e2da',roughness:.85,normalMap:plasticMaps.normalMap,normalScale:new THREE.Vector2(.12,.12),roughnessMap:plasticMaps.roughnessMap});const keySlope=(sections.keyboardRear-sections.keyboardFront)/.46;const keyBaseGeo=new THREE.BoxGeometry(1.45,1,.46,1,1,1);const kp=keyBaseGeo.attributes.position;for(let i=0;i<kp.count;i++){const z=kp.getZ(i),upper=1.845-keySlope*z;kp.setY(i,kp.getY(i)>0?upper-sections.tableTop:0)}keyBaseGeo.computeVertexNormals();const keyBase=new THREE.Mesh(keyBaseGeo,keyShell);keyBase.position.set(0,sections.tableTop,.02);keyBase.castShadow=true;keyBase.receiveShadow=true;scene.add(keyBase);const keyBed=box(1.40,.008,.41,mat('#aab0a7',.88),0,1.849,.02);keyBed.rotation.x=Math.atan(keySlope);const keyCanvas=document.createElement('canvas');keyCanvas.width=1400;keyCanvas.height=420;const keyCtx=keyCanvas.getContext('2d');keyCtx.clearRect(0,0,1400,420);keyCtx.fillStyle='#737d74';keyCtx.textAlign='center';keyCtx.textBaseline='middle';const keyGeometries=new Map();function keyGeometry(w){if(!keyGeometries.has(w)){const g=new RoundedBoxGeometry(w,.026,.082,4,.006),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y>0)p.setY(i,y-.0022*Math.max(0,1-(x/(w*.5))**2)*Math.max(0,1-(z/.041)**2))}g.computeVertexNormals();keyGeometries.set(w,g)}return keyGeometries.get(w)}const keyRows=keyboardRows();for(let r=0;r<keyRows.length;r++){const keys=keyRows[r],gap=.012,total=keys.reduce((n,k)=>n+k.width,0)+gap*(keys.length-1);let x=-total/2;const z=-.137+r*.104;for(const k of keys){const center=x+k.width/2;const cap=new THREE.Mesh(keyGeometry(k.width),keyMat);cap.position.set(center,1.858-keySlope*(z-.02),z);cap.rotation.x=Math.atan(keySlope);cap.castShadow=true;cap.receiveShadow=true;scene.add(cap);if(k.label!=='SPACE'){keyCtx.font=(k.label.length>1?'22':'32')+'px Arial';keyCtx.fillText(k.label,(center/1.4+.5)*1400,((z+.19)/.42)*420)}x+=k.width+gap}}const keyText=new THREE.CanvasTexture(keyCanvas);keyText.colorSpace=THREE.SRGBColorSpace;const keyInk=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.42),new THREE.MeshBasicMaterial({map:keyText,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));keyInk.rotation.x=-Math.PI/2+Math.atan(keySlope);keyInk.position.set(0,1.874,.02);scene.add(keyInk);
// Mouse shell, split buttons and a small ribbed wheel.
const mouseMat=new THREE.MeshStandardMaterial({color:'#d8dbd3',roughness:.79,normalMap:plasticMaps.normalMap,normalScale:new THREE.Vector2(.13,.13),roughnessMap:plasticMaps.roughnessMap});const mouse=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),mouseMat);mouse.scale.set(.082,.055,.13);mouse.position.set(1.02,1.83,.12);mouse.castShadow=true;scene.add(mouse);const mouseSeam=mat('#9aa39a',.9);box(.004,.003,.12,mouseSeam,1.02,1.885,.075);const scrollWheel=cyl(.019,.019,.036,mat('#69736c',.9),1.02,1.884,.075);scrollWheel.rotation.z=Math.PI/2;

// Camera: separate hard body, rubber grip, metal barrel and recessed glass.
const cam=group('相机');scene.add(cam);box(.72,.48,.32,mat('#343b39',.67),-1.75,2,-.58,cam);const gripMat=new THREE.MeshStandardMaterial({color:'#4c514d',roughness:.98,normalMap:rubberMaps.normalMap,normalScale:new THREE.Vector2(.35,.35),roughnessMap:rubberMaps.roughnessMap});box(.19,.31,.37,gripMat,-1.44,2,-.54,cam);box(.24,.1,.2,mat('#3c4340',.7),-1.95,2.28,-.59,cam);const shutter=cyl(.035,.035,.018,mat('#a4a8a1',.45,.45),-1.48,2.164,-.58,cam);const barrel=cyl(.19,.19,.19,mat('#343c39',.44,.35),-1.76,2,-.34,cam);barrel.rotation.x=Math.PI/2;const lensRing=new THREE.Mesh(new THREE.TorusGeometry(.155,.025,12,32),mat('#717c76',.32,.65));lensRing.position.set(-1.76,2,-.232);cam.add(lensRing);const lensInner=new THREE.Mesh(new THREE.TorusGeometry(.117,.009,10,32),mat('#252e2c',.45,.25));lensInner.position.set(-1.76,2,-.238);cam.add(lensInner);const glass=cyl(.11,.11,.012,mat('#1f3937',.16,.22),-1.76,2,-.247,cam);glass.rotation.x=Math.PI/2;for(let i=0;i<36;i++){const a=i*Math.PI*2/36;const rib=box(.003,.009,.045,mat('#68706a',.8),-1.76+Math.cos(a)*.191,2+Math.sin(a)*.191,-.33,cam);rib.rotation.z=a}const dial=cyl(.065,.065,.027,mat('#68716b',.55,.25),-1.88,2.255,-.56,cam);cyl(.022,.022,.01,mat('#9ba29a',.55,.2),-1.63,2.248,-.55,cam);box(.07,.12,.008,mat('#303735',.9),-2.112,2.0,-.55,cam);
// Album cover, page block and spine remain one interactive object.
const album=group('作品相册');scene.add(album);const albumCover=mat('#a4b0a1',.88), page=mat('#e9e3d6',.97);for(const [w,h,d,m,y] of [[.83,.010,.65,albumCover,1.77],[.79,.064,.61,page,1.807],[.83,.010,.65,albumCover,1.844]])box(w,h,d,m,-1.78,y,.33,album).rotation.y=-.13;box(.025,.082,.65,albumCover,-2.18,1.807,.28,album).rotation.y=-.13;for(let i=0;i<8;i++)box(.76,.001,.004,mat('#d0c9ba'),-1.78,1.779+i*.008,.642,album).rotation.y=-.13;
// The album cover uses the same restrained accent; all artwork remains an explicit placeholder.
const coverCanvas=document.createElement('canvas');coverCanvas.width=512;coverCanvas.height=384;const ac=coverCanvas.getContext('2d');ac.fillStyle='#d5d6ca';ac.fillRect(0,0,512,384);ac.fillStyle='#53635c';ac.fillRect(26,24,460,218);ac.strokeStyle='#b7c0b2';ac.lineWidth=3;ac.strokeRect(54,45,404,175);ac.beginPath();ac.moveTo(54,45);ac.lineTo(458,220);ac.moveTo(458,45);ac.lineTo(54,220);ac.stroke();ac.fillStyle='#ebece3';ac.font='24px Microsoft YaHei, sans-serif';ac.fillText('封面待提供',180,140);ac.fillStyle='#a66f58';ac.fillRect(26,265,44,5);ac.fillStyle='#45534b';ac.font='bold 26px Microsoft YaHei, sans-serif';ac.fillText('[项目名称]',26,315);const coverTexture=new THREE.CanvasTexture(coverCanvas);coverTexture.colorSpace=THREE.SRGBColorSpace;const coverFace=new THREE.Mesh(new THREE.PlaneGeometry(.76,.57),new THREE.MeshStandardMaterial({map:coverTexture,roughness:.95}));coverFace.rotation.set(-Math.PI/2,0,-.13);coverFace.position.set(-1.78,1.850,.33);album.add(coverFace);
// Passive drawing surface and a segmented stylus; corner markings are physical print, not a screen.
const tablet=group('数位板');scene.add(tablet);const tabletShell=new THREE.MeshStandardMaterial({color:'#596670',roughness:.78,normalMap:plasticMaps.normalMap,normalScale:new THREE.Vector2(.15,.15),roughnessMap:plasticMaps.roughnessMap});box(1.12,.05,.78,tabletShell,1.7,1.79,.17,tablet).rotation.y=.1;const workMat=new THREE.MeshStandardMaterial({color:'#a2b2b7',roughness:.96,normalMap:plasticMaps.normalMap,normalScale:new THREE.Vector2(.10,.10)});box(.93,.008,.61,workMat,1.7,1.819,.17,tablet).rotation.y=.1;const markMat=new THREE.LineBasicMaterial({color:'#a5b2a5'});for(const sx of [-1,1])for(const sz of [-1,1]){const x=sx*.39,z=sz*.24;const points=[new THREE.Vector3(x-sx*.045,0,z),new THREE.Vector3(x,0,z),new THREE.Vector3(x,0,z-sz*.045)];const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),markMat);line.rotation.y=.1;line.position.set(1.7,1.826,.17);tablet.add(line)}const stylus=new THREE.Group();stylus.position.set(2.2,1.845,.15);stylus.rotation.y=-.2;tablet.add(stylus);function penPart(radius1,radius2,length,x,material){const p=cyl(radius1,radius2,length,material,x,0,0,stylus);p.rotation.z=Math.PI/2;return p}penPart(.025,.025,.52,0,mat('#454d48',.72));penPart(.026,.026,.12,-.25,mat('#5b625d',.96));penPart(.004,.025,.07,-.345,mat('#252c29',.8));box(.10,.006,.012,mat('#8a938a',.8),.08,.024,0,stylus);

// Folded folder remains the combined experience / experiment entry.
// Printed paper scraps on the notebook, pinboard and jewel cases.
function scrapbookDecal(parent, width, height, x, y, z, angle, palette, label, flat=true) {
  const canvas=document.createElement('canvas');
  canvas.width=384;
  canvas.height=192;
  const ink=canvas.getContext('2d');
  const [paperColor,dotColor,starColor]=palette;
  ink.fillStyle=paperColor;
  ink.beginPath();
  [[7,16],[99,8],[180,14],[276,7],[377,15],[369,55],[379,104],[372,178],[285,184],[194,176],[94,185],[6,174],[12,123],[4,73]].forEach(([px,py],i)=>i?ink.lineTo(px,py):ink.moveTo(px,py));
  ink.closePath();
  ink.fill();
  ink.save();
  ink.clip();
  ink.fillStyle=dotColor;
  for(let row=0;row<8;row++)for(let col=0;col<15;col++){
    ink.beginPath();
    ink.arc(14+col*26+(row%2)*9,12+row*24,5+(col+row)%3,0,Math.PI*2);
    ink.fill();
  }
  ink.globalAlpha=.8;
  ink.fillStyle=starColor;
  ink.beginPath();
  ink.ellipse(91,136,44,17,-.28,0,Math.PI*2);
  ink.ellipse(67,112,18,11,.33,0,Math.PI*2);
  ink.fill();
  ink.globalAlpha=1;
  ink.fillStyle='#fff2db';
  ink.fillRect(38,62,307,57);
  ink.fillStyle='#473440';
  ink.font='bold 28px Georgia, serif';
  ink.fillText(label,49,100,218);
  ink.translate(310,84);
  ink.fillStyle=starColor;
  ink.beginPath();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI/2, r=i%2?13:30;
    ink.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  ink.closePath();
  ink.fill();
  ink.restore();
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const sticker=new THREE.Mesh(new THREE.PlaneGeometry(width,height),
    new THREE.MeshStandardMaterial({map:texture,roughness:.88,alphaTest:.25}));
  sticker.position.set(x,y,z);
  if(flat)sticker.rotation.set(-Math.PI/2,0,angle);
  else sticker.rotation.z=angle;
  parent.add(sticker);
}
function shapedSticker(parent, kind, size, x, y, z, rotation, flat=true){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  function shape(path,color){
    const silhouette=new Path2D(path);
    ctx.lineJoin='round';
    ctx.strokeStyle='#fff0d5';
    ctx.lineWidth=8;
    ctx.stroke(silhouette);
    ctx.fillStyle=color;
    ctx.fill(silhouette);
  }
  if(kind==='apple'){
    shape('M63 39 C43 21 17 40 20 70 C24 96 41 116 63 105 C84 116 104 92 108 65 C111 39 83 26 63 39Z','#c84655');
    shape('M62 34 Q65 12 88 12 Q83 31 62 34Z','#507a51');
  }else if(kind==='star'){
    shape('M64 9 L78 44 L116 48 L87 72 L98 111 L64 90 L30 111 L41 72 L12 48 L50 44 Z','#eaba64');
  }else{
    shape('M35 32 Q64 24 93 32 L108 93 Q64 116 20 93 Z','#efbc61');
    shape('M35 32 Q64 16 93 32 L97 48 Q85 61 77 50 Q69 65 59 52 Q46 63 31 48 Z','#8e4a32');
    ctx.fillStyle='#68402e';
    for(const px of [51,77]){ctx.beginPath();ctx.arc(px,76,3,0,Math.PI*2);ctx.fill();}
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const sticker=new THREE.Mesh(new THREE.PlaneGeometry(size,size),
    new THREE.MeshStandardMaterial({map,alphaTest:.35,roughness:.78}));
  sticker.position.set(x,y,z);
  if(flat)sticker.rotation.set(-Math.PI/2,0,rotation);
  else sticker.rotation.z=rotation;
  parent.add(sticker);
}
const pinkScrap=['#dcaaa9','#a45169','#843e48'];
const blueScrap=['#92b9c1','#39535c','#b65c50'];
const creamScrap=['#dfc99e','#ae675c','#517b70'];
const folder=group('文件夹与眼动实验');
scene.add(folder);
folder.position.set(-1.69,1.853,.34);
folder.rotation.y=.19;
const notebookCover = mat('#776b58',.92);
const notebookPaper = mat('#eee6d8',.93);
const binderMetal = mat('#b7a88d',.28,.66);
box(.77,.018,.59,notebookCover,0,.012,0,folder);
box(.74,.047,.57,notebookPaper,.018,.043,0,folder);
const coverHinge = new THREE.Group();
coverHinge.position.set(-.398,.069,0);
folder.add(coverHinge);
const notebookLid = new THREE.Group();
notebookLid.position.copy(coverHinge.position).negate();
coverHinge.add(notebookLid);
box(.75,.012,.57,notebookCover,-.022,.069,0,notebookLid);
for(let i=0;i<6;i++){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.042,.006,8,20),binderMetal);
  ring.position.set(-.388,.044,-.23+i*.091);
  folder.add(ring);
}
for(const [i,color] of ['#c49b90','#a4aba2','#d2bb95'].entries()){
  box(.083,.004,.077,mat(color),.39,.029+i*.012,-.18+i*.13,folder);
}
for(let i=0;i<6;i++)box(.68,.001,.003,mat('#c6b9a5'),.03,.024+i*.007,.286,folder);
// Two printed snapshots on irregular torn paper, layered above the cover.
function notebookSnapshot(file,x,z,y,angle,width,height,repeat,offset){
  const cut=[[-.50,-.43],[-.41,-.49],[-.24,-.46],[-.09,-.50],[.09,-.46],[.24,-.49],[.48,-.43],[.46,-.27],[.50,-.13],[.46,.09],[.49,.28],[.44,.46],[.27,.50],[.11,.46],[-.11,.50],[-.28,.47],[-.47,.49],[-.49,.30],[-.46,.10],[-.50,-.10]];
  const paperShape=new THREE.Shape(cut.map(([u,v])=>new THREE.Vector2(u*width,v*height)));
  const scrap=new THREE.Group();
  scrap.position.set(x,y,z);
  scrap.rotation.set(-Math.PI/2,0,angle);
  scrap.add(new THREE.Mesh(new THREE.ShapeGeometry(paperShape),mat('#f2e5d0',.95)));
  const map=new THREE.TextureLoader().load('assets/profile/'+file);
  map.colorSpace=THREE.SRGBColorSpace;
  map.repeat.set(...repeat);
  map.offset.set(...offset);
  const photo=new THREE.Mesh(new THREE.PlaneGeometry(width*.81,height*.81),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,toneMapped:false}));
  photo.position.z=.001;
  scrap.add(photo);
  notebookLid.add(scrap);
}
notebookSnapshot('07.jpg',.021,.009,.081,-.19,.24,.275,[.72,.57],[.14,.24]);
// Mount the existing portrait cutout on a rough paper silhouette.
const notebookPortrait=new Image();
notebookPortrait.onload=()=>{
  const canvas=document.createElement('canvas');
  canvas.width=256;
  canvas.height=292;
  const ctx=canvas.getContext('2d');
  const cropHeight=notebookPortrait.width*1.14;
  const drawPortrait=(x,y)=>ctx.drawImage(notebookPortrait,0,0,notebookPortrait.width,cropHeight,x+10,y+10,236,269);
  for(let i=0;i<40;i++){
    const angle=i*Math.PI/20;
    const radius=4+(i*11%7);
    drawPortrait(Math.cos(angle)*radius,Math.sin(angle)*radius);
  }
  ctx.globalCompositeOperation='source-in';
  ctx.fillStyle='#fae9cc';
  ctx.fillRect(0,0,256,292);
  ctx.globalCompositeOperation='source-over';
  drawPortrait(0,0);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const portrait=new THREE.Mesh(new THREE.PlaneGeometry(.183,.209),
    new THREE.MeshBasicMaterial({map,alphaTest:.35,side:THREE.DoubleSide,toneMapped:false}));
  portrait.rotation.set(-Math.PI/2,0,.22);
  portrait.position.set(.171,.084,.092);
  notebookLid.add(portrait);
};
notebookPortrait.src='assets/profile/screen-cutout.png';
shapedSticker(notebookLid,'apple',.145,-.13,.085,-.05,-.23);
shapedSticker(notebookLid,'star',.108,.25,.087,-.08,.18);
shapedSticker(notebookLid,'pudding',.13,-.11,.086,.15,.12);
scrapbookDecal(notebookLid,.34,.127,.065,.077,-.185,-.16,blueScrap,'FIELD NOTES');
scrapbookDecal(notebookLid,.177,.076,.18,.082,.15,.21,pinkScrap,'IDEAS');
scrapbookDecal(notebookLid,.23,.085,-.12,.076,.199,-.26,creamScrap,'KEEP IT');


box(.025,.023,.49,mat('#343332',.38),-.30,.092,0,folder);
box(.027,.025,.057,binderMetal,-.30,.092,.23,folder);
box(.023,.01,.094,binderMetal,-.30,.107,-.15,folder);
box(.150,.012,.055,mat('#8b806e'),.35,.080,.025,notebookLid);

// Right-hand stereo deck, with a shallow open tray and a visible disc.
const cdPlayer = group('CD播放器');
cdPlayer.position.set(1.79,sections.tableTop,-.86);
cdPlayer.rotation.y = -.075;
scene.add(cdPlayer);
function polishedPlastic(color, metalness = .15) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness, roughness:.26, clearcoat:.72,
    clearcoatRoughness:.16, envMapIntensity:1.75
  });
}
cam.children[0].material = polishedPlastic('#343036');
const cdShell = polishedPlastic('#292527');
const cdTrim = polishedPlastic('#4e4a51',.40);
cdShell.clearcoat=1;
cdShell.roughness=.22;
cdShell.envMapIntensity=2.25;
cdTrim.envMapIntensity=2.4;
cdTrim.clearcoatRoughness=.10;
const cdGlass = new THREE.MeshStandardMaterial({
  color:'#252c46', emissive:'#505da2', emissiveIntensity:.82, roughness:.18, envMapIntensity:1.9
});
box(1.02,.34,.62,cdShell,0,.18,0,cdPlayer);
box(1,.31,.033,cdTrim,0,.18,.315,cdPlayer);
box(.43,.077,.013,cdGlass,-.14,.243,.337,cdPlayer);
const volumeKnob = cyl(.074,.074,.047,polishedPlastic('#c9c8ca',.75),.37,.238,.35,cdPlayer);
volumeKnob.rotation.x = Math.PI/2;
for (const x of [-.32,-.22,-.12]) {
  box(.065,.021,.017,cdShell,x,.142,.338,cdPlayer);
}
box(.63,.028,.43,cdShell,-.035,.088,.48,cdPlayer);
cyl(.19,.19,.008,mat('#ddd5be',.34,.32),-.035,.108,.49,cdPlayer);
cyl(.042,.042,.009,cdShell,-.035,.113,.49,cdPlayer);
const caseEdge = polishedPlastic('#bfb8b5',.08);
for (const [index,color] of ['#56685e','#a45951','#d0aa7e'].entries()) {
  const jewelCase = new THREE.Group();
  jewelCase.position.set(-.13+index*.022,.365+index*.039,-.035);
  jewelCase.rotation.y = .12-index*.085;
  cdPlayer.add(jewelCase);
  box(.49,.033,.49,caseEdge,0,0,0,jewelCase);
  box(.449,.004,.445,mat(color),0,.018,0,jewelCase);
  box(.063,.034,.483,polishedPlastic('#3a3337'),-.21,0,0,jewelCase);
  cyl(.116,.116,.002,mat('#eee0c4'),.032,.021,0,jewelCase);
  cyl(.066,.066,.002,mat(color),.032,.023,0,jewelCase);
  box(.17,.002,.018,mat('#532f35'),.035,.022,.16,jewelCase);
  scrapbookDecal(jewelCase,.27,.13,.015,.026,.12,.14,
    [pinkScrap,creamScrap,blueScrap][index],['VOL. 01','VOL. 02','FILM CLUB'][index]);
  shapedSticker(jewelCase,['apple','pudding','star'][index],.12,.14,.03,-.075,.2);

}


// Hard shells, recessed cavities and soft, finer-grain protein-leather pads.
const headphones=group('耳机');
document.addEventListener('show-headphone-arrow', () => {
  const arrow=document.createElement('span');
  arrow.className='headphone-pixel-arrow';
  arrow.setAttribute('aria-hidden','true');
  document.body.appendChild(arrow);
  const until=performance.now()+2100;
  const target=new THREE.Vector3();
  function track(now){
    if(now>=until){arrow.remove();return;}
    const rect=renderer.domElement.getBoundingClientRect();
    headphones.localToWorld(target.set(0,.85,0)).project(camera);
    arrow.hidden=target.z < -1 || target.z > 1 || Math.abs(target.x)>1 || Math.abs(target.y)>1;
    arrow.style.left=(rect.left+(target.x+1)*rect.width/2)+'px';
    arrow.style.top=(rect.top+(1-target.y)*rect.height/2)+'px';
    requestAnimationFrame(track);
  }
  requestAnimationFrame(track);
});

headphones.position.set(-2.5,1.81,-1.1);
headphones.rotation.y=-.32;
scene.add(headphones);
const leatherBand=new THREE.MeshPhysicalMaterial({
  color:'#674432',roughness:.69,normalMap:earMaps.normalMap,
  normalScale:new THREE.Vector2(.16,.16),clearcoat:.08
});
const chrome=polishedPlastic('#b9bfc1',.72);
const padMaterial=leatherBand.clone();
padMaterial.color.set('#805642');
const stand=mat('#403938');
cyl(.21,.24,.05,stand,0,.025,0,headphones);
cyl(.018,.025,.73,stand,0,.38,-.045,headphones);
const bandShape=new THREE.Shape();
bandShape.absarc(0,0,.345,0,Math.PI,false);
bandShape.absarc(0,0,.291,Math.PI,0,true);
bandShape.closePath();
const arch=new THREE.Mesh(new THREE.ExtrudeGeometry(bandShape,{
  depth:.105,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:3,curveSegments:32
}),leatherBand);
arch.position.set(0,.51,-.0525);
arch.castShadow=true;
headphones.add(arch);
const headphoneSeam=mat('#ad8167');
for(let i=1;i<42;i++){
  const angle=i*Math.PI/42;
  const stitch=box(.011,.004,.004,headphoneSeam,.326*Math.cos(angle),.51+.326*Math.sin(angle),.065,headphones);
  stitch.rotation.z=angle+Math.PI/2;
}
for(const side of [-1,1]){
  const cup=new THREE.Group();
  cup.position.set(side*.275,.302,.008);
  cup.rotation.z=-side*.17;
  cup.rotation.y=side*.26;
  headphones.add(cup);
  const slider=box(.046,.16,.066,chrome,side*.319,.452,0,headphones);
  slider.rotation.z=-side*.13;
  const shell=new THREE.Mesh(new THREE.SphereGeometry(1,32,20),chrome);
  shell.scale.set(.061,.14,.111);
  shell.position.x=side*.022;
  shell.castShadow=true;
  cup.add(shell);
  const cushion=new THREE.Mesh(new THREE.TorusGeometry(.085,.032,14,42),padMaterial);
  cushion.rotation.y=Math.PI/2;
  cushion.scale.x=.94;
  cushion.scale.y=1.27;
  cushion.position.x=-side*.037;
  cup.add(cushion);
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),mat('#252021',.96));
  mesh.scale.set(.012,.085,.068);
  mesh.position.x=-side*.032;
  cup.add(mesh);
}


// Three notes remain placeholders until actual project and personal text are supplied.
const noteBoard = group('墙上便签');
scene.add(noteBoard);
box(1.35,.95,.025,mat('#cbcbbd'),2,2.76,-1.53,noteBoard).castShadow=false;
const noteLines = [
  ['我终会成为', '一座小而高的山', '——岑'],
  ['平淡幸福的日子里', '教會我珍視一切'],
  ['压力是一种特权，', '只降临在努力争取', '它的人身上。', 'Pressure is a privilege', '— It only comes to those', 'who earn it.']
];
const noteTextures = noteLines.map((lines,index)=>{
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.scale(192/512,192/512);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.magFilter=THREE.NearestFilter;
  function draw(){
    ctx.fillStyle=['#eee8d7','#f4e2df','#e4ead8'][index];
    ctx.fillRect(0,0,512,512);
    ctx.fillStyle='#503b39';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='500 54px Microsoft YaHei, sans-serif';
    lines.slice(0,3).forEach((line,i)=>ctx.fillText(line,256,170+i*64,454));
    ctx.font='34px StudioPixel, monospace';
    lines.slice(3).forEach((line,i)=>ctx.fillText(line,256,365+i*34,454));
    texture.needsUpdate=true;
  }
  draw();
  document.fonts.load('34px StudioPixel').then(draw).catch(()=>{});
  return texture;
});
for(const [index,texture] of noteTextures.entries()){
  const x=1.57+index*.43;
  const y=2.81+(index%2)*.15;
  const angle=(index-1)*.07;
  const note=box(.38,.38,.006,paper,x,y,-1.514,noteBoard);
  note.rotation.z=angle;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(.365,.365),new THREE.MeshBasicMaterial({map:texture}));
  face.position.set(x,y,-1.509);
  face.rotation.z=angle;
  noteBoard.add(face);
  scrapbookDecal(noteBoard,.23,.087,x+.025,y+.146,-1.504,angle+.14,[pinkScrap,blueScrap,creamScrap][index],['IDEAS','TO MAKE','MEMO'][index],false);
  shapedSticker(noteBoard,['star','apple','pudding'][index],.083,x-.125,y-.132,-1.501,-.19,false);
}
// Leather upholstery over rigid support, with subtle bump and restrained piping.
const chair=new THREE.Group();scene.add(chair);const frame=mat('#493639',.57,.22);const leather=new THREE.MeshPhysicalMaterial({color:'#996741',roughness:.7,normalMap:chairMaps.normalMap,normalScale:new THREE.Vector2(.25,.25),roughnessMap:chairMaps.roughnessMap,clearcoat:.09,clearcoatRoughness:.68});chairMaps.normalMap.repeat.set(5,5);chairMaps.roughnessMap.repeat.set(5,5);const seam=mat('#8f7377',.74);box(1.12,.09,.98,frame,0,.985,1.46,chair);
const cushionGeometry=new RoundedBoxGeometry(1.18,.18,1.02,8,.075);const vertices=cushionGeometry.attributes.position;for(let i=0;i<vertices.count;i++){let x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);if(y>0){const center=Math.max(0,1-(x/.53)**2)*Math.max(0,1-((z+.03)/.46)**2);vertices.setY(i,y-.028*center)}}cushionGeometry.computeVertexNormals();const cushion=new THREE.Mesh(cushionGeometry,leather);cushion.position.set(0,1.065,1.46);cushion.castShadow=true;cushion.receiveShadow=true;chair.add(cushion);
// Chair-local +z is rear (away from the desk). The backrest pivots from the seat rear.
const shape=chairShape();const backPivot=new THREE.Group();backPivot.position.set(0,shape.pivotY,shape.pivotZ);backPivot.rotation.x=shape.recline;chair.add(backPivot);const backGeometry=new RoundedBoxGeometry(1.18,shape.backHeight,.18,8,.07);const bv=backGeometry.attributes.position;for(let i=0;i<bv.count;i++){const x=bv.getX(i);bv.setZ(i,bv.getZ(i)+.015*(x/.59)**2)}backGeometry.computeVertexNormals();const back=new THREE.Mesh(backGeometry,leather);back.position.y=shape.backHeight/2;back.castShadow=true;back.receiveShadow=true;backPivot.add(back);function seamLine(parent,points){const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const line=new THREE.Mesh(new THREE.TubeGeometry(path,48,.0035,5,false),seam);parent.add(line)}seamLine(backPivot,[[-.48,.08,.105],[-.52,.15,.105],[-.52,.82,.105],[-.46,.89,.105],[.46,.89,.105],[.52,.82,.105],[.52,.15,.105],[.48,.08,.105]]);seamLine(chair,[[-.46,1.155,1.02],[-.53,1.155,1.10],[-.53,1.155,1.80],[-.46,1.155,1.91],[.46,1.155,1.91],[.53,1.155,1.80],[.53,1.155,1.10],[.46,1.155,1.02]]);
// A bracket rises from the hard seat pan and connects to the backrest pivot, not through the upholstery.
box(.44,.055,.28,frame,0,1.005,1.81,chair);box(.18,.17,.12,frame,0,1.075,1.91,chair);cyl(.08,.08,.69,grey,0,.675,1.5,chair);cyl(.14,.14,.08,frame,0,1.0,1.5,chair);const tire=mat('#303533',.96),hub=mat('#626a65',.7),fork=mat('#4a524d',.72,.12);const wheelGeo=new THREE.CylinderGeometry(.085,.085,.045,18);const hubGeo=new THREE.CylinderGeometry(.026,.026,.047,16);for(const c of casterPositions()){const a=Math.atan2(c.x,c.z-1.5);const leg=box(.08,.07,.65,dark,Math.sin(a)*.27,.32,1.5+Math.cos(a)*.27,chair);leg.rotation.y=a;const caster=new THREE.Group();caster.position.set(c.x,c.y,c.z);caster.rotation.y=c.angle;chair.add(caster);cyl(.025,.025,.13,grey,0,.105,0,caster);box(.12,.09,.085,fork,0,.065,0,caster);for(const x of [-.05,.05]){const wheel=new THREE.Mesh(wheelGeo,tire);wheel.position.set(x,0,0);wheel.rotation.z=Math.PI/2;wheel.castShadow=true;caster.add(wheel);const hubMesh=new THREE.Mesh(hubGeo,hub);hubMesh.position.set(x,0,0);hubMesh.rotation.z=Math.PI/2;caster.add(hubMesh)}}
// A continuous two-sided strip follows the backrest's local faces and rounded top.
for(const t of Object.values(knitMaps))t.repeat.set(1,2);const knit=new THREE.MeshPhysicalMaterial({color:'#e0d9d0',map:knitMaps.map,normalMap:knitMaps.normalMap,normalScale:new THREE.Vector2(.45,.45),roughnessMap:knitMaps.roughnessMap,roughness:.95,sheen:.28,sheenColor:new THREE.Color('#eee5d3'),sheenRoughness:.9,side:THREE.DoubleSide});const profile=scarfProfile(shape);let distances=[0];for(let i=1;i<profile.length;i++)distances.push(distances[i-1]+Math.hypot(profile[i].y-profile[i-1].y,profile[i].z-profile[i-1].z));const total=distances.at(-1),rows=72,cols=20,positions=[],uv=[],indices=[];function sampleProfile(t){let target=t*total,k=1;while(k<distances.length-1&&distances[k]<target)k++;let a=profile[k-1],b=profile[k],span=distances[k]-distances[k-1],f=(target-distances[k-1])/span;return {y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,dy:(b.y-a.y)/span,dz:(b.z-a.z)/span}}for(let layer=0;layer<2;layer++)for(let j=0;j<=rows;j++){const t=j/rows,p=sampleProfile(t);for(let i=0;i<=cols;i++){const u=i/cols,x=-.24+(u-.5)*.34;const fold=.006*Math.sin(u*Math.PI*4+t*2)*Math.sin(Math.PI*t);const offset=(layer===0?0:-.008)+fold;positions.push(x,p.y-p.dz*offset,p.z+p.dy*offset);uv.push(u,t)}}const grid=(rows+1)*(cols+1);for(let layer=0;layer<2;layer++)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=layer*grid+j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;if(layer===0)indices.push(a,b,c,b,d,c);else indices.push(a,c,b,b,c,d)}for(let j=0;j<rows;j++)for(const i of [0,cols]){const a=j*(cols+1)+i,b=(j+1)*(cols+1)+i;indices.push(a,b,a+grid,b,b+grid,a+grid)}for(const j of [0,rows])for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1;indices.push(a,a+grid,b,b,a+grid,b+grid)}const scarfGeometry=new THREE.BufferGeometry();scarfGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));scarfGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));scarfGeometry.setIndex(indices);scarfGeometry.computeVertexNormals();const scarf=new THREE.Mesh(scarfGeometry,knit);scarf.castShadow=true;scarf.receiveShadow=false;backPivot.add(scarf);
// The pot is retained; each of nine thin pointed leaves has a petiole joined to one of three stems.
const plant=new THREE.Group();scene.add(plant);const potProfile=[new THREE.Vector2(0,.11),new THREE.Vector2(.28,.11),new THREE.Vector2(.4,.69),new THREE.Vector2(.34,.69),new THREE.Vector2(.255,.16),new THREE.Vector2(0,.16)];const pot=new THREE.Mesh(new THREE.LatheGeometry(potProfile,32),mat('#d7d4c7'));pot.position.set(3.05,0,-1.9);pot.castShadow=true;pot.receiveShadow=true;plant.add(pot);const potRim=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,12,32),mat('#d6d4c9',.92));potRim.rotation.x=Math.PI/2;potRim.position.set(3.05,.695,-1.9);plant.add(potRim);cyl(.305,.305,.02,mat('#6e7061',1),3.05,.68,-1.9,plant);const structure=plantBranches(),stemMat=mat('#687f69',.94),leafMaterials=[mat('#718b76',.95),mat('#829680',.95),mat('#647f6b',.95)];for(const m of leafMaterials)m.side=THREE.DoubleSide;const ground=.69,cx=3.05,cz=-1.9;function stemPoint(st,t){return new THREE.Vector3(cx+st.x+st.leanX*t,ground+st.height*t,cz+st.z+st.leanZ*t)}function branch(points,r){const line=new THREE.CatmullRomCurve3(points);const o=new THREE.Mesh(new THREE.TubeGeometry(line,10,r,5,false),stemMat);o.castShadow=true;plant.add(o)}for(const st of structure.stems)branch([stemPoint(st,0),stemPoint(st,.5),stemPoint(st,1)],.012);for(let k=0;k<structure.leaves.length;k++){const spec=structure.leaves[k],st=structure.stems[spec.stem],base=stemPoint(st,spec.t),radial=new THREE.Vector3(Math.cos(spec.angle),0,Math.sin(spec.angle));const petioleEnd=base.clone().addScaledVector(radial,.13);petioleEnd.y+=.045;branch([base,base.clone().lerp(petioleEnd,.5).add(new THREE.Vector3(0,.018,0)),petioleEnd],.007);const length=.28+(k%3)*.025,width=.075+(k%3)*.008,side=new THREE.Vector3(-radial.z,0,radial.x);const verts=[],uvs=[],faces=[],n=14,m=8;for(let j=0;j<=n;j++){const t=j/n,span=Math.sin(Math.PI*t)**.85*width;for(let i=0;i<=m;i++){const u=i/m*2-1;let p=petioleEnd.clone().addScaledVector(radial,length*t).addScaledVector(side,span*u*(1+.08*Math.sin(t*8+k)));p.y+=.10*t-.15*t*t+.028*Math.sin(Math.PI*t)*(1-u*u);verts.push(p.x,p.y,p.z);uvs.push(i/m,t)}}for(let j=0;j<n;j++)for(let i=0;i<m;i++){const a=j*(m+1)+i,b=a+1,c=a+m+1,d=c+1;faces.push(a,c,b,b,c,d)}const count=verts.length/3, originalFaces=faces.slice(), originalUV=uvs.slice();for(let v=0;v<count;v++){verts.push(verts[v*3],verts[v*3+1]-.004,verts[v*3+2]);uvs.push(originalUV[v*2],originalUV[v*2+1])}for(let f=0;f<originalFaces.length;f+=3)faces.push(originalFaces[f]+count,originalFaces[f+2]+count,originalFaces[f+1]+count);for(let j=0;j<n;j++)for(const i of [0,m]){const a=j*(m+1)+i,b=(j+1)*(m+1)+i;faces.push(a,b,a+count,b,b+count,a+count)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(faces);g.computeVertexNormals();const leaf=new THREE.Mesh(g,leafMaterials[k%3]);leaf.castShadow=true;leaf.receiveShadow=true;plant.add(leaf)}
// A few quiet structural details.
box(1.5,.08,.22,mat('#aaa99e'),-2.55,2.5,-2.72).castShadow=false;box(.2,.35,.18,mat('#c4c8b9'),-2.95,2.72,-2.66).castShadow=false;box(.25,.28,.17,paper,-2.65,2.68,-2.66).castShadow=false;
// Small physical controls and trim catch the studio softboxes.
const deviceSilver=polishedPlastic('#bfc1c0',.58);
const deviceBlack=polishedPlastic('#323132',.18);
for(let i=0;i<4;i++){
  box(.045,.012,.012,deviceSilver,.02+i*.067,.122,.35,cdPlayer);
}
for(let i=0;i<8;i++){
  box(.012,.005,.13,deviceBlack,.21+i*.029,.351,-.16,cdPlayer);
}
for(const x of [-.285,.22])box(.023,.014,.40,deviceSilver,x,.107,.47,cdPlayer);
box(.34,.024,.15,deviceSilver,-1.82,2.252,-.61,cam);
cyl(.052,.052,.024,deviceBlack,-1.65,2.277,-.60,cam);
box(.079,.035,.009,deviceSilver,-2.0,2.14,-.409,cam);
const strapCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(-2.09,2.03,-.49),new THREE.Vector3(-2.28,1.83,-.39),
  new THREE.Vector3(-2.4,1.79,-.19),new THREE.Vector3(-2.20,1.79,-.16),
  new THREE.Vector3(-2.04,1.94,-.45)
]);
cam.add(new THREE.Mesh(new THREE.TubeGeometry(strapCurve,24,.013,7,false),mat('#51413b')));
const cameraFoot = new THREE.Vector3(-1.75,1.76,-.58);
for (const part of cam.children) part.position.sub(cameraFoot);
cam.position.copy(cameraFoot);
cam.scale.setScalar(.86);

const floor=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.ShadowMaterial({color:'#27242d',opacity:.59}));floor.rotation.x=-Math.PI/2;floor.position.y=sections.platformTop-.002;floor.receiveShadow=true;scene.add(floor);
function resize(){const rect=$('scene').getBoundingClientRect();renderer.setSize(rect.width,rect.height);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix()} window.addEventListener('resize',resize);resize();
let exploring=false,down=null,timer;function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
let computerMode='world',cameraMotion=null,previousView=null;
let objectView=null,coverMotion=null;
const backFromComputer=document.createElement('button');backFromComputer.type='button';backFromComputer.className='computer-back';backFromComputer.textContent='← Back to studio';backFromComputer.hidden=true;document.querySelector('main').appendChild(backFromComputer);
function moveCamera(position,target,done,easing='smooth',duration=850){const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;controls.enabled=false;cameraMotion={start:performance.now(),duration:reduced?0:duration,fromPos:camera.position.clone(),fromTarget:controls.target.clone(),toPos:position.clone(),toTarget:target.clone(),done,easing}}
function focusComputer(){if(computerMode!=='world')return;previousView={position:camera.position.clone(),target:controls.target.clone()};computerMode='moving';const target=new THREE.Vector3(0,2.67,-.851);const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));const distance=Math.max(.72/tan,1.40/(tan*camera.aspect))*1.12;moveCamera(new THREE.Vector3(0,2.67,-.851+distance),target,()=>{computerMode='focused';document.body.classList.add('computer-focused');backFromComputer.hidden=false;toast('Click the album to open my profile')})}
function leaveComputer(){if(computerMode!=='focused'||!previousView)return;computerMode='moving';document.body.classList.remove('computer-focused');backFromComputer.hidden=true;moveCamera(previousView.position,previousView.target,()=>{computerMode='world';controls.enabled=exploring;controls.update()})}
function focusStudioObject(object, action, overhead=false){
  if(cameraMotion || objectView) return;
  objectView={object,position:camera.position.clone(),target:controls.target.clone()};
  const bounds=new THREE.Box3().setFromObject(object);
  const center=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3());
  const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  const direction=new THREE.Vector3(.30,.48,1).normalize();
  const target=center.clone();
  let distance=Math.max(size.length()*.66/tan,size.length()*.64/(tan*camera.aspect));
  if(object===noteBoard){
    target.set(2,2.86,-1.51);
    direction.set(0,.025,1).normalize();
    distance=Math.max(.47/tan,.70/(tan*camera.aspect));
  }
  if(overhead){
    target.copy(folder.localToWorld(new THREE.Vector3(-.38,.073,0)));
    direction.set(0,1,.014).normalize();
    distance=Math.max(1.15,1.06/(tan*camera.aspect));
  }
  moveCamera(target.clone().addScaledVector(direction,distance),target,()=>{
    if(overhead){
      animateCover(Math.PI*.96,action);
      return;
    }
    action();
    if(!document.querySelector('dialog[open]')) {
      backFromComputer.classList.add('object-back');
      backFromComputer.hidden=false;
    }
  });
}
function animateCover(angle,done){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  coverMotion={start:performance.now(),duration:reduced?0:620,from:coverHinge.rotation.z,angle,done};
}
function leaveObjectView(){
  if(!objectView || cameraMotion || coverMotion) return;
  backFromComputer.hidden=true;
  backFromComputer.classList.remove('object-back');
  controls.enabled=false;
  const returnToView=()=>{
    const view=objectView;
    moveCamera(view.position,view.target,()=>{
      objectView=null;
      controls.enabled=exploring;
      controls.update();
    });
  };
  if(coverHinge.rotation.z) animateCover(0,returnToView);
  else returnToView();
}
backFromComputer.addEventListener('click',()=>{
  if(objectView) leaveObjectView();
  else leaveComputer();
});
window.addEventListener('keydown',event=>{
  if(event.key==='Escape' && objectView && !document.querySelector('dialog[open]')) leaveObjectView();
});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&computerMode==='focused'&&!document.querySelector('dialog[open]'))leaveComputer()});
let studioEntering=false;document.addEventListener('enter-studio',()=>{if(studioEntering)return;studioEntering=true;camera.fov=39;camera.updateProjectionMatrix();resize();exploring=true;document.body.classList.add('exploring');$('explore-ui').hidden=false;$('mobile-hint').hidden=false});document.addEventListener('studio-visible',()=>{if(!studioEntering)return;moveCamera(studioCameraPosition,new THREE.Vector3(0,1.25,0),()=>{controls.maxDistance=17;controls.saveState();controls.enabled=true;setTimeout(()=>$('mobile-hint').hidden=true,7000)},'out',1500)});$('reset').addEventListener('click',()=>{if(computerMode==='focused'){leaveComputer();return}if(objectView){leaveObjectView();return}if(computerMode==='moving')return;controls.reset();controls.update()});
const filmDialog=document.createElement('dialog');filmDialog.className='film-dialog';filmDialog.setAttribute('aria-labelledby','film-heading');filmDialog.innerHTML=`<div class="film-panel"><header class="film-header"><div><p class="film-kicker">FILM &amp; MOTION / 影像档案</p><h2 id="film-heading">放映时间</h2><p class="film-intro">挑一张光碟，放进播放器，听一个故事。</p></div><button class="film-close" type="button" aria-label="关闭作品集">×</button></header><div class="retro-theatre"><div class="retro-tv"><div class="tv-top"><span>ZXCEN CINEMA</span><span>PERSONAL ARCHIVE</span></div><div class="tv-screen"><div class="tv-idle"><strong class="tv-pixel-message">好故事，准备放映。</strong><small>SELECT A DISC TO PLAY</small></div><video controls preload="metadata" playsinline aria-label="短片播放器" hidden></video></div><div class="tv-base"><span>STORY<br>PLAYER</span><button class="disc-slot" type="button" aria-label="播放选中的光碟"><span>INSERT DISC</span><i></i></button><button class="tv-knob tv-eject" type="button" aria-label="退出光碟，返回选片" disabled>⏏</button></div></div><div class="disc-heading"><div><span>THE COLLECTION / 影像收藏</span><h3>选一张光碟</h3></div><p>点击光碟，或拖进读碟口 ↗</p></div><div class="disc-shelf"><button class="film-disc disc-pink" type="button" draggable="true" data-film="0"><span class="disc-ring"><b>01</b><small>SHORT FILM</small></span><strong>梵香引</strong><em>获奖作品</em></button><button class="film-disc disc-blue" type="button" draggable="true" data-film="1"><span class="disc-ring"><b>02</b><small>SHORT FILM</small></span><strong>女子当家</strong><em>修改中</em></button></div><div class="film-detail" aria-live="polite"><h3>选择一张光碟开始放映</h3><p>影片开头可能有短暂黑场和声音。</p></div><div class="film-certificates" hidden><a href="assets/films/award-national.jpg" target="_blank" rel="noopener">全国总决赛二等奖证书 ↗</a><a href="assets/films/award-sichuan.jpg" target="_blank" rel="noopener">四川赛区一等奖证书 ↗</a></div></div></div>`;document.body.appendChild(filmDialog);
const idleMessage = filmDialog.querySelector('.tv-pixel-message');
const pixelTitle = document.createElement('canvas');
pixelTitle.width = 216;
pixelTitle.height = 27;
pixelTitle.setAttribute('aria-hidden', 'true');
const pixelInk = pixelTitle.getContext('2d');
if (pixelInk) {
  pixelInk.font = 'normal 20px "Microsoft YaHei", sans-serif';
  pixelInk.textAlign = 'center';
  pixelInk.textBaseline = 'middle';
  pixelInk.fillStyle = '#f0eadc';
  pixelInk.fillText(idleMessage.textContent, 108, 14);
  const pixels = pixelInk.getImageData(0, 0, pixelTitle.width, pixelTitle.height);
  for (let alpha = 3; alpha < pixels.data.length; alpha += 4) {
    pixels.data[alpha] = pixels.data[alpha] >= 125 ? 255 : 0;
  }
  pixelInk.putImageData(pixels, 0, 0);
  idleMessage.classList.add('has-pixel-title');
  idleMessage.appendChild(pixelTitle);
}

const filmPlayer=filmDialog.querySelector('video');const filmVideos=[filmPlayer];const films=[{title:'梵香引',src:'assets/films/fanxiangyin.mp4',description:'影片从藏香制作技艺切入，记录传承人的坚守与热爱，以及藏香背后的人文情感和民族信仰。获中国好创意全国总决赛文化遗产类二等奖、2026 年四川省大学生数字艺术设计大赛四川赛区一等奖。'},{title:'蝴蝶',src:'assets/films/butterfly.mp4',description:'影像实验'},{title:'实验性打斗',src:'assets/films/fight.mp4',description:'AI 影像 · 动作实验'},{title:'情景 01',src:'assets/films/scene1.mp4',description:'AI 影像 · 剧情演绎'},{title:'情景 02',src:'assets/films/scene2.mp4',description:'AI 影像 · 剧情演绎'},{title:'情景 03',src:'assets/films/scene3.mp4',description:'AI 影像 · 剧情演绎'},{title:'千年聊斋',src:'assets/films/liaozhai.mp4',description:'AI 影像 · 《聊斋志异》题材创作'},{title:'女子当家',src:'assets/films/nvzidangjia.mp4',description:'影片跟随一位白手起家的藏绣传承人，讲述她的创业历程，以及她如何通过藏绣带动当地女性就业、助力家庭发展。影片仍在修改中，尚未投奖。'},{title:'老大走伤悲',src:'assets/films/laoda.mp4',description:'AI 影像 · 剧情演绎'}];filmDialog.querySelector('.disc-shelf').innerHTML=films.map((film,i)=>'<button class="film-disc catalog-disc case-'+i+'" type="button" draggable="true" data-film="'+i+'" aria-label="放映'+film.title+'"><span class="disc-face" aria-hidden="true"></span><span class="disc-title">'+film.title+'</span></button>').join('');let selectedFilm=0;function selectFilm(index){selectedFilm=index;filmDialog.classList.add("disc-loaded");filmDialog.querySelector(".tv-eject").disabled=false;filmDialog.querySelector(".retro-tv").scrollIntoView({block:"nearest"});const film=films[index];filmDialog.querySelectorAll('.film-disc').forEach((disc,i)=>disc.classList.toggle('active',i===index));filmDialog.querySelector('.tv-idle').hidden=true;filmPlayer.hidden=false;filmPlayer.src=film.src;filmPlayer.load();filmDialog.querySelector('.film-detail').innerHTML='<h3>'+film.title+'</h3><p>'+film.description+'</p><p>点击播放器播放；影片开头有一段黑场和声音。</p>';filmDialog.querySelector('.film-certificates').hidden=index!==0;}
function insertDisc(disc){const index=Number(disc.dataset.film);if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){selectFilm(index);return}const face=disc.querySelector('.disc-face');
const from=face.getBoundingClientRect();
const to=filmDialog.querySelector('.disc-slot i').getBoundingClientRect();
const clone=face.cloneNode(true);
clone.classList.add('disc-in-flight','case-'+index);Object.assign(clone.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'});filmDialog.appendChild(clone);requestAnimationFrame(()=>requestAnimationFrame(()=>{clone.style.transform='translate('+(to.left+to.width/2-from.left-from.width/2)+'px,'+(to.top+to.height/2-from.top-from.height/2)+'px) perspective(250px) rotateX(85deg) scale(.25)';clone.style.opacity='0'}));setTimeout(()=>{clone.remove();if(filmDialog.open)selectFilm(index)},650)}filmDialog.querySelectorAll('.film-disc').forEach(disc=>{disc.addEventListener('click',()=>insertDisc(disc));disc.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',disc.dataset.film))});const ejectDisc=()=>{
  filmPlayer.pause();
  filmPlayer.hidden=true;
  filmPlayer.removeAttribute('src');
  filmPlayer.load();
  filmDialog.classList.remove('disc-loaded');
  filmDialog.querySelector('.tv-idle').hidden=false;
  filmDialog.querySelector('.tv-eject').disabled=true;
  filmDialog.querySelector('.film-disc.active')?.classList.remove('active');
  filmDialog.querySelector('.film-detail h3').textContent='选择一张光碟开始放映';
  filmDialog.querySelectorAll('.film-detail p').forEach(p=>p.remove());
  filmDialog.querySelector('.film-certificates').hidden=true;
};
filmDialog.querySelector('.tv-eject').addEventListener('click',ejectDisc);
filmDialog.addEventListener('close',ejectDisc);
const slot=filmDialog.querySelector('.disc-slot');slot.addEventListener('click',()=>selectFilm(selectedFilm));slot.addEventListener('dragover',e=>e.preventDefault());slot.addEventListener('drop',e=>{e.preventDefault();const index=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(index)&&index>=0&&index<films.length)insertDisc(filmDialog.querySelectorAll('.film-disc')[index])});filmDialog.querySelector('.film-close').addEventListener('click',()=>filmDialog.close());filmDialog.addEventListener('close',()=>{filmPlayer.pause();controls.enabled=exploring;renderer.domElement.focus()});
function openFilms(){controls.enabled=false;filmDialog.showModal();filmDialog.querySelector('.film-close').focus()}
const profileDialog=document.createElement('dialog');profileDialog.className='film-dialog profile-dialog';profileDialog.setAttribute('aria-labelledby','profile-heading');
const profilePhotos = [
  [
    "01.png",
    "嘻嘻，看我今天穿了一件红色的格子上衣，我好喜欢！"
  ],
  [
    "02.jpg",
    "感觉戴上帽子傻傻的。"
  ],
  [
    "03.jpg",
    "哇啊啊，我竟然有机会站在饺子曾经站的地方上台做分享！"
  ],
  [
    "05.jpg",
    "红发小魔女来喽～万圣节限定穿搭！"
  ],
  [
    "06.jpg",
    "这里标记一个第一次看到日照金山的岑～"
  ],
  [
    "07.jpg",
    "呆呆的。"
  ],
  [
    "08.jpg",
    "感觉我很高质呀，嘿嘿嘿。"
  ],
  [
    "09.png",
    "第一次穿旗袍！（手里拿的是爸爸摘的葫芦）"
  ],
  [
    "10.jpg",
    "高智阿岑面试中（已通过版）"
  ],
  [
    "11.jpg",
    "跨年创业摆摊中！"
  ],
  [
    "12.jpg",
    "在风沙中感受自由"
  ]
];
profileDialog.innerHTML=`<div class="film-panel"><header class="film-header"><div><p class="film-kicker">A LITTLE MORE ABOUT ME</p><h2 id="profile-heading" aria-label="欢迎来到我的办公室！我是章昕岑"><img class="profile-welcome-art" src="assets/profile/welcome-title-art.png" alt="" /></h2><p class="film-intro">AI 动画 · 内容运营 · 影像剪辑</p></div><button class="film-close" type="button" aria-label="关闭个人介绍">×</button></header><div class="profile-cover"><div class="profile-cover-type" aria-hidden="true">CREATE<br><span>YOUR STORY.</span></div><div class="profile-cover-photo"><img src="assets/profile/05.jpg" alt="章昕岑的红发造型"></div><div class="profile-cover-caption">ZXCEN / PERSONAL STUDIO <span>✳ KEEP CURIOUS</span></div></div><section class="profile-story"><p class="profile-lead">喜欢红头发、爱笑也爱搞怪的 ENFJ，正在用镜头和好奇心，收集这个世界的故事。</p><p>我在西南财经大学学习数字媒体艺术。在 Wuhu 动画公司实习时，我独立制作 AI 动画教程，从编导、生成 AI 口播到剪辑成片，也参与 AI 动画与 IP 运营。我喜欢琢磨怎么把复杂的操作讲得好懂，让观众跟着画面就能试起来。</p><p>我也喜欢用影像记录传统文化。参与拍摄藏族非遗传承系列内容时，我和伙伴们把镜头对准藏香、藏绣技艺和传承人的日常。我也尝试用 AI 动画呈现传统文化题材，看看熟悉的故事能在新的画面里长成什么样。</p><p>离开剪辑台，我喜欢爬山、去户外透气，也曾用三天穿越 52 公里的腾格里沙漠！我喜欢认识新朋友，认真听故事，也愿意带着一点不按套路出牌的快乐，和大家一起把想法变成作品。</p><div class="profile-tags"><span>ENFJ</span><span>AI 动画 &amp; 剪辑</span><span>爬山 &amp; 徒步</span><span>红发爱好者</span></div></section><section class="profile-resume"><div><p class="film-kicker">EDUCATION &amp; EXPERIENCE</p><h3>我的创作与经历</h3></div><div class="profile-facts"><p><strong>教育</strong>西南财经大学 · 数字媒体艺术专业 · 本科在读</p><p><strong>影像</strong>以 AI 动画与教程剪辑为主要创作方向，也参与拍摄藏族非遗传承系列内容，记录传统技艺与传承人的故事。</p><p><strong>实践</strong>在 Wuhu 动画公司参与 AI 动画与 IP 运营，独立完成多支教程的编导、AI 口播生成与后期剪辑。也做过公众号内容和宣传视觉。</p><p><strong>工具</strong>PS、AI、AE、PR、Maya，以及即梦、Midjourney 等 AI 创作工具。</p></div></section><section class="profile-moments"><p class="film-kicker">LITTLE MOMENTS</p><h3>镜头里的我</h3><div class="profile-gallery" aria-label="个人照片集"><div class="moments-stage"><img class="moments-main" src="assets/profile/${profilePhotos[0][0]}" alt="${profilePhotos[0][1]}"><div class="moments-caption"><span class="moments-title">${profilePhotos[0][1]}</span><span class="moments-count" aria-live="polite">01 / ${String(profilePhotos.length).padStart(2,'0')}</span></div></div><div class="moments-controls"><button type="button" class="moments-prev" aria-label="上一张照片">←</button><span>生活的不同切片</span><button type="button" class="moments-next" aria-label="下一张照片">→</button></div><div class="moments-thumbnails">${profilePhotos.map(([file,alt],i)=>`<button type="button" class="moments-thumb${i===0?' active':''}" aria-label="查看${alt}" aria-pressed="${i===0}"><img src="assets/profile/${file}" alt="" loading="lazy"></button>`).join('')}</div></div></section></div>`;
document.body.appendChild(profileDialog);let profileTrigger=null;profileDialog.querySelector('.film-close').addEventListener('click',()=>profileDialog.close());profileDialog.addEventListener('close',()=>{controls.enabled=exploring&&computerMode==='world';if(profileTrigger)profileTrigger.focus()});
let activeMoment=0;const momentImage=profileDialog.querySelector('.moments-main'),momentTitle=profileDialog.querySelector('.moments-title'),momentCount=profileDialog.querySelector('.moments-count'),momentThumbs=[...profileDialog.querySelectorAll('.moments-thumb')];
function showMoment(index){activeMoment=(index+profilePhotos.length)%profilePhotos.length;const [file,alt]=profilePhotos[activeMoment];momentImage.src=`assets/profile/${file}`;momentImage.alt=alt;momentTitle.textContent=alt;momentCount.textContent=`${String(activeMoment+1).padStart(2,'0')} / ${String(profilePhotos.length).padStart(2,'0')}`;momentThumbs.forEach((button,i)=>{button.classList.toggle('active',i===activeMoment);button.setAttribute('aria-pressed',String(i===activeMoment))});momentThumbs[activeMoment].scrollIntoView({block:'nearest',inline:'nearest'})}
profileDialog.querySelector('.moments-prev').addEventListener('click',()=>showMoment(activeMoment-1));profileDialog.querySelector('.moments-next').addEventListener('click',()=>showMoment(activeMoment+1));momentThumbs.forEach((button,i)=>button.addEventListener('click',()=>showMoment(i)));
function openProfile(){profileTrigger=document.activeElement;controls.enabled=false;profileDialog.showModal();profileDialog.querySelector('.film-close').focus()}
const designDialog=document.createElement('dialog');designDialog.className='film-dialog design-dialog';designDialog.setAttribute('aria-labelledby','design-heading');const designProjects=[{id:'design-zhu',title:'朱方印色',type:'文创设计 / CULTURAL DESIGN',intro:'以朱仙镇木版年画为灵感，探索传统纹样与当代文创的结合。',images:[['zhu-overview.jpg','项目总览'],['zhu-1.png','设计说明与创作过程'],['zhu-2.png','配色、纹样与邮票设计'],['zhu-3.png','门神立绘与文创产品'],['zhu-4.png','海报场景展示']]},{id:'design-recruitment',title:'招募与课程视觉',type:'校园视觉 / CAMPUS DESIGN',intro:'围绕校园招募与学习服务场景，完成活动海报、课程宣传与招募视觉表达。',images:[['campus-ambassador.png','校园大使招募'],['math-review.png','高数期末复习课程'],['graduate-recruitment.png','保研导师招募']]},{id:'design-citi',title:'花旗杯',type:'网页设计 / WEB DESIGN',intro:'数模赛项目的网页与视觉设计展示。',images:[['citi-home.jpg','项目首页设计'],['citi-dashboard.jpg','风险预警仪表盘'],['citi-plan.png','商业计划书封面']]}];designDialog.innerHTML=`<div class="film-panel design-panel"><header class="film-header"><div><p class="film-kicker">VISUAL DESIGN / 视觉作品</p><h2 id="design-heading">设计作品集</h2><p class="film-intro">从传统色彩到数字界面，打开我的设计画布。</p></div><button class="film-close" type="button" aria-label="关闭设计作品集">×</button></header><nav class="design-nav" aria-label="项目导航"><a href="#design-zhu">01 朱方印色 ↗</a><a href="#design-recruitment">02 招募与课程视觉 ↗</a><a href="#design-citi">03 花旗杯 ↗</a></nav>${designProjects.map((project,i)=>`<section class="design-project" id="${project.id}"><div class="design-heading"><div><p class="film-kicker">0${i+1} / ${project.type}</p><h3>${project.title}</h3><p>${project.intro}</p></div><span>${String(project.images.length).padStart(2,'0')} IMAGES</span></div><div class="design-gallery">${project.images.map(([file,label],index)=>`<a class="design-image ${index===0?'design-image-lead':''}" href="assets/design/${file}" target="_blank" rel="noopener" aria-label="放大查看：${project.title} · ${label}"><img src="assets/design/${file}" alt="${project.title}：${label}" loading="lazy"><span>${label} <b>↗</b></span></a>`).join('')}</div></section>`).join('')}</div>`;document.body.appendChild(designDialog);let designTrigger=null;function openDesign(){designTrigger=document.activeElement;controls.enabled=false;designDialog.showModal();designDialog.querySelector('.film-close').focus()}designDialog.querySelector('.film-close').addEventListener('click',()=>designDialog.close());designDialog.addEventListener('close',()=>{controls.enabled=exploring&&computerMode==='world';if(designTrigger)designTrigger.focus()});
const headphonesAudio=new Audio('assets/profile/headphones-audio.mp3');headphonesAudio.preload='none';headphonesAudio.addEventListener('ended',()=>toast('Audio ended · Click the headphones to replay'));headphonesAudio.addEventListener('error',()=>toast('Audio unavailable. Try again shortly.'));function toggleHeadphones(){if(headphonesAudio.paused){headphonesAudio.play().then(()=>toast('Playing · Click the headphones to pause')).catch(()=>toast('Playback failed. Click the headphones to retry.'))}else{headphonesAudio.pause();toast('Paused · Click the headphones to resume')}}
renderer.domElement.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0) down={x:e.clientX,y:e.clientY,id:e.pointerId}});renderer.domElement.addEventListener('pointerup',e=>{if(!exploring||!down||down.id!==e.pointerId)return;const click=isClick(down.x,down.y,e.clientX,e.clientY);down=null;if(!click||cameraMotion||coverMotion||computerMode==='moving')return;const rect=renderer.domElement.getBoundingClientRect(),p=new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),ray=createSceneRaycaster(THREE);ray.setFromCamera(p,camera);const hits=ray.intersectObjects(objects,true);if(computerMode==='focused'){const hit=hits.find(h=>h.object===screen);if(hit?.uv&&hit.uv.x>=.84&&hit.uv.y>=.55)openProfile();return}if(hits.length){let obj=hits[0].object;while(obj&&!obj.userData.name)obj=obj.parent;if(obj){const name=obj.userData.name;
if(objectView){
  if(name==='耳机' && objectView.object===obj) toggleHeadphones();
  return;
}
if(name==='电脑'){focusComputer();return}
const action={
  '相机':()=>toast('No memory card. Try the CD player!'),
  'CD播放器':openFilms,
  '耳机':toggleHeadphones,
  '数位板':openDesign,
  '文件夹与眼动实验':openNotebook
}[name] || (()=>{});
focusStudioObject(obj,action,name==='文件夹与眼动实验');}}});renderer.domElement.addEventListener('pointercancel',()=>down=null);
// Dreamlike colored-pencil finish: deterministic paper grain over the 3D canvas only.
const pigment=document.createElement('canvas');pigment.width=192;pigment.height=192;const pc=pigment.getContext('2d');const pixels=pc.createImageData(192,192);let seed=74291;for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const v=(seed>>>24);pixels.data[i]=113;pixels.data[i+1]=91;pixels.data[i+2]=116;pixels.data[i+3]=v<95?Math.floor((95-v)*.30):0;}pc.putImageData(pixels,0,0);const paperVeil=document.createElement('div');paperVeil.className='paper-veil';paperVeil.style.backgroundImage=`url(${pigment.toDataURL()})`;$('scene').appendChild(paperVeil);const tinted=new Set();scene.traverse(o=>{if(!o.isMesh||!o.material)return;for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(tinted.has(m)||!m.color||m.transparent||m.map||m.isShadowMaterial)continue;tinted.add(m);const l=m.color.r*.2126+m.color.g*.7152+m.color.b*.0722;const tone=new THREE.Color(l<.18?'#434247':l<.48?'#a19c98':'#e7e5e1');m.color.lerp(tone,l<.18?.32:.20);if('roughness'in m&&!m.clearcoat)m.roughness=Math.max(m.roughness,.8);}});
// Keep the subtle pointer glow, without a blurred canvas or duplicate sharp lens.
const glowSize=320,focusGlow=document.createElement('div');
focusGlow.className='focus-glow';focusGlow.setAttribute('aria-hidden','true');$('scene').appendChild(focusGlow);
renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const rect=renderer.domElement.getBoundingClientRect();focusGlow.style.left=`${e.clientX-rect.left-glowSize/2}px`;focusGlow.style.top=`${e.clientY-rect.top-glowSize/2}px`;focusGlow.classList.add('visible')});
renderer.domElement.addEventListener('pointerleave',()=>focusGlow.classList.remove('visible'));
function animate(){requestAnimationFrame(animate);
if(coverMotion){
  const motion=coverMotion;
  const t=motion.duration?Math.min(1,(performance.now()-motion.start)/motion.duration):1;
  coverHinge.rotation.z=THREE.MathUtils.lerp(motion.from,motion.angle,t*t*(3-2*t));
  if(t===1){coverMotion=null;motion.done()}
}if(cameraMotion){const m=cameraMotion,t=m.duration?Math.min(1,(performance.now()-m.start)/m.duration):1,e=m.easing==='out'?1-Math.pow(1-t,3):t*t*(3-2*t);camera.position.lerpVectors(m.fromPos,m.toPos,e);controls.target.lerpVectors(m.fromTarget,m.toTarget,e);camera.lookAt(controls.target);if(t===1){cameraMotion=null;m.done()}}else if(controls.enabled){controls.update()}renderer.render(scene,camera)}animate();

















const notebookPosterTitles = ['校园大使招募','高数期末复习','保研导师招募','CMC 数学竞赛讲座','暑期招聘','西财校友分享','升学合伙人招募'];
const notebookPosterMarkup = notebookPosterTitles.map((title,index) => {
  const file = 'assets/notebook/poster-' + (index+1) + (index===5 ? '.jpg' : '.png');
  return '<a class="design-image notebook-poster" href="'+file+'" target="_blank" rel="noopener"><img loading="lazy" src="'+file+'" alt="'+title+'"><span>'+title+' ↗</span></a>';
}).join('');
const notebookDialog=document.createElement('dialog');
notebookDialog.className='film-dialog design-dialog notebook-dialog';
notebookDialog.lang='zh-CN';
notebookDialog.setAttribute('aria-labelledby','notebook-heading');
notebookDialog.innerHTML=`
<div class="film-panel notebook-panel">
  <header class="film-header notebook-header">
    <div><p class="film-kicker">PROJECT NOTEBOOK / 项目档案</p><h2 id="notebook-heading">项目经历</h2><p class="film-intro">研究、AI影像、文化设计与校园实践</p></div>
    <button class="film-close" type="button" aria-label="关闭项目本">×</button>
  </header>
  <section class="notebook-entry">
    <div class="notebook-entry-heading"><p class="film-kicker">01 / RESEARCH</p><h3>社交媒体女性身体焦虑与社会比较研究</h3><p class="notebook-subtitle">眼动仪实验 · 项目统筹与实验执行</p></div>
    <div class="notebook-entry-content">
      <div class="notebook-copy">
        <article class="notebook-detail"><h4>研究问题</h4><p>聚焦当代女性观看社交媒体身体图像时的社会比较现象，考察不同身体理想内容如何影响观看者的注意分配、自我比较与身体感受。</p></article>
        <article class="notebook-detail"><h4>实验设计与执行</h4><p>负责实验方案与实施流程，独立招募 100 名被试并完成全部实验数据采集；承担被试沟通、现场流程说明、眼动仪操作引导及配套数据记录，确保实验环节按统一规范推进。</p></article>
        <article class="notebook-detail"><h4>VibeCoding 辅助工具</h4><p>运用 VibeCoding 开发两款实验辅助小程序，支持数据筛选与 AOI 绘图检查，并自动识别不规范操作、提供纠正提示，优化实验流程与数据质量。</p></article>
        <article class="notebook-detail"><h4>项目推进</h4><p>从研究问题梳理、方案设计到现场实施、数据质量检查，推动实验完整落地，形成从研究执行到数据整理的工作闭环，为后续分析与成果整理打下基础。</p></article>
      </div>
      <div class="design-gallery notebook-posters notebook-media"><a class="design-image" href="assets/notebook/eye-aoi.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/eye-aoi.jpg" alt="兴趣区（AOI）划分示意"><span>兴趣区（AOI）划分示意 ↗</span></a><a class="design-image" href="assets/notebook/eye-recruitment.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/eye-recruitment.jpg" alt="被试招募海报"><span>被试招募海报 ↗</span></a><a class="design-image" href="assets/notebook/eye-schedule.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/eye-schedule.jpg" alt="实验排期与通知（已脱敏）"><span>实验排期与通知（已脱敏） ↗</span></a></div>
    </div>
  </section>
  <section class="notebook-entry">
    <div class="notebook-entry-heading"><p class="film-kicker">02 / AI ANIMATION</p><h3>AI 动画教程</h3><p class="notebook-subtitle">Wuhu 动画公司实习</p></div>
    <div class="notebook-entry-content">
      <div class="notebook-copy">
        <article class="notebook-detail"><h4>内容策划与制作</h4><p>实习期间，我独立负责多支 AI 动画教程的编导、AI 口播生成与后期剪辑。根据教程主题拆解操作步骤，组织讲解顺序与画面脚本，再将口播、演示画面和字幕节奏整合成片，让工具流程和生成效果更清楚易懂。</p></article>
        <article class="notebook-detail"><h4>作品说明</h4><p>下方选取深度视频、Seedance 2.5、全模态模型和表现力教程作为代表样片；实习期间完成的教程剪辑不止这些。</p></article>
      </div>
      <div class="notebook-videos notebook-media"><article><h4>深度视频</h4><video controls playsinline preload="none" aria-label="深度视频" poster="assets/notebook/depth.png" src="assets/notebook/depth.mp4"></video></article><article><h4>Seedance 2.5</h4><video controls playsinline preload="none" aria-label="Seedance 2.5" poster="assets/notebook/seedance.png" src="assets/notebook/seedance.mp4"></video></article><article><h4>全模态模型</h4><video controls playsinline preload="none" aria-label="全模态模型" poster="assets/notebook/multimodal.png" src="assets/notebook/multimodal.mp4"></video></article><article><h4>表现力</h4><video controls playsinline preload="none" aria-label="表现力" src="assets/notebook/expression.mp4"></video></article></div>
    </div>
  </section>
  <section class="notebook-entry">
    <div class="notebook-entry-heading"><p class="film-kicker">03 / CULTURAL DESIGN</p><h3>朱方印色</h3><p class="notebook-subtitle">朱仙镇木版年画非遗文创</p></div>
    <div class="notebook-entry-content">
      <div class="notebook-copy">
        <article class="notebook-detail"><h4>田野调研</h4><p>随朱仙凝风实践队赴河南开封朱仙镇，参与走访木版年画博物馆、访谈手艺人并观察工坊制作，了解木版雕刻、套色印制、年画纹样寓意与当地传承现状；团队也开展了家风主题进校园宣讲。</p></article>
        <article class="notebook-detail"><h4>视觉转译</h4><p>参与将调研所得转化为当代文创视觉：从门神、生肖和如意云纹中提炼图形元素，保留木刻线条的质感，以苏木紫为主色并搭配橙色、青绿色，再延展至邮票、首日封、台历、帆布袋与包装构想。</p></article>
        <article class="notebook-detail"><h4>项目成果</h4><p>《朱方印色》获蓝桥杯视觉艺术设计赛文创设计（非命题）四川赛区二等奖；朱仙凝风实践队收到共青团开封市祥符区委员会表扬信。</p></article>
      </div>
      <h4 class="notebook-media-title">设计展板</h4><div class="design-gallery notebook-posters notebook-media"><a class="design-image" href="assets/design/zhu-overview.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/design/zhu-overview.jpg" alt="项目总览"><span>项目总览 ↗</span></a><a class="design-image" href="assets/design/zhu-1.png" target="_blank" rel="noopener"><img loading="lazy" src="assets/design/zhu-1.png" alt="设计思路与图形提取"><span>设计思路与图形提取 ↗</span></a><a class="design-image" href="assets/design/zhu-2.png" target="_blank" rel="noopener"><img loading="lazy" src="assets/design/zhu-2.png" alt="配色、纹样与邮票"><span>配色、纹样与邮票 ↗</span></a><a class="design-image" href="assets/design/zhu-3.png" target="_blank" rel="noopener"><img loading="lazy" src="assets/design/zhu-3.png" alt="门神立绘、文创与包装"><span>门神立绘、文创与包装 ↗</span></a><a class="design-image" href="assets/design/zhu-4.png" target="_blank" rel="noopener"><img loading="lazy" src="assets/design/zhu-4.png" alt="公共空间海报应用示意"><span>公共空间海报应用示意 ↗</span></a></div>
      <h4 class="notebook-media-title">走访与交流</h4><div class="design-gallery notebook-posters notebook-media"><a class="design-image" href="assets/notebook/zhu-school.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/zhu-school.jpg" alt="开封市祥符区第二实验中学走访"><span>开封市祥符区第二实验中学走访 ↗</span></a><a class="design-image" href="assets/notebook/zhu-temple.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/zhu-temple.jpg" alt="朱仙镇岳庙走访"><span>朱仙镇岳庙走访 ↗</span></a><a class="design-image" href="assets/notebook/zhu-interview.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/zhu-interview.jpg" alt="与年画手艺人交流"><span>与年画手艺人交流 ↗</span></a><a class="design-image" href="assets/notebook/zhu-workshop.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/zhu-workshop.jpg" alt="观察木版年画制作"><span>观察木版年画制作 ↗</span></a></div>
      <h4 class="notebook-media-title">获奖与表扬</h4><div class="design-gallery notebook-posters notebook-media"><a class="design-image" href="assets/notebook/zhu-award.jpg" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/zhu-award.jpg" alt="蓝桥杯四川赛区二等奖证书"><span>蓝桥杯四川赛区二等奖证书 ↗</span></a><a class="design-image" href="assets/notebook/zhu-letter.png" target="_blank" rel="noopener"><img loading="lazy" src="assets/notebook/zhu-letter.png" alt="朱仙凝风实践队表扬信"><span>朱仙凝风实践队表扬信 ↗</span></a></div>
    </div>
  </section>
  <section class="notebook-entry">
    <div class="notebook-entry-heading"><p class="film-kicker">04 / CONTENT &amp; VISUALS</p><h3>企业内容与视觉运营</h3><p class="notebook-subtitle">广州隧穿经纬科技有限公司</p></div>
    <div class="notebook-entry-content">
      <div class="notebook-copy">
        <article class="notebook-detail"><h4>内容策划</h4><p>围绕公众号日常传播与校园活动推广，撰写公众号文章。根据讲座、学习活动和招募主题梳理受众关心的信息，组织文章结构，清晰呈现活动内容、参与对象与报名方式。</p></article>
        <article class="notebook-detail"><h4>视觉运营</h4><p>配合内容制作活动宣传海报，围绕主题确定视觉重点与版面层级，将时间、地点和参与入口安排在醒目位置，让线上传播素材兼顾识别度和信息可读性。</p></article>
        <article class="notebook-detail"><h4>作品展示</h4><p>下方呈现校园招募、学习活动与讲座宣传等不同场景的代表设计，展示从信息梳理到图文落地的内容与视觉协作过程。</p></article>
      </div>
      <div class="design-gallery notebook-posters notebook-media">${notebookPosterMarkup}</div>
    </div>
  </section>
  <section class="notebook-entry">
    <div class="notebook-entry-heading"><p class="film-kicker">05 / CAMPUS LEADERSHIP &amp; PROGRAMS</p><h3>在校组织与活动项目</h3><p class="notebook-subtitle">西南财经大学 · 组织联络与项目执行</p></div>
    <div class="notebook-entry-content">
      <div class="notebook-copy">
        <article class="notebook-detail"><h4>党建指导站联络</h4><p>担任西南财经大学柳林校区党建指导站联络人，负责学院本科生、研究生党建工作的沟通协调与组织联络，做好工作信息传达、需求反馈和事务衔接，协助保持学院师生与指导站之间的协作顺畅。</p></article>
        <article class="notebook-detail"><h4>教育研究部管理</h4><p>担任大学生创新创业俱乐部教育研究部部长，负责大学生创新创业项目管理与鲲鹏班课程策划，围绕项目推进和课程安排统筹部门工作，将策划事项落实到具体执行环节。</p></article>
        <article class="notebook-detail"><h4>“路演慧说话”系列活动</h4><p>策划并组织系列活动，负责活动主题与流程安排、前期宣传及现场主持，串联筹备和活动执行各环节，积累了面向校园受众开展项目交流活动的实践经验。</p></article>
        <article class="notebook-detail"><h4>创业圆桌派合作执行</h4><p>参与俱乐部与温江区人社局合作的创业圆桌派，承担嘉宾对接、活动组织与现场执行，配合推进合作沟通和活动落地，锻炼跨团队协作与现场统筹能力。</p></article>
      </div>
    </div>
  </section>
</div>`;
document.body.appendChild(notebookDialog);
function openNotebook(){
  controls.enabled=false;
  notebookDialog.showModal();
}
notebookDialog.querySelector('.film-close').addEventListener('click',()=>notebookDialog.close());
notebookDialog.addEventListener('close',()=>{
  notebookDialog.querySelectorAll('video').forEach(video=>video.pause());
  controls.enabled=exploring&&computerMode==='world';
  renderer.domElement.focus();
});

for(const dialog of [notebookDialog,filmDialog,designDialog]){
  dialog.addEventListener('close',leaveObjectView);
}
