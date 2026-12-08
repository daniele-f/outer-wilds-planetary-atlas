import { useEffect, useRef, useState, type PointerEvent } from 'react';
import './attlerock-viewer.css';

type Point = readonly [number, number, number];
type Face = readonly [number, number, number];
type View = { yaw: number; pitch: number; zoom: number };
const initialView: View = { yaw: -0.55, pitch: 0.18, zoom: 1 };
const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const dot = (a: Point, b: Point) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit = (p: Point): Point => {
  const length = Math.hypot(...p) || 1;
  return [p[0]/length, p[1]/length, p[2]/length];
};
const sphere = (latitude: number, longitude: number): Point => [
  Math.cos(latitude)*Math.sin(longitude), Math.sin(latitude), Math.cos(latitude)*Math.cos(longitude),
];

function makeTerrain() {
  let seed = 4394;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const craters = [
    { center: sphere(0.16, 0.75), radius: 0.47, depth: 0.155 },
    ...Array.from({ length: 28 }, () => ({
      center: sphere(Math.asin(random()*2-1), random()*Math.PI*2),
      radius: 0.09+random()*0.22, depth: 0.025+random()*0.045,
    })),
  ];
  const points: Point[] = [];
  const faces: Face[] = [];
  const rings = 48;
  const sectors = 96;
  const row = sectors + 1;
  for (let i=0; i<=rings; i++) for (let j=0; j<=sectors; j++) {
    const p = sphere(Math.PI*(i/rings-0.5), 2*Math.PI*j/sectors);
    const [x,y,z] = p;
    let height = 1+0.013*Math.sin(19*x+9*y)*Math.cos(14*z-4*y)+0.006*Math.sin(39*z+31*y-17*x);
    for (const { center, radius, depth } of craters) {
      const chord = Math.sqrt(Math.max(0, 2-2*dot(p,center)))/radius;
      if (chord < 1.35) {
        height -= depth*Math.max(0, 1-chord*chord)**1.45;
        height += depth*0.32*Math.exp(-((chord-0.93)**2)/0.026);
      }
    }
    points.push([x*height, y*height*0.97, z*height]);
    if (i<rings && j<sectors) {
      const a=i*row+j;
      if (i>0) faces.push([a,a+1,a+row]);
      if (i<rings-1) faces.push([a+1,a+row+1,a+row]);
    }
  }
  return { points, faces };
}
const terrain = makeTerrain();
const light = unit([-0.65,0.65,0.85]);

function draw(canvas: HTMLCanvasElement, view: View) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return false;
  const { width, height }=canvas;
  ctx.clearRect(0,0,width,height);
  const cy=Math.cos(view.yaw), sy=Math.sin(view.yaw);
  const cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
  const middleX=width/2, middleY=height/2;
  const size=Math.min(width,height)*0.382*view.zoom;
  const points=terrain.points.map(([x,y,z]) => {
    const rz=z*cy-x*sy;
    const px=x*cy+z*sy, py=y*cp-rz*sp, pz=y*sp+rz*cp;
    const scale=size*4/(4-pz);
    return { x: px, y: py, z: pz, sx: middleX+px*scale, sy: middleY-py*scale };
  });
  const triangles = terrain.faces.flatMap(([i,j,k]) => {
    const a=points[i], b=points[j], c=points[k];
    if (!a || !b || !c) return [];
    const ax=b.x-a.x, ay=b.y-a.y, az=b.z-a.z;
    const bx=c.x-a.x, by=c.y-a.y, bz=c.z-a.z;
    let n=unit([ay*bz-az*by, az*bx-ax*bz, ax*by-ay*bx]);
    const center: Point=[(a.x+b.x+c.x)/3,(a.y+b.y+c.y)/3,(a.z+b.z+c.z)/3];
    if(dot(n,center)<0) n=[-n[0],-n[1],-n[2]];
    if(dot(n,[-center[0],-center[1],4-center[2]])<=0) return [];
    const brightness=Math.round(49+130*Math.max(0,dot(n,light))+((i*13+j*3)%11));
    return [{ a,b,c,z:center[2],brightness }];
  }).sort((a,b)=>a.z-b.z);
  for (const { a,b,c,brightness } of triangles) {
    ctx.beginPath();
    ctx.moveTo(a.sx,a.sy);
    ctx.lineTo(b.sx,b.sy);
    ctx.lineTo(c.sx,c.sy);
    ctx.closePath();
    ctx.fillStyle=ctx.strokeStyle=`rgb(${brightness+12},${brightness+5},${brightness})`;
    ctx.lineWidth=0.85;
    ctx.stroke();
    ctx.fill();
  }
  return true;
}

export default function AttlerockViewer() {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [unavailable,setUnavailable]=useState(false);
  const view=useRef({ ...initialView });
  const pending=useRef<number | null>(null);
  const fingers=useRef(new Map<number,{ x:number; y:number }>());
  const render=() => {
    if (pending.current !== null) return;
    pending.current=requestAnimationFrame(() => {
      pending.current=null;
      const canvas=canvasRef.current;
      if (canvas && !draw(canvas,view.current)) setUnavailable(true);
    });
  };
  const zoomBy=(factor:number) => {
    view.current.zoom=limit(view.current.zoom*factor,0.65,3.8);
    render();
  };
  useEffect(() => {
    const canvas=canvasRef.current;
    if (!canvas) return;
    const resize=() => {
      const { width,height }=canvas.getBoundingClientRect();
      const scale=Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width=Math.max(1,Math.round(width*scale));
      canvas.height=Math.max(1,Math.round(height*scale));
      render();
    };
    const wheel=(event:WheelEvent) => { event.preventDefault(); zoomBy(Math.exp(-Math.sign(event.deltaY)*0.12)); };
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);
    canvas.addEventListener('wheel',wheel,{ passive:false });
    resize();
    return () => {
      observer.disconnect();
      canvas.removeEventListener('wheel',wheel);
      if(pending.current!==null) cancelAnimationFrame(pending.current);
      pending.current=null;
    };
  }, []);

  const move=(event:PointerEvent<HTMLCanvasElement>) => {
    const active=fingers.current;
    const last=active.get(event.pointerId);
    if (!last) return;
    const next={ x:event.clientX,y:event.clientY };
    active.set(event.pointerId,next);
    if (active.size===2) {
      const other=[...active].find(([id])=>id!==event.pointerId)?.[1];
      if (other) zoomBy(Math.hypot(next.x-other.x,next.y-other.y)/Math.max(1,Math.hypot(last.x-other.x,last.y-other.y)));
      return;
    }
    if (active.size!==1) return;
    view.current.yaw+=(next.x-last.x)*0.011;
    view.current.pitch=limit(view.current.pitch+(next.y-last.y)*0.011,-1.48,1.48);
    render();
  };
  return (
    <figure className="attlerock-viewer" aria-label="Interactive Attlerock terrain">
      <canvas ref={canvasRef} className="attlerock-viewer__canvas" tabIndex={0}
        aria-label="Attlerock 3D terrain. Use arrow keys to rotate and plus or minus to zoom."
        onPointerDown={(event)=>{
          if(event.button!==0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          fingers.current.set(event.pointerId,{ x:event.clientX,y:event.clientY });
        }}
        onPointerMove={move}
        onLostPointerCapture={(event)=>{ fingers.current.delete(event.pointerId); }}
        onKeyDown={(event)=>{
          switch(event.key) {
            case 'ArrowLeft': view.current.yaw-=0.14; break;
            case 'ArrowRight': view.current.yaw+=0.14; break;
            case 'ArrowUp': view.current.pitch=limit(view.current.pitch-0.14,-1.48,1.48); break;
            case 'ArrowDown': view.current.pitch=limit(view.current.pitch+0.14,-1.48,1.48); break;
            case '+': case '=': zoomBy(1.15); break;
            case '-': zoomBy(1/1.15); break;
            default: return;
          }
          event.preventDefault();
          event.stopPropagation();
          render();
        }}
      />
      {unavailable && <p role="status">The terrain preview is unavailable in this browser.</p>}
      <div className="attlerock-viewer__controls" role="group" aria-label="3D camera controls">
        <button type="button" onClick={()=>zoomBy(1/1.2)} aria-label="Zoom out">−</button>
        <button type="button" onClick={()=>{ view.current={ ...initialView }; render(); }}>Reset view</button>
        <button type="button" onClick={()=>zoomBy(1.2)} aria-label="Zoom in">+</button>
      </div>
      <figcaption>Drag to orbit · Scroll or pinch to zoom<br />Stylized terrain study · Unofficial fan recreation</figcaption>
    </figure>
  );
}
