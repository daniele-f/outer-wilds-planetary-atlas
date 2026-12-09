import type { ArtworkMode } from '../types/celestial';
import { useEffect, useRef, useState } from 'react';
import { BACKGROUND_PRESETS, backgroundPresetLabel, type BackgroundPreset } from './Starfield';

type SettingsMenuProps = Readonly<{
  open: boolean;
  panelOpen: boolean;
  orbitsHidden: boolean;
  labelsHidden: boolean;
  showFps: boolean;
  spoilersEnabled: boolean;
  musicAutoplayEnabled: boolean;
  artworkMode: ArtworkMode;
  backgroundPreset: BackgroundPreset;
  onToggleOpen: () => void;
  onRequestClose: () => void;
  onToggleOrbits: () => void;
  onToggleLabels: () => void;
  onToggleFps: () => void;
  onToggleSpoilers: () => void;
  onToggleMusicAutoplay: () => void;
  onChangeArtwork: (mode: ArtworkMode) => void;
  onChangeBackground: (preset: BackgroundPreset) => void;
}>;

function SettingSwitch({ label, checked, onToggle, className }: Readonly<{
  label: string;
  checked: boolean;
  onToggle: () => void;
  className?: string;
}>) {
  return (
    <button className={className} type="button" role="switch" aria-checked={checked} onClick={onToggle}>
      {label}<span aria-hidden="true" className="settings-switch-track" />
    </button>
  );
}

export function SettingsMenu({
  open,
  panelOpen,
  orbitsHidden,
  labelsHidden,
  showFps,
  onToggleOpen,
  onRequestClose,
  onToggleOrbits,
  onToggleLabels,
  onToggleFps,
  onToggleSpoilers,
  musicAutoplayEnabled,
  onToggleMusicAutoplay,
  artworkMode,
  onChangeArtwork,
  backgroundPreset,
  onChangeBackground,
  spoilersEnabled,
}: SettingsMenuProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [backgroundModalOpen, setBackgroundModalOpen] = useState(false);

  useEffect(() => {
    if (!open) setBackgroundModalOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) onRequestClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [onRequestClose, open]);

  return (
    <div ref={rootRef} className="atlas-settings">
      <button
        className={`atlas-settings__trigger${panelOpen ? ' atlas-settings__trigger--panel-open' : ''}`}
        type="button"
        aria-label="Map settings"
        aria-expanded={open}
        title="Map settings"
        onClick={onToggleOpen}
      >
        <span aria-hidden="true">⚙</span>
      </button>
      {open ? (
        <div className={`atlas-settings__menu${panelOpen ? ' atlas-settings__menu--panel-open' : ''}`} role="group" aria-label="Map display settings">
          <SettingSwitch label="Planet names" checked={!labelsHidden} onToggle={onToggleLabels} />
          <SettingSwitch label="Orbit lines" checked={!orbitsHidden} onToggle={onToggleOrbits} />
          <SettingSwitch label="FPS counter" checked={showFps} onToggle={onToggleFps} />
          <SettingSwitch label="Autoplay music" checked={musicAutoplayEnabled} onToggle={onToggleMusicAutoplay} />
          <fieldset className="artwork-selector">
            <legend>Current artwork</legend>
            <div className="artwork-options">
              {(['default', 'alternative', '3d'] as const).map(mode => (
                <label key={mode}>
                  <input type="radio" name="current-artwork" value={mode} checked={artworkMode === mode}
                    onChange={() => onChangeArtwork(mode)} />
                  <span>{mode === '3d' ? '3D' : mode === 'default' ? 'Default' : 'Alternative'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <button type="button" onClick={() => setBackgroundModalOpen(true)}>
            <span aria-hidden="true">◌</span><span>Change background</span>
          </button>
          <SettingSwitch className="atlas-settings__spoiler-option" label="Show spoilers" checked={spoilersEnabled} onToggle={onToggleSpoilers} />
        </div>
      ) : null}
      {backgroundModalOpen ? <div className="background-modal-backdrop" onPointerDown={() => setBackgroundModalOpen(false)}>
        <div className="background-modal" role="dialog" aria-modal="true" aria-label="Choose background" onPointerDown={(event) => event.stopPropagation()}>
          <div className="background-modal__header"><h2>Choose background</h2><button type="button" aria-label="Close background chooser" onClick={() => setBackgroundModalOpen(false)}>×</button></div>
          <div className="background-modal__grid">
            {BACKGROUND_PRESETS.map((preset) => <button key={preset} className={`background-option background-option--${preset}${backgroundPreset === preset ? ' background-option--active' : ''}`} type="button" aria-pressed={backgroundPreset === preset} onClick={() => onChangeBackground(preset)}><svg viewBox="0 0 160 90" aria-hidden="true"><rect width="160" height="90" /><circle cx="28" cy="24" r="1.3" /><circle cx="116" cy="20" r="1" /><circle cx="84" cy="62" r="1.2" /><ellipse cx="46" cy="46" rx="42" ry="24" /><ellipse cx="124" cy="62" rx="32" ry="18" /></svg><span>{backgroundPresetLabel(preset)}</span></button>)}
          </div>
        </div>
      </div> : null}
    </div>
  );
}
