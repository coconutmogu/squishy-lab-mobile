import struct,json,io,pathlib
from PIL import Image
root=pathlib.Path('public/models');out=root/'runtime';out.mkdir(exist_ok=True)
report=[]
for name in ['sofa','chair','plant','lamp','toast','lychee','pink-table']:
 b=(root/(name+'.glb')).read_bytes();length=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+length]);binstart=28+length;blob=b[binstart:];images={im['bufferView']:im for im in j.get('images',[])};dest=bytearray();limit=2048 if name in ['toast','lychee'] else 1024
 for index,v in enumerate(j['bufferViews']):
  data=blob[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
  if index in images:
   image=Image.open(io.BytesIO(data));image.thumbnail((limit,limit),Image.Resampling.LANCZOS);stream=io.BytesIO();image.save(stream,format='PNG',compress_level=6);data=stream.getvalue();images[index]['mimeType']='image/png'
  dest.extend(b'\0'*(-len(dest)%4));v['byteOffset']=len(dest);v['byteLength']=len(data);dest.extend(data)
 j['buffers'][0]['byteLength']=len(dest);dest.extend(b'\0'*(-len(dest)%4));s=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();s+=b' '*(-len(s)%4);file=struct.pack('<III',0x46546c67,2,28+len(s)+len(dest))+struct.pack('<II',len(s),0x4e4f534a)+s+struct.pack('<II',len(dest),0x004e4942)+dest;(out/(name+'.glb')).write_bytes(file);report.append({'name':name,'originalBytes':len(b),'runtimeBytes':len(file),'textureLimit':limit,'geometryUnchanged':True});print(report[-1],flush=True)
pathlib.Path('outputs/runtime-optimization.json').write_text(json.dumps(report,indent=2),encoding='utf8')
