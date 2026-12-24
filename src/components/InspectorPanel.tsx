import type { ThemeConfig } from '../config/theme.ts';
import type { GroupDefinition, SubgroupClass, SubgroupInstance, SymmetryElement } from '../core/types.ts';
import { AxisBadge } from './AxisBadge.tsx';

interface InspectorPanelProps {
  group: GroupDefinition;
  subgroupClass: SubgroupClass;
  subgroup: SubgroupInstance;
  activeElement: SymmetryElement;
  theme: ThemeConfig;
  onSelectElement: (index: number) => void;
}

export function InspectorPanel({
  group,
  subgroupClass,
  subgroup,
  activeElement,
  theme,
  onSelectElement,
}: InspectorPanelProps) {
  const { axisConstruction } = activeElement;
  const subgroupElements = subgroup.elementIds.map((id) => group.elementMap.get(id)!);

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

        {/* Subgroup Elements Selector */}
        <section className="info-card">
          <div className="section-label" style={{ marginBottom: 4 }}>
            <span>Elements in {subgroup.name}</span>
            <span>{subgroup.elementIds.length} rotations</span>
          </div>
          <p className="info-card-body" style={{ fontSize: 11.5 }}>
            {subgroupClass.geometricMeaning}
          </p>
          <div className="elements-grid">
            {subgroupElements.map((el, idx) => {
              const isActive = el.id === activeElement.id;
              const color = theme.axisColors[el.axisConstruction.kind];
              return (
                <button
                  key={el.id}
                  type="button"
                  className={`element-chip ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectElement(idx)}
                  title={`${el.cycleNotation} · ${el.angleLabel} · ${el.axisConstruction.label}`}
                >
                  <span className="element-chip-dot" style={{ backgroundColor: color }} />
                  {el.cycleNotation}
                </button>
              );
            })}
          </div>
        </section>

        <div className="keyboard-hint">
          Drag to orbit · Scroll to zoom · ← / → to step · Space to play
        </div>
      </div>
    </aside>
  );
}

