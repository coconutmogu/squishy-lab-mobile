import {appUrl} from './urls';
import type {Object3D,Mesh} from 'three';import type {Contact,SqueezeInput} from './squeeze';import type {SurfacePicker} from './surface';
export interface ModelHandle {root:Object3D;meshes:Mesh[];setSqueeze:(input:SqueezeInput)=>void;picker:SurfacePicker;getPair:(axis:'x'|'y'|'z')=>Contact[]}
export const MODEL_URL=appUrl('models/lychee.glb');
