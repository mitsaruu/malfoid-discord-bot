import * as T from 'three'
import {contact,release,smooth,deck} from './motion.mjs'

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),X=vec(1),Y=vec(0,1),Z=vec(0,0,1)
const bell=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t))
const limit=T.MathUtils.clamp
export function makeGesture(girl,mixer){
 const bone=name=>girl.getObjectByName(name)
 const arm=bone('UpperL'),fore=bone('ForeL'),palm=bone('PalmL'),support=bone('UpperR')
 const head=bone('Head'),spine=bone('Spine'),neck=bone('Neck')
 const locks=['LockL','LockR','Fall'].map(bone),eyes=['EyeL','EyeR'].map(bone)
 const digits=Array.from({length:5},(_,i)=>[0,1,2].map(j=>bone('DigitL'+i+j)))
 const edited=[arm,fore,palm,support,head,spine,neck,...locks,...eyes,...digits.flat()]
 mixer.setTime(64/30)
 const neutral=head.quaternion.clone(),base=edited.map(o=>o.quaternion.clone())
 const parent=new T.Quaternion(),q=new T.Quaternion()
 function apply(b,rot){
   b.parent.getWorldQuaternion(parent)
   b.quaternion.premultiply(q.copy(parent).invert().multiply(rot).multiply(parent))
 }
 const delta=new T.Quaternion()
 function turn(b,axis,a){apply(b,delta.setFromAxisAngle(axis,a))}
 const joint=vec(),point=vec(),scratch=vec()
 function tip([,a,b],dst){return b.getWorldPosition(dst).lerp(a.getWorldPosition(joint),-.71)}
 function grip(){return tip(digits[1],point).lerp(tip(digits[2],scratch),.5)}
 const shoulder=vec(),elbow=vec(),wrist=vec(),axis=vec(),bend=vec(),target=vec(),palmRot=new T.Quaternion()
 // Two-link arm. Preserve the clip's elbow plane and world-space hand orientation.
 function reachTo(goal,weight){
   arm.getWorldPosition(shoulder);fore.getWorldPosition(elbow);palm.getWorldPosition(wrist)
   palm.getWorldQuaternion(palmRot)
   const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist)
   target.copy(goal).sub(grip()).multiplyScalar(weight).add(wrist)
   axis.subVectors(target,shoulder)
   const d=limit(axis.length(),Math.abs(a-b)+.002,a+b-.002)
   axis.normalize();target.copy(shoulder).addScaledVector(axis,d)
   bend.subVectors(elbow,shoulder);bend.addScaledVector(axis,-bend.dot(axis)).normalize()
   const along=(a*a-b*b+d*d)/(2*d)
   bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along)
   apply(arm,delta.setFromUnitVectors(elbow.sub(shoulder).normalize(),bend.normalize()))
   fore.getWorldPosition(elbow);palm.getWorldPosition(wrist)
   apply(fore,delta.setFromUnitVectors(wrist.sub(elbow).normalize(),target.sub(elbow).normalize()))
   palm.parent.getWorldQuaternion(parent);palm.quaternion.copy(parent.invert()).multiply(palmRot)
 }
 const goal=vec(),pad=vec(.034,.006,-.022)
 function pose(c,u,time,reaction){
   const frame=u<contact?28+11*smooth(0,contact,u):u<release?39+9*((u-contact)/(release-contact))**1.4:
     u<.74?48+3*(1-((.74-u)/(.74-release))**2.5):51+9*smooth(.74,1,u)
   edited.forEach((b,i)=>b.quaternion.copy(base[i]))
   mixer.setTime((c?frame:64)/30)
   edited.forEach((b,i)=>base[i].copy(b.quaternion))
   const hold=bell(.015,contact,release,.998,u)
   const flick=bell(.385,.69,.703,1,u)
   const aim=c?Math.atan2(c.x-deck.x,Math.max(.09,c.z-deck.z)):0
   const greet=bell(.025,.485,.68,1,u)
   const breath=Math.sin(time*1.95)
   turn(spine,X,.008*breath+.032*hold)
   turn(spine,Y,.061*aim*flick)
   turn(support,Y,-.142+.028*hold);turn(support,X,-.09-.03*hold)
   head.quaternion.slerp(neutral,.9)
   turn(neck,Y,aim*.115*greet)
   turn(head,X,.119+.016*Math.sin(time*1.67)+.119*hold-.041*flick)
   turn(head,Y,.028*Math.sin(time*1.28)-.063*hold+.245*aim*greet)
   turn(head,Z,.015*Math.sin(time*.85)-.025*hold)
   for(const e of eyes){turn(e,Y,.094*aim*greet);turn(e,X,.08*hold)}
   locks.forEach((o,i)=>turn(o,Z,.017*Math.sin(time*1.6+i)+.046*aim*bell(.38,.72,.76,1,u)))
   if(!c){
     const {age:t,result:r,pulse:f}=reaction
     const won=r>0,lost=r<0
     const nod=bell(.18,.58,.64,1.08,t)+.45*bell(1.09,1.32,1.4,1.88,t)
     const sway=Math.sin((t-.24)*5.35)*bell(.24,.57,1.36,2.1,t)
     const palmLift=bell(.53,1.13,1.64,2.52,t)
     turn(spine,X,won?.046*nod:lost?-.048*f:.023*nod)
     turn(neck,Y,(won?.089:lost?-.125:.068)*f)
     turn(head,Z,(won?.114:lost?-.152:.056)*f)
     turn(head,X,won?.20*nod:lost?-.081*f+.073*nod:.109*nod)
     turn(head,Y,won?-.115*f:lost?.17*sway:.081*sway)
     turn(arm,X,-.057*f-.17*palmLift)
     turn(fore,Y,(won?-.28:lost?.31:.15)*palmLift)
     turn(palm,Z,(won?-1.31:lost?.38:-.78)*palmLift)
     turn(palm,X,-.17*palmLift)
     turn(support,X,-.078*f)
     for(const [i,d] of digits.entries())turn(d[1],X,(lost?.38:.095)*palmLift*(.7+i*.11))
     locks.forEach((o,i)=>turn(o,X,.028*f*Math.sin(t*5-i)))
     return
   }
   turn(arm,Y,aim*.12*flick)
   turn(palm,Y,(.46*aim+.18)*flick)
   turn(palm,X,.08*hold-.19*flick)
   turn(palm,Z,-.10*hold+.23*flick)
   const pinch=bell(.155,.343,.524,.68,u)
   digits.forEach(([base,mid,end],i)=>{
     const outer=i===0||i===3
     turn(base,X,(outer?.045:.119)*pinch-.09*flick)
     turn(mid,X,(outer?.27:.115)*pinch-.079*flick)
     turn(end,X,.064*pinch)
     turn(base,Y,(i-1.6)*.034*flick)
   })
   const v=limit((u-contact)/(release-contact),0,1)
   const pull=v*v*(1.55-.55*v),follow=smooth(release,.76,u)
   const len=.146*pull+.047*follow
   goal.set(deck.x+pad.x+len*Math.sin(aim)+.032*pull,
     deck.y+pad.y+.012*pull+.053*follow+.016*Math.sin(Math.PI*v),
     deck.z+pad.z+len*Math.cos(aim)+.016*pull)
   reachTo(goal,bell(.035,contact,.693,.985,u))
   return grip()
 }
 function sample(c){
   const offset=vec(deck.x,deck.y,deck.z).sub(pose(c,contact,0))
   const before=pose(c,release-.025,0).clone().add(offset)
   const launch=pose(c,release,0).clone().add(offset)
   const tangent=launch.clone().sub(before).multiplyScalar(c.glide/(.025*c.beat))
   return {offset,launch,tangent}
 }
 return {pose,sample}
}
