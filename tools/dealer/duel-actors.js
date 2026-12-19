import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const up=new T.Vector3(0,1,0),side=new T.Vector3(1,0,0),forward=new T.Vector3(0,0,1)
const q=new T.Quaternion(),tmp=new T.Quaternion()
function orient(b,axis,a){
 b.parent.getWorldQuaternion(tmp)
 q.setFromAxisAngle(axis,a).multiply(tmp)
 b.quaternion.premultiply(q.premultiply(tmp.invert()))
}
const parts=new WeakMap()
function classify(body,model){
 const geo=body.geometry
 const mask=new Uint8Array(geo.attributes.color.count)
 const {color,position}=geo.attributes,idx=geo.index.array
 // Process connected locks together, preserving face, eyes and hands.
 const par=Array.from({length:position.count},(_,i)=>i),get=i=>par[i]===i?i:par[i]=get(par[i])
 for(let i=0;i<idx.length;i+=3){
   const a=get(idx[i]),b=get(idx[i+1]),c=get(idx[i+2])
   par[b]=a;par[c]=a
 }
 const bounds=new Map(),c=new T.Color(),p=new T.Vector3()
 model.updateMatrixWorld(true)
 for(let i=0;i<position.count;i++){
   const k=get(i)
   if(!bounds.has(k))bounds.set(k,new T.Box3())
   bounds.get(k).expandByPoint(body.localToWorld(body.getVertexPosition(i,p)))
 }
 for(let i=0;i<color.count;i++){
   c.fromBufferAttribute(color,i)
   const {min,max}=bounds.get(get(i))
   const face=min.y>1.4&&min.x<-.075&&max.x>.075
   if(!face&&(max.y>1.56||min.y>1.01&&max.y>1.30&&max.z<-.09&&c.r>.37)){
     mask[i]=1
   }else if(c.g>c.r*1.25&&c.g>c.b*1.02)mask[i]=2
 }
 parts.set(geo,mask)
 return mask
}
function recolor(model,palette){
 const body=model.getObjectByName('Malfoid'),src=body.geometry
 const mask=parts.get(src)||classify(body,model)
 // Share the rigged mesh buffers, only vertex colours differ.
 const geo=body.geometry=new T.BufferGeometry()
 geo.setIndex(src.index)
 for(const [name,attr] of Object.entries(src.attributes))geo.setAttribute(name,name==='color'?attr.clone():attr)
 geo.morphAttributes=src.morphAttributes;geo.morphTargetsRelative=src.morphTargetsRelative
 geo.groups=src.groups.slice()
 const color=geo.attributes.color
 for(let i=0;i<mask.length;i++)if(mask[i]){
   const k=mask[i]===1?color.getX(i)**2:color.getY(i)
   const v=palette[mask[i]-1]
   color.setXYZ(i,k*v[0],k*v[1],k*v[2])
 }
}
export async function players3d(bytes,center,makeCard,places){
 const {scene,animations}=await new GLTFLoader().parseAsync(bytes,'')
 const create=figureFactory(scene,animations[0],makeCard)
 return places.map((seat,index)=>{
   const figure=create(index)
   figure.place(seat.yaw,center,center,places.length)
   return figure
 })
}
export function figureFactory(scene,clip,makeCard=null){
 const casino=!makeCard
 if(casino)scene=clone(scene)
 const mixer=new T.AnimationMixer(scene);mixer.clipAction(clip).play()
 mixer.setTime(64/30);scene.updateMatrixWorld(true)
 const variants=[
   [[.178,.072,.05],[.55,.4,1.6]],casino?[[.30,.105,.148],[1.16,.5,1.03]]:null,
   [[.63,.151,.061],[1.5,.24,.14]],
   [[.043,.058,.103],[.19,.67,1.55]],
   [[.44,.32,.54],[1.19,.34,.74]],
   [[.21,.244,.25],[1.4,.85,.23]],
   [[.44,.24,.086],[.39,1.1,.69]],
   [[.07,.043,.095],[1.2,.37,.31]],
   [[.54,.50,.53],[.31,.91,1.1]],
   [[.093,.138,.133],[.58,.53,1.44]]
 ]
 return index=>{
   const variant=variants[index%variants.length]
   const actor=clone(scene)
   if(variant)recolor(actor,variant)
   const root=new T.Group();root.add(actor)
   const bone=name=>actor.getObjectByName(name)
   const posture=casino?Math.sin(index*2.39+.7):0
   const face=bone('Expression'),head=bone('Head'),neck=bone('Neck')
   const left=bone('UpperL'),right=bone('UpperR'),fore=bone('ForeL'),wrist=bone('PalmL')
   for(const s of ['L','R']){
     orient(bone('Thigh'+s),side,-1.47)
     orient(bone('Calf'+s),side,1.52)
     orient(bone('Foot'+s),side,-.05)
     orient(bone('Upper'+s),side,casino?-.16-.042*posture:-.33)
     orient(bone('Fore'+s),up,(s==='L'?-1:1)*(casino?.225+.11*posture:.06))
     if(casino)orient(bone('Fore'+s),side,.17)
     orient(bone('Palm'+s),side,-.26)
   }
   const edited=[left,right,fore,wrist,neck,head,bone('LockL'),bone('LockR')]
   const base=edited.map(o=>o.quaternion.clone())
   const fan=new T.Group();actor.add(fan)
   const cards=Array.from({length:casino?0:12},()=>{const m=makeCard(null,.093);fan.add(m);return m})
   function update(count){
     const n=Math.min(12,count)
     cards.forEach((card,i)=>{
       card.visible=i<n
       const k=(i-(n-1)/2)/Math.max(1,(n-1)/2)
       card.position.set(k*.113,0.008-.025*k*k,.0016*i)
       card.rotation.z=-k*.42
     })
   }
   const localX=side.clone(),localZ=forward.clone()
   let dipBase
   function place(yaw,radius,center,count){
     root.position.set(Math.sin(yaw)*radius,0,center+Math.cos(yaw)*radius)
     root.rotation.y=yaw+Math.PI
     localX.copy(side).applyQuaternion(root.quaternion)
     localZ.copy(forward).applyQuaternion(root.quaternion)
     dipBase=casino?.286+.065*posture:count>2?.323:.158
   }
   function animate(t,hand,turn,outcome){
     edited.forEach((o,i)=>o.quaternion.copy(base[i]))
     const move=hand>0?Math.sin(Math.PI*hand)**2:0
     const f=t+index*2
     const sway=.013*Math.sin(1.63*f)
     const dip=turn?.073:.022
     orient(head,localX,(dipBase+dip+sway+.105*move))
     orient(neck,up,.048*Math.sin(f*.72)+.1*move+.115*posture)
     orient(head,localZ,(.025*Math.sin(f*.91)+.09*outcome))
     orient(left,localX,((casino?-.105:.22)*move+sway*.7))
     orient(fore,up,.36*move)
     orient(wrist,localX,(-.28*move))
     orient(right,localX,(sway*.7))
     for(const b of edited.slice(-2))orient(b,localZ,(sway-.025*move))
     fan.position.set(-.018-.036*move,1.219-.003*Math.sin(1.63*f),.247)
     fan.rotation.x=-.24
     face.morphTargetInfluences[0]=Math.max(0,1-Math.abs(f%4.1-3.66)/.117)
     face.morphTargetInfluences[1]=Math.max(.06,outcome)
     face.morphTargetInfluences[2]=Math.max(0,-outcome)
   }
   return {root,animate,update,place}
 }
}
