import { createElement, useEffect, useRef, useState, type PointerEvent } from 'react';
import './attlerock-viewer.css';

type Point = readonly [number, number, number];
type Face = Readonly<{ i: number; j: number; k: number; normal: Point; plane: number; tone: number }>;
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

function makeTerrain(rings: number, sectors: number, fine: boolean) {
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
  if (fine) craters.push(...Array.from({ length: 155 }, () => {
    const center = sphere(Math.asin(random()*2-1), random()*Math.PI*2);
    const radius = 0.024+random()*0.06;
    return { center, radius, depth: radius*(0.08+random()*0.13) };
  }));
  const stamps = craters.map((crater) => ({ ...crater, limit: 1-(crater.radius*1.35)**2/2 }));
  const points: Point[] = [];
  const faces: Face[] = [];
  const row = sectors + 1;
  for (let i=0; i<=rings; i++) for (let j=0; j<=sectors; j++) {
    const p = sphere(Math.PI*(i/rings-0.5), 2*Math.PI*j/sectors);
    const [x,y,z] = p;
    let height = 1+0.013*Math.sin(19*x+9*y)*Math.cos(14*z-4*y)+0.006*Math.sin(39*z+31*y-17*x);
    if (fine) height += 0.0015*Math.sin(83*x+57*y-41*z)*Math.cos(70*z-63*y);
    for (const { center, radius, depth, limit } of stamps) {
      const alignment=dot(p,center);
      if (alignment<=limit) continue;
      const chord=Math.sqrt(Math.max(0,2-2*alignment))/radius;
      height-=depth*Math.max(0,1-chord*chord)**1.45;
      height+=depth*0.32*Math.exp(-((chord-0.93)**2)/0.026);
    }
    points.push([x*height, y*height*0.97, z*height]);
  }
  const face = (i: number, j: number, k: number) => {
    const a=points[i], b=points[j], c=points[k];
    if (!a || !b || !c) return;
    const ax=b[0]-a[0], ay=b[1]-a[1], az=b[2]-a[2];
    const bx=c[0]-a[0], by=c[1]-a[1], bz=c[2]-a[2];
    let normal=unit([ay*bz-az*by, az*bx-ax*bz, ax*by-ay*bx]);
    const center: Point=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
    if(dot(normal,center)<0) normal=[-normal[0],-normal[1],-normal[2]];
    const [x,y,z]=center;
    const tone=6*Math.sin(25*x+6*y)*Math.cos(22*z-17*y)+4*Math.sin(51*z-32*x+12*y);
    faces.push({ i,j,k,normal,plane:dot(normal,center),tone });
  };
  for (let i=0; i<rings; i++) for (let j=0; j<sectors; j++) {
    const a=i*row+j;
    if (i>0) face(a,a+1,a+row);
    if (i<rings-1) face(a+1,a+row+1,a+row);
  }
  return { points, faces };
}
const orbitTerrain = makeTerrain(48,96,false);
let detailTerrain: ReturnType<typeof makeTerrain> | undefined;
const light = unit([-0.65,0.65,0.85]);
const tones = Array.from({ length: 256 }, (_,i) => `rgb(${Math.min(255,i+12)},${Math.min(255,i+5)},${i})`);
const modelViewerModule = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';
let lastGameTerrain: File | null = null;

function LocalGameTerrain({ file, onBack }: { file: File; onBack: () => void }) {
  const [url,setUrl]=useState<string | null>(null);
  const [failed,setFailed]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const element=useRef<HTMLElement | null>(null);
  useEffect(() => {
    setUrl(null);
    setFailed(false);
    setLoaded(false);
    let active=true;
    let localUrl: string | null=null;
    void (async () => {
      try {
        const header=new DataView(await file.slice(0,12).arrayBuffer());
        if (header.byteLength!==12 || header.getUint32(0,true)!==0x46546c67
            || header.getUint32(4,true)!==2 || header.getUint32(8,true)!==file.size) throw new Error('Invalid GLB');
        if (!customElements.get('model-viewer')) await import(/* @vite-ignore */ modelViewerModule);
        if (!active) return;
        if (!customElements.get('model-viewer')) throw new Error('Viewer did not register');
        localUrl=URL.createObjectURL(file);
        setUrl(localUrl);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => {
      active=false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [file]);
  useEffect(() => {
    const viewer=element.current;
    if (!viewer || !url) return;
    const handleLoad=() => setLoaded(true);
    const handleError=() => setFailed(true);
    viewer.addEventListener('load',handleLoad);
    viewer.addEventListener('error',handleError);
    viewer.setAttribute('src',url);
    return () => {
      viewer.removeEventListener('load',handleLoad);
      viewer.removeEventListener('error',handleError);
      viewer.removeAttribute('src');
    };
  }, [url]);
  return (
    <>
      {url && !failed && createElement('model-viewer', {
        ref: element,
        className: 'attlerock-viewer__canvas attlerock-viewer__game',
        alt: 'Attlerock terrain from Outer Wilds',
        'camera-controls': '',
        'interaction-prompt': 'none',
        'touch-action': 'none',
        'min-camera-orbit': 'auto auto 5%',
      })}
      {failed ? <p role="alert">Couldn’t open this model. Select the exported GLB and check that your browser can load the 3D viewer.</p>
        : !loaded && <p role="status">Opening in-game terrain…</p>}
      <div className="attlerock-viewer__controls">
        <button type="button" onClick={onBack}>Return to recreation</button>
      </div>
    </>
  );
}

function draw(canvas: HTMLCanvasElement, view: View, orbiting: boolean) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return false;
  const terrain=orbiting ? orbitTerrain : detailTerrain ??= makeTerrain(96,192,true);
  const { width, height }=canvas;
  ctx.clearRect(0,0,width,height);
  const cy=Math.cos(view.yaw), sy=Math.sin(view.yaw);
  const cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
  const camera: Point=[-4*cp*sy,4*sp,4*cp*cy];
  const lz=light[2]*cp-light[1]*sp;
  const worldLight: Point=[light[0]*cy-lz*sy,light[1]*cp+light[2]*sp,light[0]*sy+lz*cy];
  const middleX=width/2, middleY=height/2;
  const size=Math.min(width,height)*0.382*view.zoom;
  const points=terrain.points.map(([x,y,z]) => {
    const rz=z*cy-x*sy;
    const px=x*cy+z*sy, py=y*cp-rz*sp, pz=y*sp+rz*cp;
    const scale=size*4/(4-pz);
    return { x: px, y: py, z: pz, sx: middleX+px*scale, sy: middleY-py*scale };
  });
  const triangles: { a: typeof points[number]; b: typeof points[number]; c: typeof points[number]; z: number; brightness: number }[]=[];
  for (const {i,j,k,normal,plane,tone} of terrain.faces) {
    if(dot(normal,camera)<=plane) continue;
    const a=points[i], b=points[j], c=points[k];
    if (!a || !b || !c) continue;
    if (Math.max(a.sx,b.sx,c.sx)<0 || Math.min(a.sx,b.sx,c.sx)>width
        || Math.max(a.sy,b.sy,c.sy)<0 || Math.min(a.sy,b.sy,c.sy)>height) continue;
    const brightness=Math.round(53+135*Math.max(0,dot(normal,worldLight))+tone);
    triangles.push({ a,b,c,z:a.z+b.z+c.z,brightness });
  }
  triangles.sort((a,b)=>a.z-b.z);
  ctx.lineWidth=0.85;
  for (const { a,b,c,brightness } of triangles) {
    ctx.beginPath();
    ctx.moveTo(a.sx,a.sy);
    ctx.lineTo(b.sx,b.sy);
    ctx.lineTo(c.sx,c.sy);
    ctx.closePath();
    ctx.fillStyle=ctx.strokeStyle=tones[brightness] ?? '#756e69';
    ctx.stroke();
    ctx.fill();
  }
  return true;
}

export default function AttlerockViewer() {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [unavailable,setUnavailable]=useState(false);
  const [gameTerrain,setGameTerrain]=useState<File | null>(lastGameTerrain);
  const view=useRef({ ...initialView });
  const pending=useRef<number | null>(null);
  const fingers=useRef(new Map<number,{ x:number; y:number }>());
  const render=() => {
    if (pending.current !== null) return;
    pending.current=requestAnimationFrame(() => {
      pending.current=null;
      const canvas=canvasRef.current;
      if (canvas && !draw(canvas,view.current,fingers.current.size>0)) setUnavailable(true);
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
      const scale=Math.min(3, window.devicePixelRatio || 1);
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
      <label className="attlerock-viewer__pick">
        <span>{gameTerrain ? 'Choose another terrain file' : 'Open in-game terrain (.glb)'}</span>
        <input type="file" accept=".glb,model/gltf-binary" aria-label="Open in-game terrain (.glb)" onChange={(event)=>{
          const file=event.currentTarget.files?.[0];
          if (file) setGameTerrain(lastGameTerrain=file);
          event.currentTarget.value='';
        }} />
      </label>
      {gameTerrain && <LocalGameTerrain key={`${gameTerrain.name}:${gameTerrain.size}:${gameTerrain.lastModified}`} file={gameTerrain}
        onBack={()=>setGameTerrain(lastGameTerrain=null)} />}
      <div hidden={gameTerrain !== null}>
      <canvas ref={canvasRef} className="attlerock-viewer__canvas" tabIndex={0}
        aria-label="Attlerock 3D terrain. Use arrow keys to rotate and plus or minus to zoom."
        onPointerDown={(event)=>{
          if(event.button!==0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          fingers.current.set(event.pointerId,{ x:event.clientX,y:event.clientY });
        }}
        onPointerMove={move}
        onLostPointerCapture={(event)=>{ if (fingers.current.delete(event.pointerId)) render(); }}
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
      </div>
      <figcaption>{gameTerrain ? 'Local game terrain · The file stays in this browser' :
        <>Drag to orbit · Scroll or pinch to zoom<br />Stylized terrain study · Unofficial fan recreation</>}</figcaption>
    </figure>
  );
}
