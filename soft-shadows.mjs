// One directional shadow map; blocker-search estimates separation and filter radius.
// On small screens the caller uses Three.js PCF soft shadows instead.
export function enableContactHardening(THREE){
 const chunk=THREE.ShaderChunk.shadowmap_pars_fragment;
 const begin=chunk.indexOf('#if defined( SHADOWMAP_TYPE_PCF )',chunk.indexOf('float getShadow('));
 const end=chunk.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',begin);
 if(begin<0||end<0)throw new Error('Unsupported Three.js shadow shader');
 const branch=`#if defined( SHADOWMAP_TYPE_PCF )
   vec2 texel = vec2(1.0) / shadowMapSize;
   vec2 taps[16];
   taps[0]=vec2(-.942,-.399);taps[1]=vec2(.946,-.769);taps[2]=vec2(-.094,-.929);taps[3]=vec2(.345,.294);
   taps[4]=vec2(-.916,.458);taps[5]=vec2(-.815,-.879);taps[6]=vec2(-.382,.277);taps[7]=vec2(.975,.756);
   taps[8]=vec2(.443,-.975);taps[9]=vec2(.537,-.474);taps[10]=vec2(-.265,-.419);taps[11]=vec2(.792,.191);
   taps[12]=vec2(-.242,.998);taps[13]=vec2(-.814,.914);taps[14]=vec2(.2,.786);taps[15]=vec2(.143,-.142);
   float blockers=0.0;float depthSum=0.0;
   for(int i=0;i<16;i++){float depth=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+taps[i]*texel*9.0));if(depth<shadowCoord.z-0.00035){depthSum+=depth;blockers+=1.0;}}
   if(blockers>0.0){float separation=max(0.0,shadowCoord.z-depthSum/blockers);float radius=clamp(1.0+separation*180.0,1.0,7.0);float visibility=0.0;float weights=0.0;for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){float w=1.0/(1.0+float(x*x+y*y)*.16);visibility+=w*texture2DCompare(shadowMap,shadowCoord.xy+vec2(float(x),float(y))*texel*radius/3.0,shadowCoord.z);weights+=w;}shadow=visibility/weights;}else{shadow=1.0;}
  `;
 THREE.ShaderChunk.shadowmap_pars_fragment=chunk.slice(0,begin)+branch+chunk.slice(end);
}


