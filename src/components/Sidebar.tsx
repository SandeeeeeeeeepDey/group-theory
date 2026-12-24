import { ChevronDown, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GroupDefinition, SubgroupInstance } from '../core/types.ts';

interface SidebarProps {
  groups: readonly GroupDefinition[];
  activeGroup: GroupDefinition;
  activeSubgroup: SubgroupInstance;
  onSelectGroup: (groupId: string) => void;
  onSelectSubgroup: (subgroupId: string) => void;
}

export function Sidebar({
  groups,
  activeGroup,
  activeSubgroup,
  onSelectGroup,
  onSelectSubgroup,
}: SidebarProps) {
  const findClassKey = (subgroupId: string) =>
    activeGroup.subgroupClasses.find((c) => c.subgroups.some((s) => s.id === subgroupId))?.key ??
    activeGroup.subgroupClasses[0]?.key;

  const [expandedClass, setExpandedClass] = useState<string>(() => findClassKey(activeSubgroup.id));

  useEffect(() => {
    setExpandedClass(findClassKey(activeSubgroup.id));
  }, [activeGroup.id, activeSubgroup.id]);

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand-row">
          <h1 className="brand-title">A₄ &amp; A₅ Symmetry</h1>
          <span className="brand-badge">3D Lab</span>
        </div>
        <p className="brand-subtitle">
          Tetrahedron &amp; icosahedron permutations, axes &amp; subgroups
        </p>
      </div>

      <div className="group-switcher" role="tablist" aria-label="Symmetry groups">
        {groups.map((group) => {
          const isActive = group.id === activeGroup.id;
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`group-tab ${isActive ? 'active' : ''}`}
              onClick={() => onSelectGroup(group.id)}
            >
              <span className="group-tab-symbol">{group.symbol}</span>
              <span className="group-tab-meta">
                {group.shortName} · |G| = {group.order}
              </span>
            </button>
          );
        })}
      </div>

      <div className="sidebar-scroll">
        <div className="group-theorem-card">{activeGroup.keyTheoremNote}</div>

        <div className="section-label">
          <span>Subgroup Classes</span>
          <span>
            {activeGroup.totalSubgroups} total · {activeGroup.subgroupClasses.length} classes
          </span>
        </div>

        <div className="subgroup-class-list">
          {activeGroup.subgroupClasses.map((cls) => {
            const isExpanded = expandedClass === cls.key;
            const containsActive = cls.subgroups.some((s) => s.id === activeSubgroup.id);
            return (
              <div
                key={cls.key}
                className={`class-card ${isExpanded || containsActive ? 'expanded' : ''}`}
              >
                <button
                  type="button"
                  className="class-card-header"
                  onClick={() => {
                    setExpandedClass(isExpanded ? '' : cls.key);
                    if (!containsActive && cls.subgroups.length > 0) {
                      onSelectSubgroup(cls.subgroups[0].id);
                    }
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="class-name-row">
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <span className="class-name">{cls.name}</span>
                    </div>
                    <div className="class-meta-sub">
                      |H| = {cls.order} · index {cls.index} · {cls.subgroups.length}{' '}
                      {cls.subgroups.length === 1 ? 'copy' : 'copies'}
                    </div>
                  </div>
                  <span className={`pill ${cls.isNormal ? 'pill-normal' : 'pill-order'}`}>
                    {cls.isNormal ? 'Normal' : `×${cls.subgroups.length}`}
                  </span>
                </button>

                {isExpanded && (
                  <div className="class-body">
                    <p className="class-note">
                      <strong>Geometry:</strong> {cls.geometricMeaning}
                    </p>
                    <p className="class-note">{cls.note}</p>

                    <div className="copy-grid">
                      {cls.subgroups.map((sg) => (
                        <button
                          key={sg.id}
                          type="button"
                          className={`copy-btn ${sg.id === activeSubgroup.id ? 'active' : ''}`}
                          onClick={() => onSelectSubgroup(sg.id)}
                          title={`${sg.name} — ${sg.copyLabel}`}
                        >
                          <span className="copy-btn-title">{sg.name}</span>
                          <span className="copy-btn-sub">{sg.copyLabel}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

