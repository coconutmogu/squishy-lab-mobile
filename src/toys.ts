import {appUrl} from './urls';
export const toys={lychee:{name:'荔枝',url:appUrl('models/runtime/lychee.glb'),height:.22,position:[.32,1.665,1.03] as [number,number,number],mb:5},toast:{name:'吐司',url:appUrl('models/runtime/toast.glb'),height:.36,position:[.87,1.735,.95] as [number,number,number],mb:5}};
export type ToyId=keyof typeof toys;
export function toyFromHash():ToyId{return location.hash==='#lab-toast'?'toast':'lychee'}
export function isLabHash(){return location.hash==='#lab'||location.hash==='#lab-toast'}


