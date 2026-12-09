import { AttlerockMapArtwork } from './AttlerockMapArtwork';
import type { AnimationClock } from '../hooks/useAnimationClock';
import {
  forwardRef,
  createContext,
  useId,
  useContext,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from 'react';
import type { BodyId, CelestialBody as CelestialBodyRecord } from '../data/celestialBodies';
import type { SelectableActivationSource } from '../lib/selectableTargets';
import type { Point } from '../types/celestial';

export type ActivationSource = SelectableActivationSource;

type CelestialBodyProps = Readonly<{
  body: CelestialBodyRecord;
  selected: boolean;
  hovered?: boolean;
  onActivate: (id: BodyId, source: ActivationSource, clientPoint?: Point) => void;
  compact?: boolean;
  idPrefix?: string | undefined;
  hitRadius?: number | undefined;
  modelClock?: AnimationClock | undefined;
  labelFontSize?: number | undefined;
  interactive?: boolean;
  artworkRef?: Ref<SVGGElement>;
  musicPulseKey?: number | undefined;
}>;

export const ImageArtworkContext = createContext(false);
export const IMAGE_ARTWORK_SCALE = 1.35;
export function imageAssetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}images/${file}`;
}
const IMAGE_ARTWORK_FILES: Partial<Record<BodyId, string>> = {
  sun: 'sun.png', 'sun-station': 'sun_station.png', 'white-hole-station': 'white_hole_station.png', 'orbital-probe-cannon': 'orbital_probe_cannon.png',
  'timber-hearth': 'timber_hearth.png', attlerock: 'attlerock.png', 'brittle-hollow': 'brittle_hollow.png', 'hollows-lantern': 'hollows_lantern.png', 'giants-deep': 'giants_deep.png', 'dark-bramble': 'dark_bramble.png', 'ash-twin': 'ash_twin.png', 'ember-twin': 'ember_twin.png', interloper: 'the_interloper.png', 'quantum-moon': 'quantum_moon.png',
};

export const BODY_VISUAL_RADII: Readonly<Record<BodyId, number>> = {
  sun: 43,
  'sun-station': 10,
  'white-hole-station': 15,
  'white-hole': 18,
  'orbital-probe-cannon': 11,
  'hourglass-twins': 0,
  'timber-hearth': 19,
  attlerock: 8,
  'brittle-hollow': 23,
  'hollows-lantern': 9,
  'giants-deep': 28,
  'ash-twin': 18,
  'ember-twin': 18,
  'dark-bramble': 26,
  interloper: 12,
  'quantum-moon': 10,
};

export const BODY_HIT_RADII: Readonly<Record<BodyId, number>> = {
  sun: 56,
  'sun-station': 24,
  'white-hole-station': 28,
  'white-hole': 30,
  'orbital-probe-cannon': 22,
  'hourglass-twins': 64,
  'timber-hearth': 30,
  attlerock: 23,
  'brittle-hollow': 32,
  'hollows-lantern': 23,
  'giants-deep': 37,
  'ash-twin': 30,
  'ember-twin': 30,
  'dark-bramble': 35,
  interloper: 23,
  'quantum-moon': 23,
};

type CelestialHitAreaProps = Readonly<{
  body: CelestialBodyRecord;
  radius: number;
  onActivate: (id: BodyId, source: ActivationSource, clientPoint?: Point) => void;
  onHoverChange: (id: BodyId | null, clientPoint?: Point) => void;
}>;

export function CelestialHitArea({ body, radius, onActivate, onHoverChange }: CelestialHitAreaProps) {
  const onClick = (event: MouseEvent<SVGCircleElement>) => {
    onActivate(body.id, 'hit-area', { x: event.clientX, y: event.clientY });
  };
  const onPointerHover = (event: PointerEvent<SVGCircleElement>) => {
    onHoverChange(body.id, { x: event.clientX, y: event.clientY });
  };

  return (
    <circle
      className="body-hit-area"
      data-hit-body-id={body.id}
      r={radius}
      aria-hidden="true"
      style={{ cursor: 'pointer' }}
      onClick={onClick}
      onPointerEnter={onPointerHover}
      onPointerMove={onPointerHover}
      onPointerLeave={() => onHoverChange(null)}
    />
  );
}

function BodyArtwork({ id, radius, idPrefix, musicPulseKey }: Readonly<{ id: BodyId; radius: number; idPrefix: string; musicPulseKey?: number | undefined }>) {
  const imageArtwork = useContext(ImageArtworkContext);
  const imageFile = IMAGE_ARTWORK_FILES[id];
  if (imageArtwork && imageFile !== undefined) {
    const artworkRadius = radius * IMAGE_ARTWORK_SCALE;
    return <image className={`body-image body-image--${id}`} href={imageAssetUrl(imageFile)} x={-artworkRadius} y={-artworkRadius} width={artworkRadius * 2} height={artworkRadius * 2} preserveAspectRatio="xMidYMid meet" />;
  }
  const clipId = `${idPrefix}-clip`;

  if (id === 'sun') {
    return (
      <g className={musicPulseKey === undefined ? 'sun-art' : `sun-art sun-art--music-pulse-${musicPulseKey % 2 === 0 ? 'a' : 'b'}`}>
        <g className="sun-corona-layer">
          <circle className="sun-corona sun-corona--outer" r={radius + 19} />
          <circle className="sun-corona sun-corona--inner" r={radius + 10} />
        </g>
        <circle className="sun-surface" r={radius} />
        <path className="sun-current" d="M-31,-8 C-15,-20 3,-17 29,-29 M-35,12 C-10,1 8,10 34,-2 M-24,28 C-5,19 13,25 27,15" />
        <circle className="sun-flare" cx="-12" cy="-18" r="4" />
        <circle className="sun-flare" cx="19" cy="13" r="3" />
      </g>
    );
  }

  if (id === 'sun-station') {
    return (
      <g className="sun-station-art">
        <path className="sun-station-dome" d="M-9,1 A9,9 0 0 1 9,1 Z" />
        <rect className="sun-station-crossbar" x="-10" y="-1.5" width="20" height="3" />
        <path className="sun-station-wing sun-station-wing--left" d="M-4,1 L-8,7 H-5 L0,3" />
        <path className="sun-station-wing sun-station-wing--right" d="M4,1 L8,7 H5 L0,3" />
        <path className="sun-station-body" d="M-4,1 L-2.5,9 H2.5 L4,1 L1.25,4 H-1.25 Z" />
        <rect className="sun-station-spine" x="-0.85" y="-8" width="1.7" height="21" />
        <path className="sun-station-spine" d="M-2,-8 H2 L1,-10 H-1 Z" />
        <path className="sun-station-rail" d="M-5,7 V20" />
        <path className="sun-station-rail" d="M5,7 V20" />
        <rect className="sun-station-crossbar" x="-5" y="15" width="10" height="1" />
      </g>
    );
  }

  if (id === 'white-hole-station') {
    return (
      <g className="white-hole-station-art">
        <animateTransform attributeName="transform" type="rotate" values="0 0 0;360 0 0" dur="12s" repeatCount="indefinite" />
        <circle className="white-hole-station-ring" r="10" />
        <path className="white-hole-station-core" d="M-6,-1 H6 V1 H4 V7 H-4 V1 H-6 Z" />
        <rect className="white-hole-station-beam" x="-4" y="-16" width="2" height="15" />
        <rect className="white-hole-station-beam" x="2" y="-16" width="2" height="15" />
      </g>
    );
  }

  if (id === 'white-hole') return <circle className="white-hole" r="12" />;

if (id === 'orbital-probe-cannon') {
  return (
      <g className="orbital-probe-cannon-art" transform="scale(.50)">
	  <path className="probe-cannon-rail" d="M-27,-8 H-17 L27,-6 V-4 L-17,-6 H-27 Z" />
	  <path className="probe-cannon-rail" d="M-27,6 H-17 L27,4 V6 L-17,8 H-27 Z" />

      <path className="probe-cannon-brace" d="M-25,6 L-17,-6 M-25,-6 L-17,6" />
      <path className="probe-cannon-brace" d="M-17,6 L-9,-5.5 M-17,-6 L-9,5.5" />
      <path className="probe-cannon-brace" d="M-9,5.5 L-1,-5 M-9,-5.5 L-1,5" />
      <path className="probe-cannon-brace" d="M-1,5 L7,-4.5 M-1,-5 L7,4.5" />
      <path className="probe-cannon-brace" d="M7,4.5 L15,-4 M7,-4.5 L15,4" />
      <path className="probe-cannon-brace" d="M15,4 L23,-3.5 M15,-4 L23,3.5" />

      <rect className="probe-cannon-base" x="-35" y="-10" width="11" height="20" rx="1" />
	  <rect className="probe-cannon-cap" x="26" y="-7" width="4" height="14" />

      <path className="probe-cannon-fin" d="M-33,-10 L-26,-10 L-29,-20 L-32,-20 Z" />
      <path className="probe-cannon-fin" d="M-33,10 L-26,10 L-29,20 L-32,20 Z" />
    </g>
  );
}

  return (
    <g className={`body-art body-art--${id}`}>
      <defs>
        <clipPath id={clipId}><circle r={radius} /></clipPath>
      </defs>
      {(id === 'timber-hearth' || id === 'giants-deep') && (
        <circle className="body-atmosphere" r={radius + 3.5} />
      )}
      <circle className="body-sphere" r={radius} />
      <g clipPath={`url(#${clipId})`}>
        {id === 'timber-hearth' && (
          <>
            <path className="terrain terrain--water" d="M-24,-5 C-9,-13 -2,-3 10,-8 C19,-12 24,-3 27,5 L27,25 L-27,25 Z" />
            <path className="terrain terrain--land" d="M-24,-2 C-14,-12 -6,-7 -4,1 C-1,10 10,4 15,10 C20,15 11,23 3,23 L-24,23 Z" />
            <path className="terrain terrain--river" d="M-8,-8 C-10,1 3,5 -2,17" />
            <circle className="terrain terrain--crater" cx="8" cy="-8" r="4.2" />
          </>
        )}
        {id === 'attlerock' && (
          <>
            <circle className="moon-crater" cx="-3" cy="-2" r="2.2" />
            <circle className="moon-crater" cx="3" cy="3" r="1.5" />
          </>
        )}
        {id === 'brittle-hollow' && (
          <>
            <circle className="brittle-core" r={radius * 0.48} />
            <path className="brittle-crack" d="M-21,-7 L-9,-4 L-4,5 L-13,18 M7,-21 L5,-9 L13,-2 L8,13 L18,20 M-18,-15 L-8,-9 L2,-13" />
          </>
        )}
        {id === 'hollows-lantern' && (
          <>
            <path className="lava-field" d="M-10,-5 L-2,-9 L3,-2 L10,-5 L12,4 L5,9 L-3,6 L-9,10 Z" />
            <path className="lava-channel" d="M-7,-7 L-2,0 L-5,8 M5,-8 L2,0 L8,5" />
          </>
        )}
        {id === 'giants-deep' && (
          <>
            <path className="storm-band storm-band--one" d="M-32,-14 C-14,-20 11,-7 33,-14 L33,-5 C13,1 -12,-10 -32,-3 Z" />
            <path className="storm-band storm-band--two" d="M-32,5 C-8,-2 10,13 33,4 L33,14 C11,22 -10,8 -32,16 Z" />
            <path className="storm-vortex" d="M-12,3 C-6,-5 8,-4 11,3 C14,10 4,15 -5,11 C-11,8 -7,2 0,3 C5,4 5,8 1,9" />
          </>
        )}
        {id === 'dark-bramble' && (
          <>
            <circle className="bramble-fog" cx="5" cy="-3" r={radius * 0.72} />
            <path className="bramble-fracture" d="M-25,-9 L-8,-5 L2,4 L18,1 L27,10 M-17,21 L-8,7 L-14,-7 M8,-25 L5,-9 L15,-1 L12,18" />
          </>
        )}
      </g>
      {id === 'dark-bramble' && (
        <g className="bramble-thorns">
          <path d="M-18,-19 L-28,-31 L-23,-20 M18,-18 L30,-27 L23,-15 M-25,8 L-38,14 L-25,14 M23,13 L36,20 L22,20 M-5,25 L-10,38 L1,27" />
        </g>
      )}
      <path className="body-shadow" d={`M0,-${radius} A${radius},${radius} 0 0 1 0,${radius} A${radius * 0.72},${radius} 0 0 0 0,-${radius} Z`} />
      <circle className="body-rim" r={radius} />
    </g>
  );
}

export const CelestialBody = forwardRef<SVGGElement, CelestialBodyProps>(function CelestialBody(
  { body, selected, hovered = false, onActivate, compact = false, idPrefix, hitRadius, labelFontSize, interactive = true, artworkRef, musicPulseKey, modelClock },
  ref,
) {
  const reactId = useId();
  const definitionPrefix = idPrefix ?? `body-${body.id}-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const radius = BODY_VISUAL_RADII[body.id];
  const resolvedHitRadius = hitRadius ?? BODY_HIT_RADII[body.id];
  const labelOffset = Math.max(compact ? 9 : 20, (labelFontSize ?? 10) * 0.9);
  const artwork = <BodyArtwork id={body.id} radius={radius} idPrefix={definitionPrefix} musicPulseKey={musicPulseKey} />;
  const labelY = compact ? -radius - labelOffset : radius + labelOffset;

  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onActivate(body.id, 'keyboard');
  };

  return (
    <g
      ref={ref}
      className={`celestial-entity${selected ? ' celestial-entity--selected' : ''}${hovered ? ' celestial-entity--hovered' : ''}`}
      data-body-id={body.id}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={`${body.name}, ${body.classification}`}
      aria-pressed={selected}
      onKeyDown={interactive ? onKeyDown : undefined}
    >
      <g className="body-visual" pointerEvents="none">
        <g ref={artworkRef}>
          {modelClock ? <AttlerockMapArtwork radius={radius} clock={modelClock}>{artwork}</AttlerockMapArtwork> : artwork}
        </g>
      </g>
      <text
        className="body-label"
        y={labelY}
        textAnchor="middle"
        style={labelFontSize === undefined ? undefined : { fontSize: labelFontSize }}
        onClick={interactive ? (event) => onActivate(body.id, 'label', { x: event.clientX, y: event.clientY }) : undefined}
      >
        {body.name}
      </text>
    </g>
  );
});
