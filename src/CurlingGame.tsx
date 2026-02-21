import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createWorld, createSheetBody, createBoundaryWalls, stepWorld } from './curling/physicsWorld';
import { createSheetMesh, createHouseGroup, createHackLine } from './curling/sheetScene';
import { createRandomStone, type CurlingStone, type TeamId } from './curling/randomObject';
import { applyIcePhysics } from './curling/gameLoop';
import {
  allStonesStopped,
  calculateEndScore,
  type ScoreResult,
} from './curling/scoring';
import { FIXED_DT, SHEET_LENGTH } from './curling/constants';

const INITIAL_VELOCITY_SCALE = 14;
const MAX_ENDS = 3;

type Phase = 'aim' | 'rolling' | 'scoring';

export default function CurlingGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<CANNON.World | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const stonesRef = useRef<CurlingStone[]>([]);
  const currentStoneRef = useRef<CurlingStone | null>(null);
  const accuRef = useRef(0);
  const lastTimeRef = useRef(0);
  const rafRef = useRef<number>(0);
  const phaseRef = useRef<Phase>('aim');
  const sweepActiveRef = useRef(false);

  const [phase, setPhase] = useState<Phase>('aim');
  const [power, setPower] = useState(0.5);
  const [curl, setCurl] = useState(0);
  const [sweepActive, setSweepActive] = useState(false);
  const [scores, setScores] = useState<ScoreResult>({ red: 0, yellow: 0 });
  const [, setEndScores] = useState<ScoreResult[]>([]);
  const [currentEnd, setCurrentEnd] = useState(1);
  const [throwOrder, setThrowOrder] = useState<TeamId>('red');
  const [, setThrowCount] = useState(0);
  const [lastScoreText, setLastScoreText] = useState<string | null>(null);

  phaseRef.current = phase;
  sweepActiveRef.current = sweepActive;

  const throwStone = useCallback(() => {
    const world = worldRef.current;
    const scene = sceneRef.current;
    if (!world || !scene || phase !== 'aim') return;

    const team: TeamId = throwOrder;
    const id = stonesRef.current.length;
    const position = new CANNON.Vec3(0, 0.25, 1);
    const stone = createRandomStone(world, scene, team, id, position);
    stonesRef.current.push(stone);

    const velZ = power * INITIAL_VELOCITY_SCALE;
    const curlRad = curl * 2;
    stone.body.velocity.set(0, 0, velZ);
    stone.body.angularVelocity.set(0, curlRad, 0);
    stone.body.wakeUp();

    currentStoneRef.current = stone;
    setPhase('rolling');
    setThrowCount((c) => c + 1);
    setThrowOrder((t) => (t === 'red' ? 'yellow' : 'red'));
  }, [phase, power, curl, throwOrder]);

  const removeAllStones = useCallback(() => {
    const world = worldRef.current;
    const scene = sceneRef.current;
    if (!world || !scene) return;
    for (const s of stonesRef.current) {
      world.removeBody(s.body);
      scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      if (Array.isArray(s.mesh.material)) {
        s.mesh.material.forEach((m) => (m as THREE.Material).dispose());
      } else {
        (s.mesh.material as THREE.Material).dispose();
      }
    }
    stonesRef.current = [];
    currentStoneRef.current = null;
  }, []);

  const nextEnd = useCallback(() => {
    removeAllStones();
    setLastScoreText(null);
    setCurrentEnd((e) => (e >= MAX_ENDS ? MAX_ENDS + 1 : e + 1));
    setPhase('aim');
    setThrowCount(0);
    setThrowOrder(currentEnd % 2 === 1 ? 'red' : 'yellow');
  }, [currentEnd, removeAllStones]);

  const resetGame = useCallback(() => {
    removeAllStones();
    setScores({ red: 0, yellow: 0 });
    setEndScores([]);
    setCurrentEnd(1);
    setPhase('aim');
    setThrowCount(0);
    setThrowOrder('red');
    setLastScoreText(null);
  }, [removeAllStones]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a12);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / container.clientHeight,
      0.5,
      600
    );
    const camY = 42;
    const camZ = SHEET_LENGTH * 0.48;
    camera.position.set(0, camY, camZ);
    camera.lookAt(0, 0, camZ);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.style.touchAction = 'none';
    canvas.setAttribute('tabindex', '-1');
    container.appendChild(canvas);
    rendererRef.current = renderer;

    const ambient = new THREE.AmbientLight(0x404060, 0.6);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(20, 30, 20);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 200;
    dir.shadow.camera.left = -40;
    dir.shadow.camera.right = 40;
    dir.shadow.camera.top = 40;
    dir.shadow.camera.bottom = -40;
    scene.add(dir);

    scene.add(createSheetMesh());
    scene.add(createHouseGroup());
    scene.add(createHackLine());

    const world = createWorld();
    createSheetBody(world);
    createBoundaryWalls(world);
    worldRef.current = world;

    let lastMouseX = 0;
    let lastMouseY = 0;
    let lastMouseTime = 0;
    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      const dt = (now - lastMouseTime) / 1000 || 0.016;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      lastMouseTime = now;
      const speed = Math.sqrt(dx * dx + dy * dy) / (dt || 0.001);
      setSweepActive(phaseRef.current === 'rolling' && speed > 200);
    };

    const preventCanvasDrag = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
    };
    canvas.addEventListener('mousedown', preventCanvasDrag, { passive: false });
    canvas.addEventListener('touchstart', preventCanvasDrag, { passive: false });
    canvas.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    window.addEventListener('mousemove', handleMouseMove);

    function gameLoop(time: number) {
      rafRef.current = requestAnimationFrame(gameLoop);
      const world = worldRef.current;
      const scene = sceneRef.current;
      if (!world || !scene) return;

      const dt = lastTimeRef.current ? Math.min((time - lastTimeRef.current) / 1000, 0.1) : FIXED_DT;
      lastTimeRef.current = time;
      accuRef.current += dt;
      while (accuRef.current >= FIXED_DT) {
        accuRef.current -= FIXED_DT;
        applyIcePhysics(
          stonesRef.current,
          currentStoneRef.current,
          sweepActiveRef.current
        );
        stepWorld(world);
      }

      for (const s of stonesRef.current) {
        const b = s.body;
        if (b.position.y < 0.05) {
          b.position.y = 0.2;
          b.velocity.y = 0;
        }
        s.mesh.position.copy(b.position as unknown as THREE.Vector3);
        s.mesh.quaternion.copy(b.quaternion as unknown as THREE.Quaternion);
      }

      if (phaseRef.current === 'rolling' && stonesRef.current.length > 0 && allStonesStopped(stonesRef.current)) {
        setPhase('scoring');
        const result = calculateEndScore(stonesRef.current);
        setScores((prev) => ({
          red: prev.red + result.red,
          yellow: prev.yellow + result.yellow,
        }));
        setEndScores((prev) => [...prev, result]);
        setLastScoreText(
          result.red > 0 ? `赤 ${result.red} 点` : `黄 ${result.yellow} 点`
        );
        currentStoneRef.current = null;
      }

      renderer.render(scene, camera);
    }
    function tick(t: number) {
      gameLoop(t);
    }
    rafRef.current = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container || !camera || !renderer) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      canvas.removeEventListener('mousedown', preventCanvasDrag);
      canvas.removeEventListener('touchstart', preventCanvasDrag);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(rafRef.current);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      worldRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  const gameOver = currentEnd > MAX_ENDS;

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', touchAction: 'none' }}
      />
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          right: 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          pointerEvents: 'none',
        }}
      >
        <div style={{ background: 'rgba(0,0,0,0.6)', padding: '8px 12px', borderRadius: 8 }}>
          <div style={{ color: '#c44b4b', fontWeight: 'bold' }}>赤 {scores.red}</div>
          <div style={{ color: '#e6c84b', fontWeight: 'bold' }}>黄 {scores.yellow}</div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>エンド {currentEnd} / {MAX_ENDS}</div>
        </div>
        {lastScoreText && (
          <div style={{ background: 'rgba(0,0,0,0.6)', padding: '8px 12px', borderRadius: 8 }}>
            前エンド: {lastScoreText}
          </div>
        )}
      </div>

      {phase === 'aim' && !gameOver && (
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.75)',
            padding: 16,
            borderRadius: 12,
            minWidth: 280,
            pointerEvents: 'auto',
          }}
        >
          <p style={{ fontSize: 11, opacity: 0.85, marginBottom: 10 }}>
            操作はこのパネルのみ。画面をクリックしても発射しません。
          </p>
          <div style={{ marginBottom: 8 }}>
            <label style={{ display: 'block', marginBottom: 4 }}>パワー</label>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={power}
              onChange={(e) => setPower(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', marginBottom: 4 }}>カール（左右）</label>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.1}
              value={curl}
              onChange={(e) => setCurl(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
          <button
            onClick={throwStone}
            style={{
              width: '100%',
              padding: '12px 24px',
              fontSize: 16,
              fontWeight: 'bold',
              background: throwOrder === 'red' ? '#c44b4b' : '#e6c84b',
              color: '#111',
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
            }}
          >
            {throwOrder === 'red' ? '赤' : '黄'} 投げる
          </button>
        </div>
      )}

      {phase === 'rolling' && (
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.7)',
            padding: '8px 16px',
            borderRadius: 8,
            pointerEvents: 'none',
          }}
        >
          スウィープ: マウスを素早く動かすと滑りが良くなります
        </div>
      )}

      {phase === 'scoring' && !gameOver && (
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            pointerEvents: 'auto',
          }}
        >
          <button
            onClick={nextEnd}
            style={{
              padding: '12px 32px',
              fontSize: 16,
              fontWeight: 'bold',
              background: '#2a2a4a',
              color: '#e0e0e0',
              border: '2px solid #555',
              borderRadius: 8,
              cursor: 'pointer',
            }}
          >
            次のエンド
          </button>
        </div>
      )}

      {gameOver && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.8)',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ marginBottom: 16 }}>
              {scores.red > scores.yellow ? '赤の勝ち' : scores.yellow > scores.red ? '黄の勝ち' : '引き分け'}
            </h2>
            <p style={{ marginBottom: 24 }}>赤 {scores.red} - {scores.yellow} 黄</p>
            <button
              onClick={resetGame}
              style={{
                padding: '12px 32px',
                fontSize: 16,
                background: '#444',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                cursor: 'pointer',
              }}
            >
              もう一度
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
