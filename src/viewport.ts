// Keep game coordinates in the same landscape reference frame as the canvases.
let rotated=false;
export function setRotation(enabled:boolean){rotated=enabled}
export const gameX=(e:MouseEvent)=>rotated?e.clientY:e.clientX;
export const gameY=(e:MouseEvent)=>rotated?window.innerWidth-e.clientX:e.clientY;
export function gameRect(el:Element){
  const b=el.getBoundingClientRect();
  return rotated?new DOMRect(b.top,window.innerWidth-b.right,b.height,b.width):b;
}
