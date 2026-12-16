import * as T from 'three';
import {contact,release,smooth,deck} from './motion.mjs';

const vec=()=>new T.Vector3();
const X=vec().set(1,0,0), Y=vec().set(0,1,0), Z=vec().set(0,0,1);

// Apply small world-space corrections to the exported Blender action.
// Always restore the sampled pose first, including on repeated timestamps.
export function makeGesture(girl,mixer){
  const bone=name=>girl.getObjectByName(name);
  const arm=bone('UpperL'),other=bone('UpperR'),palm=bone('PalmL'),head=bone('Head');
  const fingers=[0,1,2,3].map(i=>bone('DigitL'+i+'0'));
  const tips=[1,2].map(i=>[bone('DigitL'+i+'1'),bone('DigitL'+i+'2')]);
  const edited=[arm,other,palm,head,...fingers];
  mixer.setTime(64/30);
  const base=edited.map(o=>o.quaternion.clone());
  const parent=new T.Quaternion(),q=new T.Quaternion();
  function turn(b,axis,a){
    b.parent.getWorldQuaternion(parent);
    q.setFromAxisAngle(axis,a).multiply(parent);
    b.quaternion.premultiply(q.premultiply(parent.invert()));
  }
  const up=vec(),joint=vec(),scratch=vec(),point=vec();
  function tip([a,b],dst){
    return b.getWorldPosition(dst).lerp(a.getWorldPosition(joint),-.71);
  }
  function grip(){
    return tip(tips[0],point).lerp(tip(tips[1],scratch),.5);
  }
  const neutral=head.quaternion.clone();
  function pose(c,u,time){
    const stroke=smooth(contact,release+.09,u);
    const reach=smooth(.012,contact,u)*(1-smooth(release,.998,u));
    const follow=smooth(.427,.668,u)*(1-smooth(.738,1,u));
    const frame=u<contact?28+11*smooth(0,contact,u):
      u<release?39+9*((u-contact)/(release-contact))**1.85:
      u<.74?48+3*(1-((.74-u)/(.74-release))**2.5):51+9*smooth(.74,1,u);
    edited.forEach((b,i)=>b.quaternion.copy(base[i]));
    mixer.setTime((c?frame:64)/30);
    edited.forEach((b,i)=>base[i].copy(b.quaternion));

    // The supporting hand braces the left corner without crossing the dealing hand.
    turn(other,Y,-.134);
    turn(other,X,-.066);
    head.quaternion.slerp(neutral,.91);
    turn(head,X,.025+.016*Math.sin(time*1.67)+.055*reach);
    turn(head,Y,.026*Math.sin(time*1.28)-.061*reach+(c?.x||0)*.24*follow);
    turn(head,Z,.009*Math.sin(time*.85)-.012*reach);
    if(!c)return;
    const aim=T.MathUtils.clamp(c.x*1.45,-.35,.31);
    turn(arm,Y,(aim-.093)*follow);
    turn(palm,Y,.13*follow);
    turn(palm,X,.125*reach-.17*follow);
    fingers.forEach((b,i)=>turn(b,X,(.078+i*.023)*reach-.092*follow));
    // Solve the vertical fingertip constraint in the shoulder's YZ plane.
    const tipPos=grip();
    arm.getWorldPosition(up);
    const height=deck.y+.006+.013*stroke+.033*smooth(release,.76,u);
    const dy=tipPos.y-up.y,dz=tipPos.z-up.z;
    const angle=Math.atan2(dy,dz)-Math.asin(T.MathUtils.clamp((height-up.y)/Math.hypot(dy,dz),-1,1));
    turn(arm,X,angle*reach);
    return grip();
  }
  function sample(c){
    const offset=vec().set(deck.x,deck.y,deck.z).sub(pose(c,contact,0));
    // Estimate pitch velocity from the wrist even if the display skips the release frame.
    const before=pose(c,release-.025,0).clone().add(offset);
    const launch=pose(c,release,0).clone().add(offset);
    const tangent=launch.clone().sub(before).multiplyScalar(c.glide/(.025*c.beat));
    return {offset,launch,tangent};
  }
  return {pose,sample};
}
