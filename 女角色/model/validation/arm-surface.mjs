import * as T from 'three';
const STEP=.085;
const r={shoulderY:1.9838093444497609,thickness:0.23263157894736844};
const shoulderY=r.shoulderY;
function actualTriangleIntersections(hairTriangles,armTriangles){
 const hits=[];
 for(const H of hairTriangles)for(const A of armTriangles){
  if([0,1,2].some(k=>Math.max(...H.points.map(p=>p.getComponent(k)))<Math.min(...A.points.map(p=>p.getComponent(k)))-1e-9||Math.max(...A.points.map(p=>p.getComponent(k)))<Math.min(...H.points.map(p=>p.getComponent(k)))-1e-9))continue;
  for(const [from,to]of [[H,A],[A,H]])for(let edge=0;edge<3;edge++){
   const p=from.points[edge],q=from.points[(edge+1)%3],direction=q.clone().sub(p),length=direction.length();if(length<1e-10)continue;
   const hit=new T.Ray(p,direction.divideScalar(length)).intersectTriangle(...to.points,false,new T.Vector3());
   if(hit&&hit.distanceTo(p)<=length+1e-8){hits.push({hairTriangle:H.id,armTriangle:A.id,point:hit.toArray()});break;}
  }
 }
 return hits;
}
function segmentPoint(p,a,b){const u=b.clone().sub(a),t=T.MathUtils.clamp(p.clone().sub(a).dot(u)/u.lengthSq(),0,1);const q=a.clone().addScaledVector(u,t);return {distance:p.distanceTo(q),point:q};}
function segmentSegment(a,b,c,d){
 const u=b.clone().sub(a),v=d.clone().sub(c),w=a.clone().sub(c),A=u.dot(u),B=u.dot(v),C=v.dot(v),D=u.dot(w),E=v.dot(w),den=A*C-B*B;
 let s=den>1e-15?T.MathUtils.clamp((B*E-C*D)/den,0,1):0,t=C>1e-15?(B*s+E)/C:0;
 if(t<0){t=0;s=T.MathUtils.clamp(-D/A,0,1);}else if(t>1){t=1;s=T.MathUtils.clamp((B-D)/A,0,1);}
 const p=a.clone().addScaledVector(u,s),q=c.clone().addScaledVector(v,t);return {distance:p.distanceTo(q),hairPoint:q,armPoint:p};
}
function segmentTriangle(a,b,points){
 const tri=new T.Triangle(...points),direction=b.clone().sub(a),len=direction.length(),ray=new T.Ray(a,direction.clone().normalize()),hit=ray.intersectTriangle(...points,false,new T.Vector3());
 if(hit&&hit.distanceTo(a)<=len+1e-9)return {distance:0,hairPoint:hit,armPoint:hit};
 let result={distance:Infinity};
 for(const p of [a,b]){const q=tri.closestPointToPoint(p,new T.Vector3()),distance=p.distanceTo(q);if(distance<result.distance)result={distance,hairPoint:q,armPoint:p};}
 for(let i=0;i<3;i++){const q=segmentSegment(a,b,points[i],points[(i+1)%3]);if(q.distance<result.distance)result=q;}return result;
}
function clipAbove(points,y){
 const result=[];for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],inside=a.y>=y-1e-9,next=b.y>=y-1e-9;
  if(inside)result.push(a);if(inside!==next)result.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));
 }return result;
}
function meshTriangles(rig,name,protectedOnly=false){
 const mesh=rig.getObjectByName(name),g=mesh.geometry,ix=g.index,p=g.attributes.position,points=[];rig.updateMatrixWorld(true);mesh.skeleton.update();
 const inverse=rig.matrixWorld.clone().invert();for(let i=0;i<p.count;i++)points.push(mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse));
 const tris=[];for(let i=0;i<ix.count;i+=3){let v=[0,1,2].map(k=>points[ix.getX(i+k)]);if(protectedOnly){v=clipAbove(v,shoulderY);for(let k=1;k<v.length-1;k++)tris.push({points:[v[0],v[k],v[k+1]],id:i/3});}else tris.push({points:v,id:i/3});}return tris;
}
function capsules(rig,cloth=false){
 rig.updateMatrixWorld(true);const inverse=rig.matrixWorld.clone().invert(),bone=n=>rig.getObjectByName(n.replaceAll('.',''))||rig.getObjectByName(n),pos=n=>bone(n).getWorldPosition(new T.Vector3()).applyMatrix4(inverse),list=[];
 for(const side of ['L','R']){
  const shoulder=pos('upper_arm.'+side),elbow=pos('forearm.'+side),wrist=pos('hand.'+side);
  // square skin cross-section .2326316; radius circumscribes all four corners.
  const radius=r.thickness/Math.sqrt(2);
  list.push({part:'upper_arm.'+side,side,a:shoulder,b:elbow,radius:cloth?.383:radius});
  list.push({part:'forearm.'+side,side,a:elbow,b:wrist,radius:cloth?.383:radius});
 }return list;
}
function minimum(triangles,cap){
 let best={clearance:Infinity};for(const tri of triangles){
  const lo=new T.Vector3().copy(cap.a).min(cap.b),hi=new T.Vector3().copy(cap.a).max(cap.b),margin=cap.radius+STEP+.3;
  if(tri.points.every(p=>p.x<lo.x-margin)||tri.points.every(p=>p.x>hi.x+margin)||tri.points.every(p=>p.y<lo.y-margin)||tri.points.every(p=>p.y>hi.y+margin)||tri.points.every(p=>p.z<lo.z-margin)||tri.points.every(p=>p.z>hi.z+margin))continue;
  const result=segmentTriangle(cap.a,cap.b,tri.points),clearance=result.distance-cap.radius;
  if(clearance<best.clearance)best={clearance,triangle:tri.id,hairPoint:result.hairPoint.toArray(),armPoint:result.armPoint.toArray()};
 }return best;
}

export {minimum,meshTriangles,capsules,actualTriangleIntersections,segmentTriangle};
