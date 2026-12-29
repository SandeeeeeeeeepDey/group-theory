import { useEffect, useMemo, useRef } from 'react';
import { contrastingInk, type AxisKind, type ThemeConfig } from '../config/theme.ts';
import {
  AXIS_KIND_META,
  groupElementsByAxisPattern,
} from '../core/axisPatterns.ts';
import type {
  GroupDefinition,
  SubgroupClass,
  SubgroupInstance,
  SymmetryElement,
  ViewMode,
} from '../core/types.ts';
import { AxisBadge } from './AxisBadge.tsx';

interface InspectorPanelProps {
  group: GroupDefinition;
  subgroupClass: SubgroupClass;
  subgroup: SubgroupInstance;
  subgroupElements: readonly SymmetryElement[];
  filteredElements: readonly SymmetryElement[];
  availableKinds: readonly AxisKind[];
  axisKindFilter: 'all' | AxisKind;
  activeElement: SymmetryElement;
  viewMode: ViewMode;
  theme: ThemeConfig;
  onSelectElementById: (elementId: string) => void;
  onChangeAxisKindFilter: (next: 'all' | AxisKind) => void;
}

export function InspectorPanel({
  group,
  subgroupClass,
  subgroup,
  subgroupElements,
  filteredElements,
  availableKinds,
  axisKindFilter,
  activeElement,
  viewMode,
  theme,
  onSelectElementById,
  onChangeAxisKindFilter,
}: InspectorPanelProps) {
  const { axisConstruction, pattern } = activeElement;
  const activeChipRef = useRef<HTMLButtonElement | null>(null);

  const sections = useMemo(
    () => groupElementsByAxisPattern(filteredElements),
    [filteredElements],
  );

  // Count how many elements belong to each axis kind for filter pill badges
  const kindCounts = useMemo(() => {
    const map = new Map<AxisKind, number>();
    for (const el of subgroupElements) {
      const k = el.axisConstruction.kind;
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return map;
  }, [subgroupElements]);

  // Smoothly keep the active rotation chip visible while stepping with buttons or keys
  useEffect(() => {
    activeChipRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeElement.id, axisKindFilter, subgroup.id]);

  return (
    <aside className="inspector">
      <div className="inspector-scroll">
        {/* Current Symmetry Element */}
        <section className="element-hero">
          <div className="element-hero-top">
            <div className="element-cycle">{activeElement.cycleNotation}</div>
            <AxisBadge kind={axisConstruction.kind} label={axisConstruction.label} theme={theme} />
          </div>
          <p className="info-card-body">{activeElement.summary}</p>

          <div className="element-stats">
            <div className="stat-box">
              <div className="stat-label">Rotation</div>
              <div className="stat-value">{activeElement.angleLabel}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Order</div>
              <div className="stat-value">{activeElement.order}</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Class</div>
              <div className="stat-value" style={{ fontSize: 11 }}>
                {activeElement.conjugacyClass.split(' ')[0]}
              </div>
            </div>
          </div>

          {activeElement.order > 1 && (
            <div className="pattern-strip">
              <span
                className="pattern-strip-badge"
                style={{
                  backgroundColor: theme.axisColors[axisConstruction.kind],
                  color: contrastingInk(theme.axisColors[axisConstruction.kind]),
                }}
              >
                #{pattern.familyIndex}
              </span>
              <span className="pattern-strip-text">
                <strong>{AXIS_KIND_META[axisConstruction.kind].sectionTitle}</strong> ·{' '}
                {pattern.shortAxisLabel}
                <span className="pattern-strip-sub">
                  Axis {pattern.familyIndex} of {pattern.familyTotal} (clockwise from corner 1)
                </span>
              </span>
            </div>
          )}
        </section>

        {/* How the Axis is Made */}
        <section className="info-card">
          <h2 className="info-card-title">How This Axis Is Made</h2>
          <p className="info-card-body">
            <strong>{axisConstruction.label}:</strong> {axisConstruction.description}
          </p>
          {activeElement.order > 1 && (
            <p className="info-card-body" style={{ marginTop: 8, fontSize: 11.5 }}>
              <strong>Unit direction:</strong>{' '}
              <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                ({activeElement.axis.map((v) => v.toFixed(3)).join(', ')})
              </code>
            </p>
          )}
        </section>

        {/* Exact Permutation Mapping */}
        <section className="info-card">
          <h2 className="info-card-title">
            Permutation Action ({group.actionDomainLabel})
          </h2>
          <p className="info-card-body">{group.actionExplanation}</p>
          <div className="perm-table">
            {activeElement.permutation.map((target, idx) => {
              const isFixed = target === idx;
              return (
                <div
                  key={idx}
                  className={`perm-cell ${isFixed ? 'fixed' : ''}`}
                  title={isFixed ? `Symbol ${idx + 1} is fixed` : `${idx + 1} maps to ${target + 1}`}
                >
                  <span>{idx + 1}</span>
                  <span className="perm-arrow">↓</span>
                  <span style={{ color: isFixed ? 'var(--emerald)' : 'var(--cyan)' }}>
                    {target + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Elements grouped cleanly per type — sequential left-to-right, top-to-bottom */}
        <section className="info-card">
          <div className="section-label" style={{ marginBottom: 4 }}>
            <span>Elements in {subgroup.name}</span>
            <span>{subgroup.elementIds.length} rotations</span>
          </div>
          <p className="info-card-body" style={{ fontSize: 11.5 }}>
            {subgroupClass.geometricMeaning}
          </p>

          {availableKinds.length > 1 && (
            <div className="axis-filter-row" role="tablist" aria-label="Filter by axis type">
              <button
                type="button"
                role="tab"
                aria-selected={axisKindFilter === 'all'}
                className={`filter-pill ${axisKindFilter === 'all' ? 'active' : ''}`}
                onClick={() => onChangeAxisKindFilter('all')}
              >
                All ({subgroupElements.length})
              </button>
              {availableKinds.map((kind) => {
                const isActive = axisKindFilter === kind;
                const color = theme.axisColors[kind];
                return (
                  <button
                    key={kind}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`filter-pill ${isActive ? 'active' : ''}`}
                    style={
                      isActive
                        ? { borderColor: color, color, backgroundColor: `${color}1f` }
                        : undefined
                    }
                    onClick={() => onChangeAxisKindFilter(kind)}
                    title={AXIS_KIND_META[kind].hint}
                  >
                    <span className="filter-pill-dot" style={{ backgroundColor: color }} />
                    {AXIS_KIND_META[kind].shortLabel} ({kindCounts.get(kind) ?? 0})
                  </button>
                );
              })}
            </div>
          )}

          <div className="pattern-sections">
            {sections.map((section) => {
              const color = theme.axisColors[section.kind];
              const isIdentity = section.kind === 'identity';
              const flatElements = section.subPatterns.flatMap((sp) =>
                sp.axes.flatMap((ax) => ax.elements),
              );

              return (
                <div key={section.kind} className="pattern-section">
                  <div className="pattern-section-header">
                    <span className="pattern-section-title">
                      <span className="element-chip-dot" style={{ backgroundColor: color }} />
                      {section.meta.sectionTitle}
                    </span>
                    <span className="pattern-section-meta">
                      {isIdentity
                        ? '1'
                        : `${section.totalAxes} ${section.totalAxes === 1 ? 'axis' : 'axes'} · ${section.totalElements}`}
                    </span>
                  </div>

                  <div className="seq-grid">
                    {flatElements.map((el) => {
                      const isActive = el.id === activeElement.id;
                      return (
                        <button
                          key={el.id}
                          ref={isActive ? activeChipRef : undefined}
                          type="button"
                          className={`element-chip ${isActive ? 'active' : ''}`}
                          style={
                            isActive
                              ? {
                                  borderColor: color,
                                  backgroundColor: `${color}24`,
                                  boxShadow: `0 0 0 1px ${color}40 inset`,
                                }
                              : undefined
                          }
                          onClick={() => onSelectElementById(el.id)}
                          title={`${el.cycleNotation} · ${el.angleLabel} · #${el.pattern.familyIndex} ${el.pattern.shortAxisLabel}`}
                        >
                          {!isIdentity && (
                            <span
                              className="chip-index"
                              style={{
                                backgroundColor: isActive ? color : `${color}22`,
                                color: isActive ? contrastingInk(color) : color,
                              }}
                            >
                              {el.pattern.familyIndex}
                            </span>
                          )}
                          <span className="chip-cycle">{el.cycleNotation}</span>
                          {!isIdentity && el.order > 2 && (
                            <span className="chip-angle" style={{ color }}>
                              {el.angleLabel}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="keyboard-hint">
          {viewMode === 'fixed' ? 'Fixed view' : 'Referential view'} · ← / → element · ↑ / ↓ axis · F mode · Space play · R replay
        </div>
      </div>
    </aside>
  );
}
