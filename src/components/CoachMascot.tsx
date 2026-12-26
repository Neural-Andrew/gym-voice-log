import { useState, useEffect, useRef, useCallback } from 'react';
import { SupportedLanguage } from '../types/workout';

export type MascotPose = 'idle' | 'listening' | 'hype' | 'rest' | 'walk' | 'climb';

export interface CoachMascotProps {
  enabled: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
  isRecording: boolean;
  isHype: boolean;
  isRestActive: boolean;
  language: SupportedLanguage;
  streak: number;
  workoutCount: number;
}

const MASCOT_SIZE = 116;
const EDGE_MARGIN = 4;
const CLIMB_SNAP_DISTANCE = 34;

const POSE_SRC: Record<MascotPose, string> = {
  idle: '/mascot/idle.png',
  listening: '/mascot/listening.png',
  hype: '/mascot/hype.png',
  rest: '/mascot/rest.png',
  walk: '/mascot/walk.png',
  climb: '/mascot/climb.png',
};

const QUICK_TIPS: Record<SupportedLanguage, string[]> = {
  'en-IN': [
    'Keep your core tight & exhale on the push!',
    'Control the lowering phase for real strength.',
    'Rest, sip water, then crush the next set!',
    'Small PRs every week add up big time.',
    'Tap the red mic to log hands-free!',
    'Chest tall, shoulders pinned, drive hard.',
  ],
  'hi-IN': [
    'Core tight rakho aur push pe exhale karo!',
    'Slow niche laao — control se hi power aati hai.',
    'Paani piyo, saans lo, phir next set phod do!',
    'Roz thoda extra = solid progress bhai!',
    'Red mic dabao aur seedha set bol do!',
  ],
  'bn-IN': [
    'Core tight rakho ar push korar somoy exhale koro!',
    'Aste namano — control thekei asol shokti ase.',
    'Jol khao, rest nao, tarpor next set fatiye dao!',
    'Roz ektu bhalo korle boro result asbe!',
    'Lal mic chepe haath chharai log koro!',
  ],
  'gu-IN': [
    'Core tight rakho ane push par exhale karo!',
    'Dhire niche laavo — control thi ja takat aave.',
    'Paani pio, rest lo, pachhi next set fodi do!',
    'Roj thoduk vadhu = solid progress!',
    'Laal mic dabavo ane seedhu set bolo!',
  ],
  'kn-IN': [
    'Core tight ittu push maduvaga exhale maadu!',
    'Slow aagi kelage ilisu — control mukhya.',
    'Neeru kudidu rest maadi next set hodi!',
    'Prathi dina chikka progress doddadaagutte!',
    'Red mic otti hands-free log maadu!',
  ],
  'ml-IN': [
    'Core tight aakki push cheyyumbol exhale cheyyu!',
    'Pathukke thaazhthu — control aanu real strength.',
    'Vellam kudichu rest edukku, adutha set polikku!',
    'Divasavum cheriya progress valiya result tharum!',
    'Red mic amarthu hands-free aayi log cheyyu!',
  ],
  'mr-IN': [
    'Core tight theva ani push kartana shwas soda!',
    'Halu khali aana — control madhech khari takat aahe.',
    'Pani pya, rest ghya, mag pudhcha set phoda!',
    'Roz thoda jast = mast progress!',
    'Lal mic daba ani thik set bola!',
  ],
  'od-IN': [
    'Core tight rakha au push belare exhale kara!',
    'Dhire tale ana — control ru asala shakti ase.',
    'Pani pia, rest nia, tapare next set phoda!',
    'Sabudina tike badha = bada progress!',
    'Lal mic dabi direct set log kara!',
  ],
  'pa-IN': [
    'Core tight rakho te push te saah chhaddo!',
    'Hauli thalle laao — control naal hi asli taqat!',
    'Paani piyo, rest karo, pher next set chakk do!',
    'Roz thoda hor = tagda progress!',
    'Laal mic dabbo te sidha set bol do!',
  ],
  'ta-IN': [
    'Core tight-a vachi, push pannumbodhu exhale pannu!',
    'Slow-a keela irakku, appodhaan real strength.',
    'Thanni kudichu rest eduthu next set kalakku!',
    'Daily consistency thaan best gain!',
    'Red mic hold panni easy-a log pannu!',
  ],
  'te-IN': [
    'Core tight unchi, push chesinappudu exhale chey!',
    'Slow ga kindaki dimpu — form mukhyam.',
    'Neellu taagi rest teesko, next set kummey!',
    'Roju konchem progress pedda result istundi!',
    'Red mic nokki direct ga set cheppu!',
  ],
};

interface AnchorPoint {
  id: string;
  x: number;
  y: number;
  kind: 'perch' | 'edge-left' | 'edge-right';
  facing: 1 | -1;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function CoachMascot({
  enabled,
  containerRef,
  isRecording,
  isHype,
  isRestActive,
  language,
  streak,
  workoutCount,
}: CoachMascotProps) {
  const reducedMotion = usePrefersReducedMotion();

  // Which high-level app-driven state the mascot wants to show when settled
  const targetStatePose: MascotPose = isRecording
    ? 'listening'
    : isHype
      ? 'hype'
      : isRestActive
        ? 'rest'
        : 'idle';

  const [displayPose, setDisplayPose] = useState<MascotPose>('idle');
  const [facing, setFacing] = useState<1 | -1>(1);
  const [isDragging, setIsDragging] = useState(false);
  const [tipText, setTipText] = useState<string | null>(null);
  const [tipSide, setTipSide] = useState<'left' | 'right'>('left');
  const [tipVertical, setTipVertical] = useState<'above' | 'below'>('above');
  const [isReady, setIsReady] = useState(false);

  const spriteWrapperRef = useRef<HTMLDivElement | null>(null);
  const tipIndexRef = useRef(0);
  const tipTimeoutRef = useRef<number | null>(null);
  const roamTimeoutRef = useRef<number | null>(null);
  const userHoldUntilRef = useRef(0);
  const lastAnchorIdRef = useRef<string>('voice-card');

  // High-frequency motion state kept in refs to avoid React re-renders per frame
  const posRef = useRef({ x: 300, y: 120 });
  const targetRef = useRef<{
    x: number;
    y: number;
    kind: AnchorPoint['kind'];
    facing: 1 | -1;
  }>({ x: 300, y: 120, kind: 'perch', facing: -1 });
  const isMovingRef = useRef(false);
  const activePoseRef = useRef<MascotPose>('idle');
  const facingRef = useRef<1 | -1>(1);
  const isDraggingRef = useRef(false);
  const dragMetaRef = useRef<{
    startPointerX: number;
    startPointerY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const initializedRef = useRef(false);
  const lastStatePoseRef = useRef<MascotPose>('idle');
  const targetStatePoseRef = useRef<MascotPose>(targetStatePose);
  const reducedMotionRef = useRef(reducedMotion);
  targetStatePoseRef.current = targetStatePose;
  reducedMotionRef.current = reducedMotion;

  // Preload all 6 poses once so swaps are instant with zero flicker
  useEffect(() => {
    Object.values(POSE_SRC).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const applyTransform = useCallback((x: number, y: number) => {
    const el = spriteWrapperRef.current;
    if (el) {
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    }
  }, []);

  const updatePoseAndFacing = useCallback((pose: MascotPose, nextFacing: 1 | -1) => {
    if (activePoseRef.current !== pose) {
      activePoseRef.current = pose;
      setDisplayPose(pose);
    }
    if (facingRef.current !== nextFacing) {
      facingRef.current = nextFacing;
      setFacing(nextFacing);
    }
  }, []);

  const getContainerBounds = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return { width: 390, height: 740, rect: null as DOMRect | null };
    }
    const rect = container.getBoundingClientRect();
    return { width: rect.width, height: rect.height, rect };
  }, [containerRef]);

  const measureAnchors = useCallback((): AnchorPoint[] => {
    const { width, height, rect } = getContainerBounds();
    const maxX = Math.max(EDGE_MARGIN, width - MASCOT_SIZE - EDGE_MARGIN);
    const maxY = Math.max(66, height - MASCOT_SIZE - 12);
    const anchors: AnchorPoint[] = [];

    if (rect) {
      const isVisible = (r: DOMRect) => {
        const relTop = r.top - rect.top;
        const relBottom = r.bottom - rect.top;
        return relBottom > 68 && relTop < height - 42;
      };

      // Streak pill anchor (top-right edge below header line)
      const streakEl = containerRef.current?.querySelector<HTMLElement>('[data-mascot-anchor="streak"]');
      if (streakEl) {
        const sr = streakEl.getBoundingClientRect();
        const x = clamp(sr.left - rect.left - MASCOT_SIZE * 0.55, EDGE_MARGIN, maxX);
        const y = clamp(sr.bottom - rect.top - 10, 56, maxY);
        anchors.push({ id: 'streak', x, y, kind: 'perch', facing: 1 });
      }

      // Voice logger card top-right perch (never blocks the mic button or input)
      const voiceEl = containerRef.current?.querySelector<HTMLElement>('[data-mascot-anchor="voice-card"]');
      if (voiceEl) {
        const vr = voiceEl.getBoundingClientRect();
        if (isVisible(vr)) {
          const x = clamp(vr.right - rect.left - MASCOT_SIZE + 8, EDGE_MARGIN, maxX);
          const y = clamp(vr.top - rect.top + 8, 66, maxY);
          anchors.push({ id: 'voice-card', x, y, kind: 'perch', facing: -1 });

          // Lower right side of mic panel — great spot for attentive listening
          const micX = clamp(vr.right - rect.left - MASCOT_SIZE + 4, EDGE_MARGIN, maxX);
          const micY = clamp(vr.top - rect.top + 106, 66, maxY);
          anchors.push({ id: 'voice-listen', x: micX, y: micY, kind: 'perch', facing: -1 });
        }
      }

      // Rest timer bar corner perch
      const restEl = containerRef.current?.querySelector<HTMLElement>('[data-mascot-anchor="rest-timer"]');
      if (restEl) {
        const rr = restEl.getBoundingClientRect();
        if (isVisible(rr)) {
          const x = clamp(rr.right - rect.left - MASCOT_SIZE - 26, EDGE_MARGIN, maxX);
          const y = clamp(rr.top - rect.top - MASCOT_SIZE + 22, 66, maxY);
          anchors.push({ id: 'rest-timer', x, y, kind: 'perch', facing: -1 });
        }
      }

      // Workout log card right/left edge climb anchor
      const cardEls = containerRef.current?.querySelectorAll<HTMLElement>('[data-mascot-anchor="workout-card"]');
      if (cardEls && cardEls.length > 0) {
        for (let i = 0; i < Math.min(cardEls.length, 2); i++) {
          const cr = cardEls[i].getBoundingClientRect();
          if (isVisible(cr)) {
            const leftEdgeX = clamp(cr.left - rect.left - 16, EDGE_MARGIN, maxX);
            const rightEdgeX = clamp(cr.right - rect.left - MASCOT_SIZE + 14, EDGE_MARGIN, maxX);
            const midY = clamp(cr.top - rect.top + 6, 70, maxY);
            anchors.push({
              id: `workout-right-${i}`,
              x: rightEdgeX,
              y: midY,
              kind: 'edge-right',
              facing: -1,
            });
            if (i === 0) {
              anchors.push({
                id: 'workout-left-0',
                x: leftEdgeX,
                y: midY,
                kind: 'edge-left',
                facing: 1,
              });
            }
          }
        }
      }
    }

    // Frame vertical edge climbing anchors (always available)
    anchors.push({
      id: 'edge-right-mid',
      x: maxX,
      y: clamp(height * 0.48, 90, maxY),
      kind: 'edge-right',
      facing: -1,
    });
    anchors.push({
      id: 'edge-left-low',
      x: EDGE_MARGIN,
      y: clamp(height * 0.68, 120, maxY),
      kind: 'edge-left',
      facing: 1,
    });
    anchors.push({
      id: 'bottom-right',
      x: clamp(width - MASCOT_SIZE - 10, EDGE_MARGIN, maxX),
      y: maxY,
      kind: 'perch',
      facing: -1,
    });

    return anchors;
  }, [containerRef, getContainerBounds]);

  const moveToAnchor = useCallback(
    (anchor: AnchorPoint, immediate = false) => {
      lastAnchorIdRef.current = anchor.id;
      targetRef.current = {
        x: anchor.x,
        y: anchor.y,
        kind: anchor.kind,
        facing: anchor.facing,
      };

      if (immediate || reducedMotionRef.current) {
        posRef.current = { x: anchor.x, y: anchor.y };
        isMovingRef.current = false;
        applyTransform(anchor.x, anchor.y);
        const settledPose =
          targetStatePoseRef.current === 'idle' && anchor.kind !== 'perch'
            ? 'climb'
            : targetStatePoseRef.current;
        updatePoseAndFacing(settledPose, anchor.facing);
      } else {
        isMovingRef.current = true;
      }
    },
    [applyTransform, updatePoseAndFacing]
  );

  const nudgeToNextSpot = useCallback(
    (preferredIds?: string[]) => {
      const anchors = measureAnchors();
      if (anchors.length === 0) return;

      if (preferredIds && preferredIds.length > 0) {
        for (const id of preferredIds) {
          const found = anchors.find((a) => a.id === id);
          if (found) {
            moveToAnchor(found);
            return;
          }
        }
      }

      const candidates = anchors.filter((a) => a.id !== lastAnchorIdRef.current);
      const pool = candidates.length > 0 ? candidates : anchors;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      moveToAnchor(picked);
    },
    [measureAnchors, moveToAnchor]
  );

  const showQuickTip = useCallback(
    (customMessage?: string) => {
      if (tipTimeoutRef.current !== null) {
        window.clearTimeout(tipTimeoutRef.current);
        tipTimeoutRef.current = null;
      }

      const list = QUICK_TIPS[language] ?? QUICK_TIPS['en-IN'];
      const message = customMessage ?? list[tipIndexRef.current % list.length];
      if (!customMessage) {
        tipIndexRef.current += 1;
      }

      const { width } = getContainerBounds();
      setTipSide(posRef.current.x > width * 0.45 ? 'right' : 'left');
      setTipVertical(posRef.current.y < 140 ? 'below' : 'above');
      setTipText(message);

      tipTimeoutRef.current = window.setTimeout(() => {
        setTipText(null);
        tipTimeoutRef.current = null;
      }, 3600);
    },
    [getContainerBounds, language]
  );

  // Initial safe corner placement when enabled
  useEffect(() => {
    if (!enabled) {
      initializedRef.current = false;
      setIsReady(false);
      setTipText(null);
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      const anchors = measureAnchors();
      const start =
        anchors.find((a) => a.id === 'voice-card') ??
        anchors.find((a) => a.id === 'bottom-right') ??
        anchors[0];
      if (start) {
        moveToAnchor(start, !initializedRef.current);
        initializedRef.current = true;
        setIsReady(true);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [enabled, measureAnchors, moveToAnchor]);

  // React to real app state changes (recording, hype burst / TTS speaking, rest timer, idle)
  useEffect(() => {
    if (!enabled) return;
    const prev = lastStatePoseRef.current;
    lastStatePoseRef.current = targetStatePose;

    if (prev === targetStatePose) return;

    if (targetStatePose === 'listening') {
      nudgeToNextSpot(['voice-listen', 'voice-card', 'bottom-right']);
      if (reducedMotion) {
        updatePoseAndFacing('listening', -1);
      }
    } else if (targetStatePose === 'hype') {
      nudgeToNextSpot(['workout-right-0', 'voice-card', 'streak']);
      if (reducedMotion) {
        updatePoseAndFacing('hype', -1);
      }
    } else if (targetStatePose === 'rest') {
      nudgeToNextSpot(['rest-timer', 'edge-right-mid', 'bottom-right']);
      if (reducedMotion) {
        updatePoseAndFacing('rest', -1);
      }
    } else {
      // Settling back to idle
      if (!isMovingRef.current) {
        const settled =
          targetRef.current.kind !== 'perch' ? 'climb' : 'idle';
        updatePoseAndFacing(settled, targetRef.current.facing);
      }
    }
  }, [enabled, targetStatePose, nudgeToNextSpot, reducedMotion, updatePoseAndFacing]);

  // Keep mascot clamped inside frame on window resize
  useEffect(() => {
    if (!enabled) return;
    const handleResize = () => {
      const { width, height } = getContainerBounds();
      const maxX = Math.max(EDGE_MARGIN, width - MASCOT_SIZE - EDGE_MARGIN);
      const maxY = Math.max(66, height - MASCOT_SIZE - 12);
      posRef.current = {
        x: clamp(posRef.current.x, EDGE_MARGIN, maxX),
        y: clamp(posRef.current.y, 56, maxY),
      };
      targetRef.current = {
        ...targetRef.current,
        x: clamp(targetRef.current.x, EDGE_MARGIN, maxX),
        y: clamp(targetRef.current.y, 56, maxY),
      };
      applyTransform(posRef.current.x, posRef.current.y);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [enabled, getContainerBounds, applyTransform]);

  // Main requestAnimationFrame roaming & pose-switching loop
  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!isDraggingRef.current && isMovingRef.current) {
        const cur = posRef.current;
        const tgt = targetRef.current;
        const dx = tgt.x - cur.x;
        const dy = tgt.y - cur.y;
        const dist = Math.hypot(dx, dy);

        if (reducedMotionRef.current || dist < 2.2) {
          posRef.current = { x: tgt.x, y: tgt.y };
          isMovingRef.current = false;
          applyTransform(tgt.x, tgt.y);

          const statePose = targetStatePoseRef.current;
          const settledPose: MascotPose =
            statePose !== 'idle'
              ? statePose
              : tgt.kind !== 'perch'
                ? 'climb'
                : 'idle';
          updatePoseAndFacing(settledPose, tgt.facing);
        } else {
          const speed = Math.min(240, Math.max(88, dist * 3.1));
          const step = Math.min(dist, speed * dt);
          const nextX = cur.x + (dx / dist) * step;
          const nextY = cur.y + (dy / dist) * step;
          posRef.current = { x: nextX, y: nextY };
          applyTransform(nextX, nextY);

          // Climb pose when moving strongly vertically or docking onto a vertical edge
          const isVerticalMove =
            Math.abs(dy) > Math.abs(dx) * 1.15 && Math.abs(dy) > 12;
          const nearTargetEdge = tgt.kind !== 'perch' && dist < 52;

          if (isVerticalMove || nearTargetEdge) {
            const climbFacing: 1 | -1 =
              tgt.kind === 'edge-right'
                ? -1
                : tgt.kind === 'edge-left'
                  ? 1
                  : dx < -2
                    ? -1
                    : 1;
            updatePoseAndFacing('climb', climbFacing);
          } else {
            const walkFacing: 1 | -1 = dx < -1 ? -1 : dx > 1 ? 1 : facingRef.current;
            updatePoseAndFacing('walk', walkFacing);
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled, applyTransform, updatePoseAndFacing]);

  // Autonomous idle roaming timer (paused during active states, drags, or reduced motion)
  useEffect(() => {
    if (!enabled || reducedMotion || targetStatePose !== 'idle') {
      if (roamTimeoutRef.current !== null) {
        window.clearTimeout(roamTimeoutRef.current);
        roamTimeoutRef.current = null;
      }
      return;
    }

    const scheduleNext = () => {
      const delay = 5200 + Math.random() * 2800;
      roamTimeoutRef.current = window.setTimeout(() => {
        if (!isDraggingRef.current && Date.now() >= userHoldUntilRef.current) {
          nudgeToNextSpot();
        }
        scheduleNext();
      }, delay);
    };

    scheduleNext();
    return () => {
      if (roamTimeoutRef.current !== null) {
        window.clearTimeout(roamTimeoutRef.current);
        roamTimeoutRef.current = null;
      }
    };
  }, [enabled, reducedMotion, targetStatePose, nudgeToNextSpot]);

  // Global pointer tracking for smooth drag-to-reposition & tap-to-nudge/tip
  useEffect(() => {
    if (!enabled) return;

    const handlePointerMove = (e: PointerEvent) => {
      const meta = dragMetaRef.current;
      if (!meta) return;

      const dx = e.clientX - meta.startPointerX;
      const dy = e.clientY - meta.startPointerY;
      if (!meta.moved && Math.hypot(dx, dy) > 6) {
        meta.moved = true;
        isDraggingRef.current = true;
        isMovingRef.current = false;
        setIsDragging(true);
        setTipText(null);
      }

      if (!meta.moved) return;

      const { width, height } = getContainerBounds();
      const maxX = Math.max(EDGE_MARGIN, width - MASCOT_SIZE - EDGE_MARGIN);
      const maxY = Math.max(66, height - MASCOT_SIZE - 12);
      const nextX = clamp(meta.originX + dx, EDGE_MARGIN, maxX);
      const nextY = clamp(meta.originY + dy, 56, maxY);

      posRef.current = { x: nextX, y: nextY };
      applyTransform(nextX, nextY);

      // Show playful climbing pose while dragged near left/right vertical borders
      if (nextX <= EDGE_MARGIN + 20) {
        updatePoseAndFacing('climb', 1);
      } else if (nextX >= maxX - 20) {
        updatePoseAndFacing('climb', -1);
      } else {
        updatePoseAndFacing('climb', dx < -2 ? -1 : 1);
      }
    };

    const handlePointerUp = () => {
      const meta = dragMetaRef.current;
      if (!meta) return;
      dragMetaRef.current = null;

      if (meta.moved) {
        isDraggingRef.current = false;
        setIsDragging(false);
        // Pause autonomous wandering for 12s so the mascot stays where dragged
        userHoldUntilRef.current = Date.now() + 12_000;

        const { width } = getContainerBounds();
        const maxX = Math.max(EDGE_MARGIN, width - MASCOT_SIZE - EDGE_MARGIN);
        const cur = posRef.current;

        if (cur.x <= CLIMB_SNAP_DISTANCE) {
          targetRef.current = { x: EDGE_MARGIN, y: cur.y, kind: 'edge-left', facing: 1 };
          posRef.current = { x: EDGE_MARGIN, y: cur.y };
          applyTransform(EDGE_MARGIN, cur.y);
          updatePoseAndFacing(
            targetStatePoseRef.current === 'idle' ? 'climb' : targetStatePoseRef.current,
            1
          );
        } else if (cur.x >= maxX - CLIMB_SNAP_DISTANCE) {
          targetRef.current = { x: maxX, y: cur.y, kind: 'edge-right', facing: -1 };
          posRef.current = { x: maxX, y: cur.y };
          applyTransform(maxX, cur.y);
          updatePoseAndFacing(
            targetStatePoseRef.current === 'idle' ? 'climb' : targetStatePoseRef.current,
            -1
          );
        } else {
          targetRef.current = { x: cur.x, y: cur.y, kind: 'perch', facing: facingRef.current };
          updatePoseAndFacing(targetStatePoseRef.current, facingRef.current);
        }
      } else {
        // Click/tap -> cycle quick tip + nudge to a new spot
        if (targetStatePoseRef.current === 'hype') {
          showQuickTip(
            workoutCount > 0 && streak > 0
              ? `Day ${streak} streak & ${workoutCount} sets logged! Let's go!`
              : undefined
          );
        } else {
          showQuickTip();
        }
        if (targetStatePoseRef.current === 'idle' && !reducedMotionRef.current) {
          userHoldUntilRef.current = Date.now() + 5000;
          nudgeToNextSpot();
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [
    enabled,
    getContainerBounds,
    applyTransform,
    updatePoseAndFacing,
    showQuickTip,
    nudgeToNextSpot,
    streak,
    workoutCount,
  ]);

  useEffect(() => {
    return () => {
      if (tipTimeoutRef.current !== null) window.clearTimeout(tipTimeoutRef.current);
      if (roamTimeoutRef.current !== null) window.clearTimeout(roamTimeoutRef.current);
    };
  }, []);

  if (!enabled) return null;

  const animationClass = isDragging
    ? ''
    : displayPose === 'walk'
      ? 'animate-mascot-walk'
      : displayPose === 'hype'
        ? 'animate-mascot-hype'
        : displayPose === 'listening'
          ? 'animate-mascot-listen'
          : displayPose === 'rest'
            ? 'animate-mascot-rest'
            : displayPose === 'climb'
              ? 'animate-mascot-climb'
              : 'animate-mascot-idle';

  const statusLabel =
    displayPose === 'listening'
      ? 'Coach tiger is listening'
      : displayPose === 'hype'
        ? 'Coach tiger is cheering you on'
        : displayPose === 'rest'
          ? 'Coach tiger is resting with you'
          : 'Tap for a quick tip or drag Coach Tiger';

  return (
    <div
      aria-hidden={false}
      className="pointer-events-none absolute inset-0 z-[25] overflow-hidden"
    >
      <div
        ref={spriteWrapperRef}
        className={`pointer-events-none absolute left-0 top-0 will-change-transform transition-opacity duration-200 ${
          isReady ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          width: MASCOT_SIZE,
          height: MASCOT_SIZE,
        }}
      >
        {tipText && (
          <div
            role="status"
            onClick={(e) => {
              e.stopPropagation();
              setTipText(null);
            }}
            className={`pointer-events-auto animate-mascot-bubble absolute w-48 cursor-pointer rounded-2xl border-2 border-obsidian bg-marigold-soft px-3 py-2 text-[11px] font-bold leading-snug text-obsidian poster-shadow ${
              tipSide === 'right' ? 'right-0' : 'left-0'
            } ${tipVertical === 'below' ? 'top-full mt-1.5' : 'bottom-full mb-1.5'}`}
          >
            {tipText}
          </div>
        )}

        <button
          type="button"
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            e.stopPropagation();
            dragMetaRef.current = {
              startPointerX: e.clientX,
              startPointerY: e.clientY,
              originX: posRef.current.x,
              originY: posRef.current.y,
              moved: false,
            };
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              showQuickTip();
              if (targetStatePose === 'idle' && !reducedMotion) {
                nudgeToNextSpot();
              }
            }
          }}
          aria-label={statusLabel}
          title="Tap for a tip · Drag to move"
          className={`pointer-events-auto relative flex h-full w-full touch-none select-none items-center justify-center bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vermilion focus-visible:rounded-2xl ${
            isDragging ? 'cursor-grabbing scale-110' : 'cursor-grab'
          } transition-transform duration-150`}
        >
          {/* Subtle grounded shadow */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1.5 h-3 w-16 rounded-full bg-obsidian/20 blur-[2px] transition-opacity ${
              displayPose === 'climb' || isDragging ? 'opacity-0' : 'opacity-100'
            }`}
          />

          <div
            className={`relative h-full w-full ${animationClass}`}
          >
            <img
              src={POSE_SRC[displayPose]}
              alt=""
              draggable={false}
              className="mascot-sprite h-full w-full object-contain drop-shadow-[0_2px_0_rgba(22,20,18,0.22)]"
              style={{
                transform: `scaleX(${facing})`,
                transformOrigin: 'center center',
              }}
            />
          </div>
        </button>
      </div>
    </div>
  );
}
