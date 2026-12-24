# A4 & A5 Symmetry Groups — Interactive 3D Tetrahedron & Icosahedron Visualizer

🎥 **Demo video:** [A4-and-A5-Symmetry-Groups-Tetrahedron-Icosahedron-Subgroups-3D-Visualizer.mp4](./A4-and-A5-Symmetry-Groups-Tetrahedron-Icosahedron-Subgroups-3D-Visualizer.mp4)

An interactive, **3Blue1Brown-inspired 3D group theory visualizer** to explore every permutation, rotation axis, geometric axis construction, and subgroup of:

- **A₄ (Order 12)** — Rotational symmetries of the **Regular Tetrahedron** acting on its 4 vertices (**all 10 subgroups** across 5 conjugacy classes).
- **A₅ (Order 60)** — Rotational symmetries of the **Regular Icosahedron** acting faithfully on its **5 orthogonal edge-midpoint frames** (**all 59 subgroups** across 9 conjugacy classes).

> **Why this exists:** Finding a clean video that walks through *every* permutation and *every* subgroup of A₄ and A₅ with clear rotation axes is hard. This interactive visualizer lets you orbit freely in 3D, pick any subgroup, see exactly how each axis is built (vertex-to-face, opposite edge midpoints, opposite vertices, opposite faces), and step through every rotation with **Next / Prev / Auto-Play**.

**Search keywords:** group theory, alternating group A4, alternating group A5, tetrahedron symmetry group, icosahedron symmetry group, subgroup lattice, 3D math visualizer, 3Blue1Brown style, abstract algebra, rotational symmetries, Klein four-group V4.

---

## Visual Walkthrough

### Order-2 Rotation — Opposite Edge-Midpoint Axis (180°)
Connects the midpoints of two antipodal parallel edges, swapping four of the 5 orthogonal frames in two pairs while fixing the fifth.

![A5 order-2 180-degree rotation about opposite edge midpoints](assets/screenshots/a5-order-2-edge-midpoint-axis.png)

### Order-3 Rotation — Opposite Face-Centroid Axis (±120°)
Passes through the centroids of two opposite equilateral triangular faces, cycling three of the 5 orthogonal frames.

![A5 order-3 120-degree rotation about opposite face centroids](assets/screenshots/a5-order-3-face-centroid-axis.png)

### Order-5 Rotation — Opposite Vertex Axis (±72°, ±144°)
Connects two antipodal vertices (each shared by 5 triangular faces), cycling all 5 orthogonal frames in a single 5-cycle.

![A5 order-5 rotation about opposite vertices](assets/screenshots/a5-order-5-vertex-axis.png)

### Subgroup Explorer — A₄ Embedded Inside A₅
Select any conjugacy class and copy in the left sidebar — here, one of the 5 copies of **A₄** fixing orthogonal Frame #1 — and step through all of its rotations with **Next / Prev / Play**.

![A4 subgroup embedded inside A5 icosahedron visualizer](assets/screenshots/a5-subgroup-a4-embedded.png)

---

## Folder Structure

One clean folder per group under `src/groups/`:

```text
src/
├── config/
│   └── theme.ts              # 3Blue1Brown-inspired colors, axis palette & motion timing
├── core/
│   ├── types.ts              # Shared mathematical & UI contracts
│   ├── math3d.ts             # Vector, matrix & Rodrigues rotation helpers
│   ├── permutation.ts        # Cycle notation, composition, parity & order
│   ├── groupEngine.ts        # Closure, subgroup discovery, conjugacy & normality
│   └── registry.ts           # Central group registry (add a new group in 1 line)
├── groups/
│   ├── a4/                   # Regular Tetrahedron / A₄ (order 12, 10 subgroups)
│   │   ├── geometry.ts
│   │   ├── elements.ts
│   │   ├── subgroups.ts
│   │   └── index.ts
│   └── a5/                   # Regular Icosahedron / A₅ (order 60, 59 subgroups)
│       ├── geometry.ts
│       ├── elements.ts
│       ├── subgroups.ts
│       └── index.ts
├── components/
│   ├── GroupViewport3D.tsx   # Three.js interactive 3D viewport + rotation arcs
│   ├── Sidebar.tsx           # Group switcher & conjugacy-class subgroup selector
│   ├── InspectorPanel.tsx    # Active element, "how the axis is made" & element grid
│   └── AxisBadge.tsx
├── styles/
│   ├── tokens.css
│   └── app.css
├── App.tsx
└── main.tsx
```

## Quick Start

```bash
npm install
npm run verify:math   # Proves A₄ & A₅ isomorphism, evenness, subgroup & normality invariants
npm run dev           # Starts the interactive 3D webapp
```

## Adding a New Group (e.g., S₄, D₆, O)

1. Create a new folder `src/groups/<id>/` with `geometry.ts`, `elements.ts`, `subgroups.ts`, and `index.ts` exporting a `GroupDefinition`.
2. Import it and append it to `GROUP_REGISTRY` in `src/core/registry.ts`.
3. Run `npm run verify:math` to automatically verify closure, uniqueness, and matrix-permutation isomorphism.
