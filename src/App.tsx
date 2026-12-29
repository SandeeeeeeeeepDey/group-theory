import {
  Anchor,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  Ghost,
  Layers,
  Moon,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Route,
  Sun,
  Tag,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GroupViewport3D, type FrameSelection } from './components/GroupViewport3D.tsx';
import { InspectorPanel } from './components/InspectorPanel.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { THEMES, type AxisKind, type ThemeId } from './config/theme.ts';
import {
  AXIS_KIND_META,
  getAdjacentAxisElementIndex,
  getAvailableAxisKinds,
  getDistinctAxesInOrder,
} from './core/axisPatterns.ts';
import { GROUP_REGISTRY, getGroupById } from './core/registry.ts';
import type { ViewMode } from './core/types.ts';

export function App() {
  const [groupId, setGroupId] = useState<string>('a4');
  const activeGroup = useMemo(() => getGroupById(groupId), [groupId]);

  const [themeId, setThemeId] = useState<ThemeId>('3b1b');
  const activeTheme = THEMES[themeId];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId);
  }, [themeId]);

  const [subgroupId, setSubgroupId] = useState<string>(() => activeGroup.defaultSubgroupId);
  const [axisKindFilter, setAxisKindFilter] = useState<'all' | AxisKind>('all');
  const [elementIndex, setElementIndex] = useState<number>(1); // Start on first non-trivial rotation
  const [animationTrigger, setAnimationTrigger] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // View mode: 'fixed' keeps the polyhedron still with patterned axes; 'referential' animates rotation
  const [viewMode, setViewMode] = useState<ViewMode>('fixed');

  // Viewport overlays
  const [showGhost, setShowGhost] = useState<boolean>(true);
  const [showAllSubgroupAxes, setShowAllSubgroupAxes] = useState<boolean>(false);
  const [showPatternGuides, setShowPatternGuides] = useState<boolean>(true);
  const [showVertexLabels, setShowVertexLabels] = useState<boolean>(true);
  const [frameSelection, setFrameSelection] = useState<FrameSelection>('none');
  const [frameMenuOpen, setFrameMenuOpen] = useState<boolean>(false);
  const frameMenuRef = useRef<HTMLDivElement | null>(null);

  const { subgroupClass, subgroup } = useMemo(() => {
    for (const cls of activeGroup.subgroupClasses) {
      const found = cls.subgroups.find((s) => s.id === subgroupId);
      if (found) return { subgroupClass: cls, subgroup: found };
    }
    const fallbackClass = activeGroup.subgroupClasses[activeGroup.subgroupClasses.length - 1];
    return { subgroupClass: fallbackClass, subgroup: fallbackClass.subgroups[0] };
  }, [activeGroup, subgroupId]);

  // All elements of the active subgroup in canonical geometric-pattern order
  const subgroupElements = useMemo(
    () => subgroup.elementIds.map((id) => activeGroup.elementMap.get(id)!),
    [activeGroup, subgroup],
  );

  const availableKinds = useMemo(
    () => getAvailableAxisKinds(subgroupElements),
    [subgroupElements],
  );

  const effectiveFilter: 'all' | AxisKind =
    axisKindFilter !== 'all' && availableKinds.includes(axisKindFilter)
      ? axisKindFilter
      : 'all';

  const filteredElements = useMemo(
    () =>
      effectiveFilter === 'all'
        ? subgroupElements
        : subgroupElements.filter((el) => el.axisConstruction.kind === effectiveFilter),
    [subgroupElements, effectiveFilter],
  );

  const safeIndex = Math.min(elementIndex, Math.max(0, filteredElements.length - 1));
  const activeElement = filteredElements[safeIndex] ?? subgroupElements[0];

  const distinctFilteredAxes = useMemo(
    () => getDistinctAxesInOrder(filteredElements),
    [filteredElements],
  );

  const activeAxisPosition = useMemo(() => {
    if (activeElement.order === 1) return -1;
    return distinctFilteredAxes.findIndex((ax) => ax.axisId === activeElement.pattern.axisId);
  }, [distinctFilteredAxes, activeElement]);

  const handleSelectGroup = useCallback((nextId: string) => {
    const nextGroup = getGroupById(nextId);
    setGroupId(nextId);
    setSubgroupId(nextGroup.defaultSubgroupId);
    setAxisKindFilter('all');
    setElementIndex(1);
    setIsPlaying(false);
    setShowVertexLabels(nextGroup.geometry.labelVertices);
    setFrameSelection(nextId === 'a5' ? 'all' : 'none');
    setFrameMenuOpen(false);
    setAnimationTrigger((c) => c + 1);
  }, []);

  const handleSelectSubgroup = useCallback((nextSubgroupId: string) => {
    setSubgroupId(nextSubgroupId);
    setAxisKindFilter('all');
    setElementIndex(1);
    setIsPlaying(false);
    setAnimationTrigger((c) => c + 1);
  }, []);

  const handleChangeAxisKindFilter = useCallback((next: 'all' | AxisKind) => {
    setAxisKindFilter(next);
    setElementIndex(0);
    setIsPlaying(false);
    setAnimationTrigger((c) => c + 1);
  }, []);

  const handleSelectElementById = useCallback(
    (elementId: string) => {
      const idx = filteredElements.findIndex((el) => el.id === elementId);
      if (idx !== -1) {
        setElementIndex(idx);
        setAnimationTrigger((c) => c + 1);
      }
    },
    [filteredElements],
  );

  const handleNext = useCallback(() => {
    setElementIndex((prev) => (prev + 1) % filteredElements.length);
    setAnimationTrigger((c) => c + 1);
  }, [filteredElements.length]);

  const handlePrev = useCallback(() => {
    setElementIndex(
      (prev) => (prev - 1 + filteredElements.length) % filteredElements.length,
    );
    setAnimationTrigger((c) => c + 1);
  }, [filteredElements.length]);

  const handleNextAxis = useCallback(() => {
    setElementIndex((prev) => getAdjacentAxisElementIndex(filteredElements, prev, 1));
    setAnimationTrigger((c) => c + 1);
  }, [filteredElements]);

  const handlePrevAxis = useCallback(() => {
    setElementIndex((prev) => getAdjacentAxisElementIndex(filteredElements, prev, -1));
    setAnimationTrigger((c) => c + 1);
  }, [filteredElements]);

  // Close frame context menu on outside click or Escape
  useEffect(() => {
    if (!frameMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (frameMenuRef.current && !frameMenuRef.current.contains(e.target as Node)) {
        setFrameMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFrameMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [frameMenuOpen]);

  const handleCycleFrames = useCallback(() => {
    const frames = activeGroup.geometry.frames;
    if (!frames || frames.length === 0) return;
    setFrameMenuOpen(false);
    setFrameSelection((prev) => {
      if (prev === 'none') return 'all';
      if (prev === 'all') return frames[0].label;
      const idx = frames.findIndex((f) => f.label === prev);
      if (idx === -1 || idx === frames.length - 1) return 'none';
      return frames[idx + 1].label;
    });
  }, [activeGroup.geometry.frames]);

  const handleToggleViewMode = useCallback(() => {
    setViewMode((prev) => (prev === 'fixed' ? 'referential' : 'fixed'));
    setAnimationTrigger((c) => c + 1);
  }, []);

  const handleReplay = useCallback(() => {
    setAnimationTrigger((c) => c + 1);
  }, []);

  // Auto-play timer stepping smoothly through the active list
  useEffect(() => {
    if (!isPlaying) return;
    const stepMs =
      viewMode === 'fixed'
        ? activeTheme.motion.fixedSweepDurationMs + activeTheme.motion.autoplayPauseMs
        : activeTheme.motion.rotationDurationMs + activeTheme.motion.autoplayPauseMs;
    const interval = window.setInterval(() => {
      handleNext();
    }, stepMs);
    return () => window.clearInterval(interval);
  }, [isPlaying, handleNext, activeTheme, viewMode]);

  // Keyboard shortcuts: ← / → element, ↑ / ↓ axis, F view mode, Space play/pause, R replay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNextAxis();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrevAxis();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'r') {
        handleReplay();
      } else if (e.key.toLowerCase() === 'f') {
        handleToggleViewMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, handleNextAxis, handlePrevAxis, handleReplay, handleToggleViewMode]);

  const activeKindMeta = AXIS_KIND_META[activeElement.axisConstruction.kind];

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
          subgroupElements={subgroupElements}
          activeElement={activeElement}
          animationTrigger={animationTrigger}
          viewMode={viewMode}
          showGhost={showGhost}
          showAllSubgroupAxes={showAllSubgroupAxes}
          showPatternGuides={showPatternGuides}
          showVertexLabels={showVertexLabels}
          frameSelection={frameSelection}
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
              {activeElement.order > 1 ? (
                <>
                  {activeKindMeta.shortLabel} · Axis {activeElement.pattern.familyIndex}/
                  {activeElement.pattern.familyTotal} · {activeElement.pattern.shortAxisLabel}
                </>
              ) : (
                <>Order {subgroup.elementIds.length} · Identity pose</>
              )}
            </div>
          </div>

          <div className="hud-toggles">
            <button
              type="button"
              className={`toggle-btn ${viewMode === 'referential' ? 'active' : ''}`}
              onClick={handleToggleViewMode}
              title={
                viewMode === 'fixed'
                  ? 'Switch to Referential mode (polyhedron rotates from reference wireframe) (F)'
                  : 'Switch to Fixed mode (polyhedron stays still while axes step in pattern) (F)'
              }
              aria-label="Toggle Fixed and Referential view mode"
            >
              {viewMode === 'fixed' ? (
                <>
                  <Anchor size={13} /> Fixed
                </>
              ) : (
                <>
                  <Orbit size={13} /> Referential
                </>
              )}
            </button>

            {viewMode === 'fixed' ? (
              <button
                type="button"
                className={`toggle-btn ${showPatternGuides ? 'active' : ''}`}
                onClick={() => setShowPatternGuides((v) => !v)}
                title="Show numbered axis badges and connecting traversal path for the current axis family"
              >
                <Route size={13} /> Pattern
              </button>
            ) : (
              <button
                type="button"
                className={`toggle-btn ${showGhost ? 'active' : ''}`}
                onClick={() => setShowGhost((v) => !v)}
                title="Show fixed reference wireframe at identity orientation"
              >
                <Ghost size={13} /> Reference
              </button>
            )}

            <button
              type="button"
              className={`toggle-btn icon-only ${showVertexLabels ? 'active' : ''}`}
              onClick={() => setShowVertexLabels((v) => !v)}
              title={showVertexLabels ? 'Hide vertex labels' : 'Show vertex labels'}
              aria-label="Toggle vertex labels"
            >
              <Tag size={14} />
            </button>

            <button
              type="button"
              className={`toggle-btn ${showAllSubgroupAxes ? 'active' : ''}`}
              onClick={() => setShowAllSubgroupAxes((v) => !v)}
              title="Show every rotation axis belonging to the selected subgroup (color-coded by axis type)"
            >
              <Compass size={13} /> All Axes
            </button>

            {activeGroup.geometry.frames && (
              <div className="frame-menu-wrap" ref={frameMenuRef}>
                <button
                  type="button"
                  className={`toggle-btn ${frameSelection !== 'none' ? 'active' : ''}`}
                  onClick={handleCycleFrames}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setFrameMenuOpen((open) => !open);
                  }}
                  title="Left-click: cycle None → All 5 → Frame #1–#5 · Right-click: pick a frame directly"
                >
                  {typeof frameSelection === 'number' ? (
                    <span
                      className="legend-dot"
                      style={{
                        backgroundColor: activeGroup.geometry.frames.find(
                          (f) => f.label === frameSelection,
                        )?.color,
                      }}
                    />
                  ) : (
                    <Layers size={13} />
                  )}
                  {frameSelection === 'none'
                    ? 'Frames'
                    : frameSelection === 'all'
                      ? '5 Frames'
                      : `Frame #${frameSelection}`}
                </button>

                {frameMenuOpen && (
                  <div className="frame-menu" role="menu" aria-label="Select orthogonal frame">
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={frameSelection === 'none'}
                      className={`frame-menu-item ${frameSelection === 'none' ? 'active' : ''}`}
                      onClick={() => {
                        setFrameSelection('none');
                        setFrameMenuOpen(false);
                      }}
                    >
                      <span className="frame-menu-dot empty" />
                      Off (None)
                    </button>
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={frameSelection === 'all'}
                      className={`frame-menu-item ${frameSelection === 'all' ? 'active' : ''}`}
                      onClick={() => {
                        setFrameSelection('all');
                        setFrameMenuOpen(false);
                      }}
                    >
                      <Layers size={12} />
                      All 5 Frames
                    </button>
                    <div className="frame-menu-divider" />
                    {activeGroup.geometry.frames.map((frame) => {
                      const active = frameSelection === frame.label;
                      return (
                        <button
                          key={frame.label}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          className={`frame-menu-item ${active ? 'active' : ''}`}
                          onClick={() => {
                            setFrameSelection(frame.label);
                            setFrameMenuOpen(false);
                          }}
                        >
                          <span
                            className="frame-menu-dot"
                            style={{ backgroundColor: frame.color }}
                          />
                          Frame #{frame.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className={`toggle-btn icon-only ${themeId === 'sketchbook' ? 'active' : ''}`}
              onClick={() => setThemeId((prev) => (prev === '3b1b' ? 'sketchbook' : '3b1b'))}
              title={
                themeId === 'sketchbook'
                  ? 'Switch to Night theme (3B1B Dark)'
                  : 'Switch to Day theme (Colourful Sketchbook)'
              }
              aria-label="Toggle Day and Night theme"
            >
              {themeId === 'sketchbook' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
        </div>

        {/* Bottom HUD playback controls + axis color legend */}
        <div className="stage-hud-bottom">
          <div className="playback-bar">
            {distinctFilteredAxes.length > 1 && (
              <button
                type="button"
                className="ctrl-btn"
                onClick={handlePrevAxis}
                title="Jump to previous distinct axis (↑)"
              >
                <ChevronsLeft size={15} /> Axis
              </button>
            )}
            <button
              type="button"
              className="ctrl-btn"
              onClick={handlePrev}
              title="Previous rotation (←)"
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <button
              type="button"
              className="ctrl-btn primary"
              onClick={handleNext}
              title="Next rotation in pattern order (→)"
            >
              Next <ChevronRight size={15} />
            </button>
            {distinctFilteredAxes.length > 1 && (
              <button
                type="button"
                className="ctrl-btn"
                onClick={handleNextAxis}
                title="Jump to next distinct axis (↓)"
              >
                Axis <ChevronsRight size={15} />
              </button>
            )}
            <button
              type="button"
              className="ctrl-btn"
              onClick={() => setIsPlaying((p) => !p)}
              title={isPlaying ? 'Pause autoplay (Space)' : 'Auto-play pattern (Space)'}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              type="button"
              className="ctrl-btn"
              onClick={handleReplay}
              title={
                viewMode === 'fixed'
                  ? 'Replay orbital bead sweep (R)'
                  : 'Replay rotation (R)'
              }
            >
              <RotateCcw size={14} />
            </button>
            <span className="step-counter">
              {activeAxisPosition >= 0 && distinctFilteredAxes.length > 1
                ? `Axis ${activeAxisPosition + 1}/${distinctFilteredAxes.length} · `
                : ''}
              {safeIndex + 1} / {filteredElements.length}
            </span>
          </div>

          <div className="stage-legend">
            {activeGroup.id === 'a4' ? (
              <>
                <span className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: activeTheme.axisColors['vertex-to-face'] }}
                  />
                  Vertex → Face (120°)
                </span>
                <span className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: activeTheme.axisColors['edge-midpoint'] }}
                  />
                  Opposite Edges (180°)
                </span>
              </>
            ) : (
              <>
                <span className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: activeTheme.axisColors['vertex-to-vertex'] }}
                  />
                  Vertices (72° / 144°)
                </span>
                <span className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: activeTheme.axisColors['face-to-face'] }}
                  />
                  Faces (120°)
                </span>
                <span className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: activeTheme.axisColors['edge-midpoint'] }}
                  />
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
        subgroupElements={subgroupElements}
        filteredElements={filteredElements}
        availableKinds={availableKinds}
        axisKindFilter={effectiveFilter}
        activeElement={activeElement}
        viewMode={viewMode}
        theme={activeTheme}
        onSelectElementById={handleSelectElementById}
        onChangeAxisKindFilter={handleChangeAxisKindFilter}
      />
    </div>
  );
}
export default App;
