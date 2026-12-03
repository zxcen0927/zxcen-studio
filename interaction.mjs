export function isClick(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1) <= 6; }
export function createSceneRaycaster(THREE){const ray=new THREE.Raycaster();ray.params.Line.threshold=.015;return ray;}
