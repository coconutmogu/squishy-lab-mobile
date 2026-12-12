export interface CanvasRect {left:number;top:number;width:number;height:number}
export interface ScreenPoint {clientX:number;clientY:number}
/** Pose points are already mirrored exactly once. Contain-fit preserves the uncropped video aspect. */
export function videoToCanvas(x:number,y:number,aspect:number,rect:CanvasRect):ScreenPoint {
 const ratio=Number.isFinite(aspect)&&aspect>0?aspect:4/3,width=Math.min(rect.width,rect.height*ratio),height=width/ratio;
 return {clientX:rect.left+(rect.width-width)/2+x*width,clientY:rect.top+(rect.height-height)/2+y*height};
}
