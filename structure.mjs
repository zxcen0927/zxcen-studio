// Chair-local axes: +z is rear, -z faces the desk; pivot sits at the rear of the seat.
export function chairShape(){return {recline:12*Math.PI/180,backHeight:.97,halfThickness:.09,pivotY:1.13,pivotZ:1.91};}
export function scarfProfile(s){const r=s.halfThickness+.026,center=s.backHeight-.057;const p=[{y:.67,z:-r},{y:center,z:-r}];for(let i=1;i<=12;i++){const a=Math.PI*i/12;p.push({y:center+.075*Math.sin(a),z:-r*Math.cos(a)})}const detach=.70;for(const y of [detach,.37,.10])p.push({y,z:r+Math.tan(s.recline)*(detach-y)});return p;}
export function plantBranches(){return {stems:[{x:-.075,z:.015,height:.69,leanX:-.08,leanZ:.01},{x:.055,z:.025,height:.79,leanX:.06,leanZ:.02},{x:.015,z:-.075,height:.61,leanX:.01,leanZ:-.07}],leaves:[{stem:0,t:.42,angle:3.1},{stem:0,t:.69,angle:4.4},{stem:0,t:.91,angle:2.6},{stem:1,t:.38,angle:.25},{stem:1,t:.66,angle:1.5},{stem:1,t:.92,angle:.55},{stem:2,t:.38,angle:5.4},{stem:2,t:.66,angle:3.7},{stem:2,t:.90,angle:5.8}]};}



