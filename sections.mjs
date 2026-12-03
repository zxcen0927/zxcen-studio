export function sectionDimensions(){return {platformTop:.11,platformThickness:.08,tableTop:1.765,tableThickness:.12,wallThickness:.035,keyboardRear:1.855,keyboardFront:1.835};}
export function monitorDepth(x,y){const a=Math.max(0,1-x*x),b=Math.max(0,1-y*y);return .035+.078*a*a*b*b;}
