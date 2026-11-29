'use client';

import { useState, useRef, useEffect } from 'react';

// Gentle futuristic chime when toggling (Web Audio API, zero dependencies)
function playChime(enabled = true) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;

    const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);

      gain.gain.setValueAtTime(0, now + i * 0.05);
      gain.gain.linearRampToValueAtTime(0.06, now + i * 0.05 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.35);
    });
  } catch {
    // Graceful silent fallback
  }
}

export default function HeroEmblem() {
  const [is3D, setIs3D] = useState(false);
  const [rotX, setRotX] = useState(10);
  const [rotY, setRotY] = useState(0);

  // 2D Preview Tilt States
  const cardRef = useRef(null);
  const [previewTilt, setPreviewTilt] = useState({ x: 0, y: 0, glowX: 50, glowY: 50 });
  const [previewHover, setPreviewHover] = useState(false);

  // 3D Dragging & Momentum
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef({ x: 0, y: 0 });
  const animFrameRef = useRef(null);

  // Handle 2D Preview Hover
  const handlePreviewMouseMove = (e) => {
    if (is3D || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((centerY - y) / centerY) * 14;
    const rotateY = ((x - centerX) / centerX) * 14;

    setPreviewTilt({
      x: rotateX,
      y: rotateY,
      glowX: (x / rect.width) * 100,
      glowY: (y / rect.height) * 100
    });
  };

  const handlePreviewMouseEnter = () => setPreviewHover(true);
  const handlePreviewMouseLeave = () => {
    setPreviewHover(false);
    setPreviewTilt({ x: 0, y: 0, glowX: 50, glowY: 50 });
  };

  // Toggle 3D on click
  const handleCardClick = () => {
    if (!is3D) {
      setIs3D(true);
      setRotX(12);
      playChime();
    }
  };

  const handle3DContainerClick = () => {
    if (!didDragRef.current) {
      setIs3D(false);
    }
  };

  // Pointer drag for 3D rotation
  const handlePointerDown = (e) => {
    isDraggingRef.current = true;
    didDragRef.current = false;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    velocityRef.current = { x: 0, y: 0 };
  };

  useEffect(() => {
    const handlePointerMove = (e) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;

      const totalDist = Math.hypot(
        e.clientX - pointerStartRef.current.x,
        e.clientY - pointerStartRef.current.y
      );
      if (totalDist > 8) {
        didDragRef.current = true;
      }

      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      velocityRef.current = { x: dx * 0.4, y: dy * 0.4 };

      setRotY((prev) => (prev + dx * 0.5) % 360);
      setRotX((prev) => Math.max(-60, Math.min(60, prev - dy * 0.4)));
    };

    const handlePointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  // Continuous Auto-Orbit Loop (Smooth 360 rotation)
  useEffect(() => {
    if (!is3D) return;

    let lastTime = performance.now();
    const updateLoop = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (!isDraggingRef.current) {
        // Continuous graceful auto-orbit speed
        setRotY((prev) => (prev + 24 * dt) % 360);

        // Gentle momentum dampening if released after flick
        if (Math.abs(velocityRef.current.x) > 0.05 || Math.abs(velocityRef.current.y) > 0.05) {
          setRotY((prev) => (prev + velocityRef.current.x) % 360);
          setRotX((prev) => Math.max(-60, Math.min(60, prev - velocityRef.current.y)));
          velocityRef.current.x *= 0.94;
          velocityRef.current.y *= 0.94;
        }
      }

      animFrameRef.current = requestAnimationFrame(updateLoop);
    };

    animFrameRef.current = requestAnimationFrame(updateLoop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [is3D]);

  // Dense subpixel-spaced core slices centered around z = 0 for seamless solid 3D body
  const SLICE_COUNT = 32;
  const CORE_SPAN = 14.4;
  const extrudeSlices = Array.from({ length: SLICE_COUNT }, (_, idx) => {
    const progress = idx / (SLICE_COUNT - 1); // 0 (back) -> 1 (front)
    const z = (progress - 0.5) * CORE_SPAN;
    const edgeShade = 0.52 + Math.sin(progress * Math.PI) * 0.08;
    return { idx, z: Number(z.toFixed(2)), shade: Number(edgeShade.toFixed(2)) };
  });

  return (
    <div className="hero-emblem-centerpiece">
      <div className="hero-visual-card">
        {!is3D ? (
          /* ================= TAMPILAN AWAL (2D ELEGAN + TILT) ================= */
          <div
            ref={cardRef}
            className="hero-emblem-wrapper interactive-tilt-card hero-emblem-clean-card"
            style={{
              transform: `perspective(1000px) rotateX(${previewTilt.x}deg) rotateY(${previewTilt.y}deg) scale3d(${previewHover ? 1.05 : 1}, ${previewHover ? 1.05 : 1}, 1)`,
              transition: previewHover ? 'transform 0.1s ease-out' : 'transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)'
            }}
            onMouseMove={handlePreviewMouseMove}
            onMouseEnter={handlePreviewMouseEnter}
            onMouseLeave={handlePreviewMouseLeave}
            onClick={handleCardClick}
            role="button"
            tabIndex={0}
            aria-label="Lambang DEMA FST - Kabinet Wigyamerta Antasena"
          >
            {/* Logo Image */}
            <div className="emblem-img-container">
              <img src="/logo.png" alt="Emblem Resmi DEMA" className="hero-emblem-img" />
            </div>
          </div>
        ) : (
          /* ================= TAMPILAN 3D PADAT (AUTO-ORBIT, TANPA LINGKARAN SINAR) ================= */
          <div
            className="hero-emblem-wrapper hero-emblem-3d-pure"
            onPointerDown={handlePointerDown}
            onClick={handle3DContainerClick}
            role="button"
            tabIndex={0}
            aria-label="Mode 3D Lambang DEMA FST (Klik untuk kembali)"
          >
            {/* 3D Rotatable Core Gimbal with Auto-Orbit */}
            <div
              className="pure-3d-gimbal"
              style={{
                transform: `perspective(1200px) rotateX(${rotX}deg) rotateY(${rotY}deg)`
              }}
            >
              {/* Solid Dense 3D Extruded Rig */}
              <div className="emblem-3d-solid-rig">
                <div
                  className="emblem-face-cap emblem-back-layer"
                  style={{ transform: `translateZ(${-(CORE_SPAN * 0.5 + 0.35)}px) rotateY(180deg)` }}
                >
                  <img src="/logo.png" alt="" className="extrude-img" />
                </div>

                {extrudeSlices.map((slice) => (
                  <div
                    key={slice.idx}
                    className="emblem-extrude-layer"
                    style={{
                      transform: `translateZ(${slice.z}px)`,
                      filter: `brightness(${slice.shade}) saturate(0.88)`
                    }}
                  >
                    <img src="/logo.png" alt="" className="extrude-img" />
                  </div>
                ))}

                <div
                  className="emblem-face-cap emblem-front-layer"
                  style={{ transform: `translateZ(${CORE_SPAN * 0.5 + 0.35}px)` }}
                >
                  <img src="/logo.png" alt="DEMA Logo 3D" className="emblem-3d-main-img" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
