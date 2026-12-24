import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Ghost,
  Layers,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GroupViewport3D } from './components/GroupViewport3D.tsx';
import { InspectorPanel } from './components/InspectorPanel.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { THEMES, type ThemeId } from './config/theme.ts';
import { GROUP_REGISTRY, getGroupById } from './core/registry.ts';

export function App() {
  const [groupId, setGroupId] = useState<string>('a4');
  const activeGroup = useMemo(() => getGroupById(groupId), [groupId]);

  const [themeId, setThemeId] = useState<ThemeId>('sketchbook');
  const activeTheme = THEMES[themeId];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId);
  }, [themeId]);

  const [subgroupId, setSubgroupId] = useState<string>(() => activeGroup.defaultSubgroupId);
  const [elementIndex, setElementIndex] = useState<number>(1); // Start on first non-trivial rotation
  const [animationTrigger, setAnimationTrigger] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Viewport overlays
  const [showGhost, setShowGhost] = useState<boolean>(true);
  const [showAllSubgroupAxes, setShowAllSubgroupAxes] = useState<boolean>(false);
  const [showFrames, setShowFrames] = useState<boolean>(false);

  const { subgroupClass, subgroup } = useMemo(() => {
    for (const cls of activeGroup.subgroupClasses) {
      const found = cls.subgroups.find((s) => s.id === subgroupId);
      if (found) return { subgroupClass: cls, subgroup: found };
    }
    const fallbackClass = activeGroup.subgroupClasses[activeGroup.subgroupClasses.length - 1];
    return { subgroupClass: fallbackClass, subgroup: fallbackClass.subgroups[0] };
  }, [activeGroup, subgroupId]);

  const safeIndex = Math.min(elementIndex, Math.max(0, subgroup.elementIds.length - 1));
  const activeElement = activeGroup.elementMap.get(subgroup.elementIds[safeIndex])!;

  const handleSelectGroup = useCallback((nextId: string) => {
    const nextGroup = getGroupById(nextId);
    setGroupId(nextId);
    setSubgroupId(nextGroup.defaultSubgroupId);
    setElementIndex(1);
    setIsPlaying(false);
    setShowFrames(nextId === 'a5');
    setAnimationTrigger((c) => c + 1);
  }, []);

  const handleSelectSubgroup = useCallback((nextSubgroupId: string) => {
    setSubgroupId(nextSubgroupId);
    setElementIndex(1);
    setIsPlaying(false);
    setAnimationTrigger((c) => c + 1);
  }, []);

  const handleSelectElement = useCallback((idx: number) => {
    setElementIndex(idx);
    setAnimationTrigger((c) => c + 1);
  }, []);

  const handleNext = useCallback(() => {
    setElementIndex((prev) => (prev + 1) % subgroup.elementIds.length);
    setAnimationTrigger((c) => c + 1);
  }, [subgroup.elementIds.length]);

  const handlePrev = useCallback(() => {
    setElementIndex(
      (prev) => (prev - 1 + subgroup.elementIds.length) % subgroup.elementIds.length,
    );
    setAnimationTrigger((c) => c + 1);
  }, [subgroup.elementIds.length]);

  const handleReplay = useCallback(() => {
    setAnimationTrigger((c) => c + 1);
  }, []);

  // Auto-play timer stepping smoothly through the active subgroup
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      handleNext();
    }, activeTheme.motion.rotationDurationMs + activeTheme.motion.autoplayPauseMs);
    return () => window.clearInterval(interval);
  }, [isPlaying, handleNext, activeTheme]);

  // Keyboard shortcuts: ← / → step, Space play/pause, R replay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'r') {
        handleReplay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, handleReplay]);

  return (
    <div className="app-shell">
      <Sidebar
        groups={GROUP_REGISTRY}
        activeGroup={activeGroup}
        activeSubgroup={subgroup}
        onSelectGroup={handleSelectGroup}
        onSelectSubgroup={handleSelectSubgroup}
      />

      <main className="stage">
        <GroupViewport3D
          group={activeGroup}
          subgroup={subgroup}
          activeElement={activeElement}
          animationTrigger={animationTrigger}
          showGhost={showGhost}
          showAllSubgroupAxes={showAllSubgroupAxes}
          showFrames={showFrames}
          theme={activeTheme}
        />

        {/* Top HUD overlay */}
        <div className="stage-hud-top">
          <div className="hud-chip-group">
            <div className="hud-title">
              <span>{activeGroup.title}</span>
              <span className="pill pill-order">{activeGroup.polyhedronName}</span>
            </div>
            <div className="hud-subtitle">
              Subgroup: <strong style={{ color: 'var(--cyan)' }}>{subgroup.name}</strong> ·{' '}
              {subgroup.copyLabel} · Order {subgroup.elementIds.length}
            </div>
          </div>

          <div className="hud-toggles">
            <button
              type="button"
              className={`toggle-btn ${themeId === 'sketchbook' ? 'active' : ''}`}
              onClick={() => setThemeId((prev) => (prev === '3b1b' ? 'sketchbook' : '3b1b'))}
              title={
                themeId === 'sketchbook'
                  ? 'Switch to Night theme (3B1B Dark)'
                  : 'Switch to Day theme (Colourful Sketchbook)'
              }
              aria-label="Toggle Day and Night theme"
            >
              {themeId === 'sketchbook' ? (
                <>
                  <Sun size={13} /> Day
                </>
              ) : (
                <>
                  <Moon size={13} /> Night
                </>
              )}
            </button>
            <button
              type="button"
              className={`toggle-btn ${showGhost ? 'active' : ''}`}
              onClick={() => setShowGhost((v) => !v)}
              title="Show fixed reference wireframe at identity orientation"
            >
              <Ghost size={13} /> Reference
            </button>
            <button
              type="button"
              className={`toggle-btn ${showAllSubgroupAxes ? 'active' : ''}`}
              onClick={() => setShowAllSubgroupAxes((v) => !v)}
              title="Show every rotation axis belonging to the selected subgroup"
            >
              <Compass size={13} /> All Axes
            </button>
            {activeGroup.geometry.frames && (
              <button
                type="button"
                className={`toggle-btn ${showFrames ? 'active' : ''}`}
                onClick={() => setShowFrames((v) => !v)}
                title="Show the 5 mutually orthogonal edge-midpoint frames permuted by A₅"
              >
                <Layers size={13} /> 5 Frames
              </button>
            )}
          </div>
        </div>

        {/* Bottom HUD playback controls + axis color legend */}
        <div className="stage-hud-bottom">
          <div className="playback-bar">
            <button type="button" className="ctrl-btn" onClick={handlePrev} title="Previous rotation (←)">
              <ChevronLeft size={15} /> Prev
            </button>
            <button
              type="button"
              className="ctrl-btn primary"
              onClick={handleNext}
              title="Next rotation in subgroup (→)"
            >
              Next <ChevronRight size={15} />
            </button>
            <button
              type="button"
              className="ctrl-btn"
              onClick={() => setIsPlaying((p) => !p)}
              title={isPlaying ? 'Pause autoplay (Space)' : 'Auto-play subgroup (Space)'}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button type="button" className="ctrl-btn" onClick={handleReplay} title="Replay rotation (R)">
              <RotateCcw size={14} />
            </button>
            <span className="step-counter">
              {safeIndex + 1} / {subgroup.elementIds.length}
            </span>
          </div>

          <div className="stage-legend">
            {activeGroup.id === 'a4' ? (
              <>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: activeTheme.axisColors['vertex-to-face'] }} />
                  Vertex → Face (120°)
                </span>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: activeTheme.axisColors['edge-midpoint'] }} />
                  Opposite Edges (180°)
                </span>
              </>
            ) : (
              <>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: activeTheme.axisColors['vertex-to-vertex'] }} />
                  Vertices (72° / 144°)
                </span>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: activeTheme.axisColors['face-to-face'] }} />
                  Faces (120°)
                </span>
                <span className="legend-item">
                  <span className="legend-dot" style={{ background: activeTheme.axisColors['edge-midpoint'] }} />
                  Edges (180°)
                </span>
              </>
            )}
          </div>
        </div>
      </main>

      <InspectorPanel
        group={activeGroup}
        subgroupClass={subgroupClass}
        subgroup={subgroup}
        activeElement={activeElement}
        theme={activeTheme}
        onSelectElement={handleSelectElement}
      />
    </div>
  );
}
export default App;

