/* Local MediaPipe worker. Camera frames are transferred here, never uploaded. */
importScripts(new URL('vision_bundle.js',self.location.href).href);
// TFLite emits this informational CPU-delegate line through stderr; keep actual errors visible.
const sdkError=console.error.bind(console);console.error=(...args)=>{if(args.join(' ').trim()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')console.info(...args);else sdkError(...args)};
let landmarker;
self.onmessage=async event=>{const data=event.data;
 try{if(data.type==='init'){const vision=await Vision.FilesetResolver.forVisionTasks(new URL('wasm',self.location.href).href);landmarker=await Vision.HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:new URL('hand_landmarker.task',self.location.href).href,delegate:'CPU'},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55});self.postMessage({type:'ready'})}
 else if(data.type==='frame'){const begin=performance.now();try{if(!landmarker)throw Error('识别器尚未就绪');const result=landmarker.detectForVideo(data.bitmap,data.timestamp);self.postMessage({type:'result',landmarks:result.landmarks[0]||[],ms:performance.now()-begin})}finally{data.bitmap.close()}}
 }catch(error){self.postMessage({type:'error',message:error?.message||String(error)})}
};
