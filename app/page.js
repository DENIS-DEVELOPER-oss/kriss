'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

// ============================================================
// CONSTANTS
// ============================================================
const SPEEDS = { slow: 800, normal: 400, fast: 100 };

const CODE_LINEAR = [
  'función busquedaLineal(arr, objetivo):',
  '  para i = 0 hasta n-1:',
  '    si arr[i] == objetivo:',
  '      retornar i',
  '  retornar -1'
];

const CODE_BINARY = [
  'función busquedaBinaria(arr, objetivo):',
  '  izq = 0, der = n - 1',
  '  mientras izq <= der:',
  '    medio = (izq + der) / 2',
  '    si arr[medio] == objetivo:',
  '      retornar medio',
  '    si arr[medio] < objetivo:',
  '      izq = medio + 1',
  '    sino:',
  '      der = medio - 1',
  '  retornar -1'
];

const CODE_EXPONENTIAL = [
  'función busquedaExponencial(arr, objetivo):',
  '  si arr[0] == objetivo: retornar 0',
  '  i = 1',
  '  mientras i < n y arr[i] <= objetivo:',
  '    i = i * 2',
  '  izq = i/2, der = min(i, n-1)',
  '  // búsqueda binaria en [izq, der]',
  '  mientras izq <= der:',
  '    medio = (izq + der) / 2',
  '    si arr[medio] == objetivo: retornar medio',
  '    si arr[medio] < objetivo: izq = medio + 1',
  '    sino: der = medio - 1',
  '  retornar -1'
];

const TRACE_COLUMNS = {
  linear: [
    { key: 'step', label: '#' },
    { key: 'i', label: 'i' },
    { key: 'value', label: 'arr[i]' },
    { key: 'comp', label: 'Comparación' },
    { key: 'remaining', label: 'Restantes' },
    { key: 'action', label: 'Acción' }
  ],
  binary: [
    { key: 'step', label: '#' },
    { key: 'left', label: 'izq' },
    { key: 'right', label: 'der' },
    { key: 'mid', label: 'medio' },
    { key: 'value', label: 'arr[m]' },
    { key: 'comp', label: 'Comparación' },
    { key: 'size', label: 'tamaño' },
    { key: 'action', label: 'Acción' }
  ],
  exponential: [
    { key: 'step', label: '#' },
    { key: 'phase', label: 'Fase' },
    { key: 'idx', label: 'índice' },
    { key: 'value', label: 'valor' },
    { key: 'range', label: 'rango' },
    { key: 'size', label: 'tamaño' },
    { key: 'action', label: 'Acción' }
  ]
};

const PANEL_META = {
  linear: {
    id: '01',
    title: 'Búsqueda Lineal',
    complexity: 'O(n)',
    accent: '#3B82F6',
    description: 'Recorre elemento por elemento hasta encontrar el objetivo.'
  },
  binary: {
    id: '02',
    title: 'Búsqueda Binaria',
    complexity: 'O(log n)',
    accent: '#10B981',
    description: 'Divide el rango a la mitad en cada iteración.'
  },
  exponential: {
    id: '03',
    title: 'Búsqueda Exponencial',
    complexity: 'O(log n)',
    accent: '#F59E0B',
    description: 'Expande en potencias de 2 y aplica binaria en el rango.'
  }
};

// ============================================================
// HELPERS
// ============================================================
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function generateSortedArray(size) {
  const set = new Set();
  while (set.size < size) {
    set.add(Math.floor(Math.random() * (size * 5)) + 1);
  }
  return [...set].sort((a, b) => a - b);
}

function makePanel(arr) {
  return {
    states: new Array(arr.length).fill('idle'),
    pointers: {},
    activeLine: -1,
    status: 'En espera',
    statusClass: '',
    comparisons: 0,
    steps: 0,
    info: '—',
    trace: [],
    ranges: [],
    finished: false,
    result: null
  };
}

function createController() {
  return {
    paused: false,
    stopped: false,
    stepMode: false,
    stepResolver: null
  };
}

async function wait(ctrl, getSpeed, factor = 1) {
  if (ctrl.stopped) return;
  if (ctrl.stepMode) {
    await new Promise((resolve) => {
      ctrl.stepResolver = resolve;
    });
    ctrl.stepResolver = null;
    return;
  }
  let ms = Math.max(10, getSpeed() * factor);
  while (ms > 0 && !ctrl.stopped) {
    if (ctrl.paused) {
      await sleep(50);
      continue;
    }
    if (ctrl.stepMode) return;
    const chunk = Math.min(40, ms);
    await sleep(chunk);
    ms -= chunk;
  }
}

function beep(frequency = 880) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch (_) {}
}

// ============================================================
// ALGORITHMS
// ============================================================
async function linearSearch(arr, target, ctrl, update, getSpeed) {
  update((p) => ({ ...p, status: 'Buscando...', statusClass: 'running', activeLine: 0 }));
  await wait(ctrl, getSpeed, 0.5);

  for (let i = 0; i < arr.length; i++) {
    if (ctrl.stopped) return;

    const value = arr[i];
    const match = value === target;

    update((p) => {
      const states = [...p.states];
      for (let j = 0; j < i; j++) states[j] = 'visited';
      states[i] = 'current';
      const remaining = arr.length - i;
      return {
        ...p,
        states,
        activeLine: 1,
        pointers: { [i]: '▼ i' },
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `i = ${i}, arr[${i}] = ${value} · restantes ${remaining}`,
        trace: [
          ...p.trace,
          {
            step: p.trace.length + 1,
            i,
            value,
            comp: `${value} ${match ? '==' : '≠'} ${target}`,
            remaining,
            action: match ? 'Encontrado' : 'Avanzar'
          }
        ],
        ranges: [...p.ranges, { left: i, right: arr.length - 1, size: remaining }]
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 2 }));
    await wait(ctrl, getSpeed, 0.5);
    if (ctrl.stopped) return;

    if (match) {
      update((p) => {
        const states = [...p.states];
        states[i] = 'found';
        return {
          ...p,
          states,
          activeLine: 3,
          status: '¡Encontrado!',
          statusClass: 'found',
          info: `Encontrado en índice ${i}`,
          finished: true,
          result: { found: true, index: i }
        };
      });
      beep(880);
      return;
    }
  }

  update((p) => {
    const states = p.states.map(() => 'discarded');
    return {
      ...p,
      states,
      activeLine: 4,
      status: 'No encontrado',
      statusClass: 'not-found',
      info: 'Elemento no encontrado',
      pointers: {},
      finished: true,
      result: { found: false }
    };
  });
  beep(220);
}

async function binarySearch(arr, target, ctrl, update, getSpeed) {
  update((p) => ({ ...p, status: 'Buscando...', statusClass: 'running', activeLine: 0 }));
  await wait(ctrl, getSpeed, 0.5);

  let left = 0;
  let right = arr.length - 1;

  update((p) => ({
    ...p,
    activeLine: 1,
    pointers: { [left]: '◄L', [right]: 'R►' },
    info: `izq=${left}, der=${right}`
  }));
  await wait(ctrl, getSpeed, 0.8);

  while (left <= right) {
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 2 }));
    await wait(ctrl, getSpeed, 0.5);
    if (ctrl.stopped) return;

    const mid = Math.floor((left + right) / 2);
    const value = arr[mid];
    let compStr;
    let actionStr;
    if (value === target) {
      compStr = `${value} == ${target}`;
      actionStr = 'Encontrado';
    } else if (value < target) {
      compStr = `${value} < ${target}`;
      actionStr = 'izq = m+1';
    } else {
      compStr = `${value} > ${target}`;
      actionStr = 'der = m-1';
    }

    const lCaptured = left;
    const rCaptured = right;

    update((p) => {
      const states = [...p.states];
      for (let k = 0; k < arr.length; k++) {
        if (k < lCaptured || k > rCaptured) {
          if (states[k] !== 'discarded' && states[k] !== 'found') states[k] = 'discarded';
        } else {
          if (states[k] !== 'found') states[k] = 'idle';
        }
      }
      states[mid] = 'current';
      const pointers = {};
      pointers[lCaptured] = lCaptured === mid ? '◄L▼' : '◄L';
      pointers[mid] = pointers[mid] ? pointers[mid] + 'M' : '▼M';
      pointers[rCaptured] = rCaptured === mid ? '▼MR►' : pointers[rCaptured] ? pointers[rCaptured] + 'R►' : 'R►';
      const size = rCaptured - lCaptured + 1;
      return {
        ...p,
        states,
        activeLine: 3,
        pointers,
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `L=${lCaptured}, M=${mid}, R=${rCaptured} · tamaño ${size}`,
        trace: [
          ...p.trace,
          {
            step: p.trace.length + 1,
            left: lCaptured,
            right: rCaptured,
            mid,
            value,
            comp: compStr,
            size,
            action: actionStr
          }
        ],
        ranges: [...p.ranges, { left: lCaptured, right: rCaptured, size }]
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 4 }));
    await wait(ctrl, getSpeed, 0.5);

    if (value === target) {
      update((p) => {
        const states = [...p.states];
        states[mid] = 'found';
        return {
          ...p,
          states,
          activeLine: 5,
          status: '¡Encontrado!',
          statusClass: 'found',
          info: `Encontrado en índice ${mid}`,
          finished: true,
          result: { found: true, index: mid }
        };
      });
      beep(1046);
      return;
    }

    if (value < target) {
      update((p) => {
        const states = [...p.states];
        for (let k = left; k <= mid; k++) states[k] = 'discarded';
        return { ...p, states, activeLine: 6 };
      });
      await wait(ctrl, getSpeed, 0.4);
      update((p) => ({ ...p, activeLine: 7 }));
      await wait(ctrl, getSpeed, 0.4);
      left = mid + 1;
    } else {
      update((p) => {
        const states = [...p.states];
        for (let k = mid; k <= right; k++) states[k] = 'discarded';
        return { ...p, states, activeLine: 8 };
      });
      await wait(ctrl, getSpeed, 0.4);
      update((p) => ({ ...p, activeLine: 9 }));
      await wait(ctrl, getSpeed, 0.4);
      right = mid - 1;
    }
  }

  update((p) => ({
    ...p,
    activeLine: 10,
    status: 'No encontrado',
    statusClass: 'not-found',
    info: 'Elemento no encontrado',
    pointers: {},
    finished: true,
    result: { found: false }
  }));
  beep(220);
}

async function exponentialSearch(arr, target, ctrl, update, getSpeed) {
  const n = arr.length;
  update((p) => ({ ...p, status: 'Fase 1: expansión', statusClass: 'running', activeLine: 0 }));
  await wait(ctrl, getSpeed, 0.5);

  // arr[0] check
  {
    const value = arr[0];
    const match = value === target;
    update((p) => {
      const states = [...p.states];
      states[0] = 'current';
      return {
        ...p,
        states,
        activeLine: 1,
        pointers: { 0: '▼' },
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `arr[0] = ${value}`,
        trace: [
          ...p.trace,
          {
            step: p.trace.length + 1,
            phase: 'Expansión',
            idx: 0,
            value,
            range: '[0, 0]',
            size: 1,
            action: match ? 'Encontrado' : 'Siguiente (i=1)'
          }
        ],
        ranges: [...p.ranges, { left: 0, right: 0, size: 1 }]
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    if (match) {
      update((p) => {
        const states = [...p.states];
        states[0] = 'found';
        return {
          ...p,
          states,
          status: '¡Encontrado!',
          statusClass: 'found',
          info: 'Encontrado en índice 0',
          finished: true,
          result: { found: true, index: 0 }
        };
      });
      beep(1046);
      return;
    }

    update((p) => {
      const states = [...p.states];
      states[0] = 'visited';
      return { ...p, states, activeLine: 2 };
    });
    await wait(ctrl, getSpeed, 0.4);
  }

  let i = 1;
  let lastChecked = 0;
  while (i < n) {
    if (ctrl.stopped) return;

    const value = arr[i];
    const match = value === target;
    const overshoot = value > target;
    const iCap = i;

    update((p) => {
      const states = [...p.states];
      for (let k = 0; k < iCap; k++) if (states[k] === 'idle') states[k] = 'visited';
      states[iCap] = 'current';
      return {
        ...p,
        states,
        activeLine: 3,
        pointers: { [iCap]: `▼ i=${iCap}` },
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `Fase 1: i=${iCap}, arr[${iCap}]=${value}`,
        trace: [
          ...p.trace,
          {
            step: p.trace.length + 1,
            phase: 'Expansión',
            idx: iCap,
            value,
            range: `[0, ${iCap}]`,
            size: iCap + 1,
            action: match ? 'Encontrado' : overshoot ? 'Detener → Fase 2' : `i *= 2 (→${iCap * 2})`
          }
        ],
        ranges: [...p.ranges, { left: 0, right: iCap, size: iCap + 1 }]
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    lastChecked = i;
    if (match) {
      update((p) => {
        const states = [...p.states];
        states[iCap] = 'found';
        return {
          ...p,
          states,
          status: '¡Encontrado!',
          statusClass: 'found',
          info: `Encontrado en índice ${iCap}`,
          finished: true,
          result: { found: true, index: iCap }
        };
      });
      beep(1046);
      return;
    }
    if (overshoot) break;

    update((p) => ({ ...p, activeLine: 4 }));
    await wait(ctrl, getSpeed, 0.4);
    i *= 2;
  }

  // Phase 2: binary search
  let left = Math.floor(lastChecked / 2);
  let right = Math.min(lastChecked, n - 1);
  if (left < 1) left = 1;

  update((p) => {
    const states = p.states.map((s, idx) => {
      if (s === 'found') return s;
      if (idx < left || idx > right) return 'discarded';
      return 'idle';
    });
    return {
      ...p,
      states,
      activeLine: 5,
      status: 'Fase 2: binaria',
      statusClass: 'running',
      info: `Fase 2: binaria en [${left}, ${right}]`,
      pointers: { [left]: '◄L', [right]: 'R►' }
    };
  });
  await wait(ctrl, getSpeed, 0.8);

  while (left <= right) {
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 7 }));
    await wait(ctrl, getSpeed, 0.4);
    if (ctrl.stopped) return;

    const mid = Math.floor((left + right) / 2);
    const value = arr[mid];
    let compStr;
    let actionStr;
    if (value === target) {
      compStr = `${value} == ${target}`;
      actionStr = 'Encontrado';
    } else if (value < target) {
      compStr = `${value} < ${target}`;
      actionStr = 'izq = m+1';
    } else {
      compStr = `${value} > ${target}`;
      actionStr = 'der = m-1';
    }
    const lCaptured = left;
    const rCaptured = right;

    update((p) => {
      const states = [...p.states];
      for (let k = lCaptured; k <= rCaptured; k++) {
        if (states[k] === 'current') states[k] = 'idle';
      }
      states[mid] = 'current';
      const pointers = { [lCaptured]: '◄L', [mid]: '▼M', [rCaptured]: 'R►' };
      const size = rCaptured - lCaptured + 1;
      return {
        ...p,
        states,
        activeLine: 8,
        pointers,
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `L=${lCaptured}, M=${mid}, R=${rCaptured} · tamaño ${size}`,
        trace: [
          ...p.trace,
          {
            step: p.trace.length + 1,
            phase: 'Binaria',
            idx: mid,
            value,
            range: `[${lCaptured}, ${rCaptured}]`,
            size,
            action: actionStr
          }
        ],
        ranges: [...p.ranges, { left: lCaptured, right: rCaptured, size }]
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 9 }));
    await wait(ctrl, getSpeed, 0.4);

    if (value === target) {
      update((p) => {
        const states = [...p.states];
        states[mid] = 'found';
        return {
          ...p,
          states,
          status: '¡Encontrado!',
          statusClass: 'found',
          info: `Encontrado en índice ${mid}`,
          finished: true,
          result: { found: true, index: mid }
        };
      });
      beep(1046);
      return;
    }

    if (value < target) {
      update((p) => {
        const states = [...p.states];
        for (let k = left; k <= mid; k++) states[k] = 'discarded';
        return { ...p, states, activeLine: 10 };
      });
      await wait(ctrl, getSpeed, 0.4);
      left = mid + 1;
    } else {
      update((p) => {
        const states = [...p.states];
        for (let k = mid; k <= right; k++) states[k] = 'discarded';
        return { ...p, states, activeLine: 11 };
      });
      await wait(ctrl, getSpeed, 0.4);
      right = mid - 1;
    }
  }

  update((p) => ({
    ...p,
    activeLine: 12,
    status: 'No encontrado',
    statusClass: 'not-found',
    info: 'Elemento no encontrado',
    pointers: {},
    finished: true,
    result: { found: false }
  }));
  beep(220);
}

// ============================================================
// SUBCOMPONENTS
// ============================================================
function ArrayView({ array, panel }) {
  return (
    <div className="array-container" style={{ '--cols': array.length }}>
      <div className="pointers-row">
        {array.map((_, idx) => (
          <div key={`p-${idx}`} className="pointer-cell">
            {panel.pointers[idx] || ''}
          </div>
        ))}
      </div>
      <div className="cells-row">
        {array.map((val, idx) => (
          <div
            key={`c-${idx}`}
            className={`cell ${panel.states[idx]}`}
            title={`Índice ${idx} · Valor ${val}`}
          >
            {val}
          </div>
        ))}
      </div>
    </div>
  );
}

function CodeView({ lines, activeLine }) {
  return (
    <div className="code-block">
      {lines.map((line, idx) => (
        <div key={idx} className={`code-line ${idx === activeLine ? 'active' : ''}`}>
          <span className="code-line-num">{String(idx + 1).padStart(2, '0')}</span>
          <span className="code-line-text">{line || ' '}</span>
        </div>
      ))}
    </div>
  );
}

function RangeTimeline({ array, ranges, accent }) {
  if (!array || array.length === 0) return null;
  const initialSize = array.length;
  return (
    <div className="range-timeline">
      <div className="range-title">
        <span>Evolución del rango</span>
        <span className="range-count">{ranges.length} iter.</span>
      </div>
      <div className="range-rows">
        {ranges.length === 0 ? (
          <div className="range-empty">Aún no hay iteraciones registradas</div>
        ) : (
          ranges.map((r, idx) => {
            const pct = Math.round((r.size / initialSize) * 100);
            return (
              <div
                key={idx}
                className="range-row"
                title={`Iteración ${idx + 1}: [${r.left}, ${r.right}] · tamaño ${r.size} (${pct}%)`}
              >
                <div className="range-idx">{String(idx + 1).padStart(2, '0')}</div>
                <div className="range-cells" style={{ '--cols': array.length }}>
                  {array.map((_, cellIdx) => {
                    const active = cellIdx >= r.left && cellIdx <= r.right;
                    return (
                      <div
                        key={cellIdx}
                        className={`range-cell ${active ? 'active' : ''}`}
                        style={active ? { background: accent } : undefined}
                      />
                    );
                  })}
                </div>
                <div className="range-label">
                  [{r.left},{r.right}] · {r.size}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function TraceTable({ algoKey, trace }) {
  const columns = TRACE_COLUMNS[algoKey];
  return (
    <div className="trace-wrapper">
      <div className="trace-header">
        <span>Tabla de ejecución</span>
        <span className="trace-count">{trace.length} {trace.length === 1 ? 'fila' : 'filas'}</span>
      </div>
      <div className="trace-scroll">
        {trace.length === 0 ? (
          <div className="trace-empty">Sin pasos registrados aún</div>
        ) : (
          <table className="trace-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trace.map((row, idx) => (
                <tr key={idx} className={idx === trace.length - 1 ? 'highlight' : ''}>
                  {columns.map((c) => (
                    <td key={c.key}>{row[c.key] ?? '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function AlgorithmPanel({
  algoKey,
  panel,
  codeLines,
  array,
  ctrlState,
  onTogglePause,
  onToggleStep,
  onNextStep,
  running
}) {
  const meta = PANEL_META[algoKey];
  return (
    <div className="panel" style={{ '--panel-accent': meta.accent }}>
      <div className="panel-header">
        <div className="panel-title-row">
          <div className="panel-title-group">
            <span className="panel-badge">{meta.id}</span>
            <div>
              <div className="panel-title">{meta.title}</div>
              <div className="panel-desc">{meta.description}</div>
            </div>
          </div>
          <div className="panel-complexity">{meta.complexity}</div>
        </div>
        <div className={`panel-status ${panel.statusClass}`}>
          <span className="status-dot" />
          <span>{panel.status}</span>
        </div>
      </div>

      <ArrayView array={array} panel={panel} />

      <CodeView lines={codeLines} activeLine={panel.activeLine} />

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Comparaciones</div>
          <div className="stat-value">{panel.comparisons}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Pasos</div>
          <div className="stat-value">{panel.steps}</div>
        </div>
        <div className="stat stat-full">
          <div className="stat-label">Info</div>
          <div>{panel.info}</div>
        </div>
      </div>

      <RangeTimeline array={array} ranges={panel.ranges} accent={meta.accent} />

      <TraceTable algoKey={algoKey} trace={panel.trace} />

      <div className="panel-controls">
        <button
          className="btn btn-sm"
          onClick={onTogglePause}
          disabled={!running || panel.finished}
        >
          {ctrlState.paused ? '▶ Continuar' : '⏸ Pausar'}
        </button>
        <button
          className="btn btn-sm"
          onClick={onToggleStep}
          disabled={!running || panel.finished}
        >
          {ctrlState.stepMode ? '⏵ Auto' : '⊟ Paso a paso'}
        </button>
        <button
          className="btn btn-sm"
          onClick={onNextStep}
          disabled={!running || panel.finished || !ctrlState.stepMode}
        >
          → Siguiente
        </button>
      </div>
    </div>
  );
}

// ============================================================
// MAIN PAGE
// ============================================================
export default function Page() {
  const [size, setSize] = useState(20);
  const [target, setTarget] = useState(0);
  const [speedKey, setSpeedKey] = useState('normal');
  const [array, setArray] = useState([]);
  const [panels, setPanels] = useState({
    linear: makePanel([]),
    binary: makePanel([]),
    exponential: makePanel([])
  });
  const [running, setRunning] = useState(false);
  const [allFinished, setAllFinished] = useState(false);
  const [, setCtrlTick] = useState(0);

  const controllers = useRef({
    linear: createController(),
    binary: createController(),
    exponential: createController()
  });
  const speedRef = useRef(SPEEDS.normal);

  useEffect(() => {
    speedRef.current = SPEEDS[speedKey];
  }, [speedKey]);

  useEffect(() => {
    const arr = generateSortedArray(20);
    setArray(arr);
    setTarget(arr[Math.floor(Math.random() * arr.length)]);
    setPanels({
      linear: makePanel(arr),
      binary: makePanel(arr),
      exponential: makePanel(arr)
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = () => {
    if (running) return;
    const sz = Math.max(5, Math.min(50, Number(size) || 20));
    const arr = generateSortedArray(sz);
    setArray(arr);
    const inArray = Math.random() < 0.8;
    if (inArray) {
      setTarget(arr[Math.floor(Math.random() * arr.length)]);
    } else {
      let t;
      do {
        t = Math.floor(Math.random() * (sz * 5)) + 1;
      } while (arr.includes(t));
      setTarget(t);
    }
    setPanels({
      linear: makePanel(arr),
      binary: makePanel(arr),
      exponential: makePanel(arr)
    });
    setAllFinished(false);
  };

  const handleReset = () => {
    Object.values(controllers.current).forEach((c) => {
      c.stopped = true;
      if (c.stepResolver) c.stepResolver();
    });
    setTimeout(() => {
      controllers.current = {
        linear: createController(),
        binary: createController(),
        exponential: createController()
      };
      setPanels({
        linear: makePanel(array),
        binary: makePanel(array),
        exponential: makePanel(array)
      });
      setRunning(false);
      setAllFinished(false);
      setCtrlTick((t) => t + 1);
    }, 60);
  };

  const updatePanel = useCallback((key, fn) => {
    setPanels((prev) => ({ ...prev, [key]: fn(prev[key]) }));
  }, []);

  const handleStart = async () => {
    if (running || array.length === 0) return;
    controllers.current = {
      linear: createController(),
      binary: createController(),
      exponential: createController()
    };
    setPanels({
      linear: makePanel(array),
      binary: makePanel(array),
      exponential: makePanel(array)
    });
    setAllFinished(false);
    setRunning(true);
    setCtrlTick((t) => t + 1);

    const t = Number(target);
    const getSpeed = () => speedRef.current;

    await Promise.all([
      linearSearch(array, t, controllers.current.linear, (fn) => updatePanel('linear', fn), getSpeed),
      binarySearch(array, t, controllers.current.binary, (fn) => updatePanel('binary', fn), getSpeed),
      exponentialSearch(array, t, controllers.current.exponential, (fn) => updatePanel('exponential', fn), getSpeed)
    ]);

    setRunning(false);
    setAllFinished(true);
  };

  const togglePause = (key) => {
    const c = controllers.current[key];
    c.paused = !c.paused;
    setCtrlTick((t) => t + 1);
  };

  const toggleStep = (key) => {
    const c = controllers.current[key];
    c.stepMode = !c.stepMode;
    if (!c.stepMode && c.stepResolver) c.stepResolver();
    setCtrlTick((t) => t + 1);
  };

  const nextStep = (key) => {
    const c = controllers.current[key];
    if (c.stepMode && c.stepResolver) {
      const resolver = c.stepResolver;
      c.stepResolver = null;
      resolver();
    }
  };

  const results = [
    { key: 'linear', panel: panels.linear },
    { key: 'binary', panel: panels.binary },
    { key: 'exponential', panel: panels.exponential }
  ];
  const maxComparisons = Math.max(1, ...results.map((r) => r.panel.comparisons));
  const rankings = allFinished
    ? [...results].sort((a, b) => a.panel.comparisons - b.panel.comparisons)
    : [];
  const winner = rankings[0] || null;

  return (
    <main className="page">
      <header className="header">
        <div className="brand">
          <div className="brand-logo">K</div>
          <div className="brand-text">
            <div className="brand-name">KRISS</div>
            <div className="brand-tag">Search Algorithms Lab</div>
          </div>
        </div>
        <h1>Visualizador de Algoritmos de Búsqueda</h1>
        <p>Observa paso a paso cómo funciona cada algoritmo y compara su rendimiento en tiempo real.</p>
      </header>

      <section className="controls">
        <div className="control-field">
          <label>Tamaño del arreglo</label>
          <input
            type="number"
            min={5}
            max={50}
            value={size}
            onChange={(e) => setSize(e.target.value)}
            disabled={running}
          />
        </div>
        <div className="control-field">
          <label>Valor a buscar</label>
          <input
            type="number"
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            disabled={running}
          />
        </div>
        <div className="control-field">
          <label>Velocidad</label>
          <select value={speedKey} onChange={(e) => setSpeedKey(e.target.value)}>
            <option value="slow">Lento · 800ms</option>
            <option value="normal">Normal · 400ms</option>
            <option value="fast">Rápido · 100ms</option>
          </select>
        </div>
        <button className="btn" onClick={handleGenerate} disabled={running}>
          🎲 Generar arreglo
        </button>
        <div className="spacer" />
        <button className="btn btn-primary" onClick={handleStart} disabled={running || array.length === 0}>
          ▶ Iniciar todos
        </button>
        <button className="btn btn-danger" onClick={handleReset}>
          ⟳ Reiniciar
        </button>
      </section>

      <div className="legend">
        <div className="legend-title">Leyenda</div>
        <div className="legend-items">
          <div className="legend-item">
            <div className="legend-swatch" style={{ background: 'var(--state-idle)' }} />
            Sin visitar
          </div>
          <div className="legend-item">
            <div className="legend-swatch" style={{ background: 'var(--state-visited)' }} />
            Siendo comparado
          </div>
          <div className="legend-item">
            <div className="legend-swatch" style={{ background: 'var(--state-discarded)' }} />
            Descartado
          </div>
          <div className="legend-item">
            <div className="legend-swatch" style={{ background: 'var(--state-found)' }} />
            Encontrado
          </div>
          <div className="legend-item">
            <div className="legend-swatch" style={{ background: 'var(--state-current)' }} />
            Puntero activo
          </div>
        </div>
      </div>

      <section className="panels-grid">
        {['linear', 'binary', 'exponential'].map((key) => (
          <AlgorithmPanel
            key={key}
            algoKey={key}
            panel={panels[key]}
            codeLines={
              key === 'linear' ? CODE_LINEAR : key === 'binary' ? CODE_BINARY : CODE_EXPONENTIAL
            }
            array={array}
            ctrlState={controllers.current[key]}
            onTogglePause={() => togglePause(key)}
            onToggleStep={() => toggleStep(key)}
            onNextStep={() => nextStep(key)}
            running={running}
          />
        ))}
      </section>

      {allFinished && (
        <section className="comparison">
          <div className="comparison-header">
            <h2>Comparación de resultados</h2>
            {winner && (
              <div className="winner">
                🏆 Ganador: <strong>{PANEL_META[winner.key].title}</strong> con {winner.panel.comparisons} comparaciones
              </div>
            )}
          </div>

          <div className="comparison-grid">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Algoritmo</th>
                  <th>Comparaciones</th>
                  <th>Pasos</th>
                  <th>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {rankings.map((r, idx) => (
                  <tr key={r.key} className={idx === 0 ? 'rank-1' : ''}>
                    <td className="rank">{idx + 1}</td>
                    <td>
                      <span
                        className="algo-dot"
                        style={{ background: PANEL_META[r.key].accent }}
                      />
                      {PANEL_META[r.key].title}
                    </td>
                    <td>{r.panel.comparisons}</td>
                    <td>{r.panel.steps}</td>
                    <td>
                      {r.panel.result?.found
                        ? `Encontrado en índice ${r.panel.result.index}`
                        : 'No encontrado'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="bar-chart">
              <div className="bar-chart-title">Comparaciones por algoritmo</div>
              {results.map((r) => (
                <div key={r.key} className="bar-row">
                  <div className="label">{PANEL_META[r.key].title}</div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${(r.panel.comparisons / maxComparisons) * 100}%`,
                        background: PANEL_META[r.key].accent
                      }}
                    />
                  </div>
                  <div className="value">{r.panel.comparisons}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <footer className="footer">
        <div>
          <strong>KRISS</strong> · Search Algorithms Lab · Construido con Next.js 14
        </div>
        <div className="footer-dim">Visualización educativa de algoritmos de búsqueda</div>
      </footer>
    </main>
  );
}
