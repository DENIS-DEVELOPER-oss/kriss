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

    update((p) => {
      const states = [...p.states];
      for (let j = 0; j < i; j++) states[j] = 'visited';
      states[i] = 'current';
      return {
        ...p,
        states,
        activeLine: 1,
        pointers: { [i]: '▼ i' },
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `i = ${i}, arr[${i}] = ${arr[i]}`
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 2 }));
    await wait(ctrl, getSpeed, 0.5);
    if (ctrl.stopped) return;

    if (arr[i] === target) {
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

    update((p) => {
      const states = [...p.states];
      for (let k = 0; k < arr.length; k++) {
        if (k < left || k > right) {
          if (states[k] !== 'discarded' && states[k] !== 'found') states[k] = 'discarded';
        } else {
          if (states[k] !== 'found') states[k] = 'idle';
        }
      }
      states[mid] = 'current';
      const pointers = {};
      pointers[left] = left === mid ? '◄L▼' : '◄L';
      pointers[mid] = pointers[mid] ? pointers[mid] + 'M' : '▼M';
      pointers[right] = right === mid ? '▼MR►' : (pointers[right] ? pointers[right] + 'R►' : 'R►');
      return {
        ...p,
        states,
        activeLine: 3,
        pointers,
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `L=${left}, M=${mid}, R=${right} | arr[M]=${arr[mid]}`
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 4 }));
    await wait(ctrl, getSpeed, 0.5);

    if (arr[mid] === target) {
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

    if (arr[mid] < target) {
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

  // Check arr[0]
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
      info: `arr[0] = ${arr[0]}`
    };
  });
  await wait(ctrl, getSpeed);
  if (ctrl.stopped) return;

  if (arr[0] === target) {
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

  let i = 1;
  let lastChecked = 0;
  while (i < n) {
    if (ctrl.stopped) return;

    update((p) => {
      const states = [...p.states];
      for (let k = 0; k < i; k++) if (states[k] === 'idle') states[k] = 'visited';
      states[i] = 'current';
      return {
        ...p,
        states,
        activeLine: 3,
        pointers: { [i]: `▼ i=${i}` },
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `Fase 1: i=${i}, arr[${i}]=${arr[i]}`
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    lastChecked = i;
    if (arr[i] === target) {
      update((p) => {
        const states = [...p.states];
        states[i] = 'found';
        return {
          ...p,
          states,
          status: '¡Encontrado!',
          statusClass: 'found',
          info: `Encontrado en índice ${i}`,
          finished: true,
          result: { found: true, index: i }
        };
      });
      beep(1046);
      return;
    }
    if (arr[i] > target) break;

    update((p) => ({ ...p, activeLine: 4 }));
    await wait(ctrl, getSpeed, 0.4);
    i *= 2;
  }

  // Phase 2: binary search in [lastChecked/2, min(lastChecked, n-1)]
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
    update((p) => {
      const states = [...p.states];
      for (let k = left; k <= right; k++) {
        if (states[k] === 'current') states[k] = 'idle';
      }
      states[mid] = 'current';
      const pointers = { [left]: '◄L', [mid]: '▼M', [right]: 'R►' };
      return {
        ...p,
        states,
        activeLine: 8,
        pointers,
        comparisons: p.comparisons + 1,
        steps: p.steps + 1,
        info: `L=${left}, M=${mid}, R=${right}`
      };
    });
    await wait(ctrl, getSpeed);
    if (ctrl.stopped) return;

    update((p) => ({ ...p, activeLine: 9 }));
    await wait(ctrl, getSpeed, 0.4);

    if (arr[mid] === target) {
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

    if (arr[mid] < target) {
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
// ARRAY VIEW COMPONENT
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

// ============================================================
// CODE VIEW
// ============================================================
function CodeView({ lines, activeLine }) {
  return (
    <div className="code-block">
      {lines.map((line, idx) => (
        <div key={idx} className={`code-line ${idx === activeLine ? 'active' : ''}`}>
          {line || ' '}
        </div>
      ))}
    </div>
  );
}

// ============================================================
// PANEL COMPONENT
// ============================================================
function AlgorithmPanel({
  title,
  complexity,
  panel,
  codeLines,
  array,
  ctrlState,
  onTogglePause,
  onToggleStep,
  onNextStep,
  running
}) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title-row">
          <div className="panel-title">{title}</div>
          <div className="panel-complexity">{complexity}</div>
        </div>
        <div className={`panel-status ${panel.statusClass}`}>Estado: {panel.status}</div>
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
  // Dummy state used to re-render when controllers change (paused/step flags)
  const [ctrlTick, setCtrlTick] = useState(0);

  const controllers = useRef({
    linear: createController(),
    binary: createController(),
    exponential: createController()
  });
  const speedRef = useRef(SPEEDS.normal);

  useEffect(() => {
    speedRef.current = SPEEDS[speedKey];
  }, [speedKey]);

  // Generate initial array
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
    // 80% chance target is in array, 20% not, for interesting demos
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
    // Stop any running algorithms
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
    // Fresh controllers
    controllers.current = {
      linear: createController(),
      binary: createController(),
      exponential: createController()
    };
    // Reset panels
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
    if (!c.stepMode && c.stepResolver) {
      c.stepResolver();
    }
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

  // Comparison
  const results = [
    { key: 'linear', name: 'Búsqueda Lineal', panel: panels.linear },
    { key: 'binary', name: 'Búsqueda Binaria', panel: panels.binary },
    { key: 'exponential', name: 'Búsqueda Exponencial', panel: panels.exponential }
  ];
  const maxComparisons = Math.max(1, ...results.map((r) => r.panel.comparisons));
  const winner = allFinished
    ? [...results].sort((a, b) => a.panel.comparisons - b.panel.comparisons)[0]
    : null;

  return (
    <main className="page">
      <header className="header">
        <h1>Visualizador de Algoritmos de Búsqueda</h1>
        <p>Observa paso a paso cómo funciona cada algoritmo</p>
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
            <option value="slow">Lento (800ms)</option>
            <option value="normal">Normal (400ms)</option>
            <option value="fast">Rápido (100ms)</option>
          </select>
        </div>
        <button className="btn" onClick={handleGenerate} disabled={running}>
          🎲 Generar nuevo arreglo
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
          Descartado / visitado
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

      <section className="panels-grid">
        <AlgorithmPanel
          title="Búsqueda Lineal"
          complexity="O(n)"
          panel={panels.linear}
          codeLines={CODE_LINEAR}
          array={array}
          ctrlState={controllers.current.linear}
          onTogglePause={() => togglePause('linear')}
          onToggleStep={() => toggleStep('linear')}
          onNextStep={() => nextStep('linear')}
          running={running}
        />
        <AlgorithmPanel
          title="Búsqueda Binaria"
          complexity="O(log n)"
          panel={panels.binary}
          codeLines={CODE_BINARY}
          array={array}
          ctrlState={controllers.current.binary}
          onTogglePause={() => togglePause('binary')}
          onToggleStep={() => toggleStep('binary')}
          onNextStep={() => nextStep('binary')}
          running={running}
        />
        <AlgorithmPanel
          title="Búsqueda Exponencial"
          complexity="O(log n)"
          panel={panels.exponential}
          codeLines={CODE_EXPONENTIAL}
          array={array}
          ctrlState={controllers.current.exponential}
          onTogglePause={() => togglePause('exponential')}
          onToggleStep={() => toggleStep('exponential')}
          onNextStep={() => nextStep('exponential')}
          running={running}
        />
      </section>

      {allFinished && (
        <section className="comparison">
          <h2>Comparación de resultados</h2>
          {winner && (
            <div className="winner">
              🏆 Ganador: {winner.name} con {winner.panel.comparisons} comparaciones
            </div>
          )}
          <table className="compare-table">
            <thead>
              <tr>
                <th>Algoritmo</th>
                <th>Comparaciones</th>
                <th>Pasos</th>
                <th>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.key}>
                  <td>{r.name}</td>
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
            {results.map((r) => (
              <div key={r.key} className="bar-row">
                <div className="label">{r.name}</div>
                <div className="bar-track">
                  <div
                    className={`bar-fill ${r.key}`}
                    style={{ width: `${(r.panel.comparisons / maxComparisons) * 100}%` }}
                  />
                </div>
                <div className="value">{r.panel.comparisons}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
