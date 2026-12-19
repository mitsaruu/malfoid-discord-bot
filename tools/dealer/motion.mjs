export const clamp=x=>Math.min(1,Math.max(0,x));
export function smooth(a,b,t){
  const k=clamp((t-a)/(b-a));
  return k*k*(3-2*k);
}
export const contact=.32, release=.604;
export const deck={x:-.087,y:1.046,z:.23,w:.14,angle:-.085};

// The wrist follows through even after the last card has stopped.
export function timing(c){
  const time=c.key[0]==='p'?788:c.key[0]==='b'?683:726;
  const beat=time+(c.i%2?14:-8)+Math.round(Math.abs(c.x)*58);
  const glide=235+Math.round(Math.hypot(c.x,c.z-.374)*173)+(c.value?68:0);
  return {beat,glide,end:Math.max(beat,beat*release+glide)};
}

export function travel(c,elapsed){
  const t=clamp((elapsed-c.beat*release)/c.glide);
  // A low pitch, then friction. Stop turning before the final slide.
  const roll=c.value?1-smooth(c.key[0]==='d' ? .18 : .065,.69,t):1;
  const lift=1-smooth(.04,c.value ? .69 : .61,t);
  const slide=t*t*(3-2*t);
  const momentum=t*(1-t)**2;
  return {slide,roll,lift,momentum};
}

// Cubic Hermite with zero velocity at rest and a bounded initial speed.
export function pitch(start,end,tangent,slide,momentum){
  const d=end-start;
  if(Math.abs(d)<.00001)return start+d*slide;
  const speed=Math.max(.56,Math.min(2.4,tangent/d));
  return start+d*(slide+speed*momentum);
}
