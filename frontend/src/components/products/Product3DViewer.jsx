import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { analyzeProductImage, buildImageConditioned3DModel } from '../../utils/imageTo3d';

function createBasePedestal() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, 'rgba(4, 15, 28, 0.36)');
  grad.addColorStop(0.45, 'rgba(4, 15, 28, 0.16)');
  grad.addColorStop(0.78, 'rgba(4, 15, 28, 0.04)');
  grad.addColorStop(1, 'rgba(4, 15, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const shadowTex = new THREE.CanvasTexture(canvas);
  const shadowGeo = new THREE.PlaneGeometry(1.56, 1.56);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.14;
  return shadow;
}

function normalizeModel(root) {
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const targetSize = 2.22;
  const scale = targetSize / maxDim;

  root.scale.multiplyScalar(scale);
  root.position.sub(center.multiplyScalar(scale));
}

function buildDemoFallbackMesh(product) {
  const sku = String(product?.sku || '').toUpperCase();
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.35, metalness: 0.08 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1b4361, roughness: 0.32, metalness: 0.2 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x079fad, roughness: 0.25, metalness: 0.2 });

  if (sku === 'NS-PCR-100') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 1.25), whiteMat);
    body.position.y = -0.35;
    group.add(body);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.28), navyMat);
    lid.position.set(0, 0.35, -0.15);
    lid.rotation.x = -0.45;
    group.add(lid);
    [0x0ea5e9, 0x10b981, 0x38bdf8, 0xf59e0b].forEach((hex, idx) => {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.55, 20),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25 })
      );
      cap.position.set(-0.54 + idx * 0.36, 0.35, 0);
      group.add(cap);
    });
    return group;
  }

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), whiteMat);
  group.add(box);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.55), tealMat);
  band.position.y = 0.2;
  group.add(band);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 1.58), navyMat);
  cap.position.y = 0.65;
  group.add(cap);
  return group;
}

function disposeObject(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

export function Product3DViewer({
  product,
  imageUrl = '',
  targetYaw = null,
  flipTrigger = 0,
  fallbackImage = '',
}) {
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reconstructing, setReconstructing] = useState(false);
  const targetYawRef = useRef(null);
  const zoomTargetRef = useRef(4.45);

  useEffect(() => {
    if (typeof targetYaw === 'number') {
      targetYawRef.current = targetYaw;
    }
  }, [targetYaw]);

  useEffect(() => {
    if (flipTrigger > 0) {
      targetYawRef.current = (targetYawRef.current ?? 0) + Math.PI;
    }
  }, [flipTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 220;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    let envTarget = null;
    const envRaf = requestAnimationFrame(() => {
      if (disposed) return;
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envScene = new RoomEnvironment();
        envTarget = pmrem.fromScene(envScene, 0.04);
        scene.environment = envTarget.texture;
        envScene.dispose();
        pmrem.dispose();
      } catch {
        // Ignore if software WebGL context is unavailable
      }
    });

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.25, zoomTargetRef.current);
    camera.lookAt(0, -0.02, 0);

    // Balanced studio lighting
    const hemi = new THREE.HemisphereLight(0xe1eef8, 0x133148, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.75);
    keyLight.position.set(3.4, 4.8, 3.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.85);
    fillLight.position.set(-3.2, 1.8, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-3.5, 2.4, -3.2);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    let activeMesh = buildDemoFallbackMesh(product);
    normalizeModel(activeMesh);
    pivot.add(activeMesh);
    pivot.add(createBasePedestal());
    scene.add(pivot);

    let disposed = false;
    let analysisRef = null;

    const swapMesh = (nextMesh) => {
      if (disposed) {
        disposeObject(nextMesh);
        return;
      }
      normalizeModel(nextMesh);
      pivot.remove(activeMesh);
      disposeObject(activeMesh);
      activeMesh = nextMesh;
      pivot.add(activeMesh);
    };

    const runReconstruction = async () => {
      // 1. Future GLB support: load product.model3dUrl if available
      if (product?.model3dUrl) {
        setReconstructing(true);
        try {
          const loader = new GLTFLoader();
          const gltf = await loader.loadAsync(product.model3dUrl);
          if (!disposed && gltf?.scene) {
            swapMesh(gltf.scene);
            setReconstructing(false);
            return;
          }
        } catch {
          // Fall back to Tier A CV image-to-3D reconstruction below
        }
      }

      // 2. Tier A CV Image-to-3D Reconstruction from uploaded reference image
      if (imageUrl) {
        setReconstructing(true);
        try {
          const analysis = await analyzeProductImage(imageUrl);
          if (disposed) {
            analysis?.texture?.dispose();
            analysis?.maskedTexture?.dispose();
            return;
          }
          if (analysis) {
            analysisRef = analysis;
            const reconstructed = buildImageConditioned3DModel(product, analysis);
            swapMesh(reconstructed);
          }
        } catch {
          // Keep fallback mesh if image fails CORS/decode
        } finally {
          if (!disposed) setReconstructing(false);
        }
      }
    };

    runReconstruction();

    let yaw = 0.14;
    let pitch = 0.06;
    let yawVelocity = 0;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let lastInteractAt = performance.now() - 3000;

    const onPointerDown = (e) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYawRef.current = null;
      lastInteractAt = performance.now();
      container.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yaw += dx * 0.012;
      yawVelocity = dx * 0.008;
      pitch = Math.max(-0.45, Math.min(0.55, pitch + dy * 0.006));
      lastInteractAt = performance.now();
    };

    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      lastInteractAt = performance.now();
      container.releasePointerCapture?.(e.pointerId);
    };

    const onWheel = (e) => {
      e.preventDefault();
      zoomTargetRef.current = Math.max(2.7, Math.min(6.4, zoomTargetRef.current + e.deltaY * 0.0022));
      lastInteractAt = performance.now();
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();

      camera.position.z += (zoomTargetRef.current - camera.position.z) * 0.12;

      if (targetYawRef.current !== null && !isDragging) {
        const diff = targetYawRef.current - yaw;
        yaw += diff * 0.11;
        if (Math.abs(diff) < 0.004) {
          yaw = targetYawRef.current;
          targetYawRef.current = null;
          lastInteractAt = now;
        }
      } else if (!isDragging) {
        yaw += yawVelocity;
        yawVelocity *= 0.92;
        if (now - lastInteractAt > 2600 && Math.abs(yawVelocity) < 0.0008) {
          yaw += 0.0055;
        }
      }

      pivot.rotation.y = yaw;
      pivot.rotation.x = pitch;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);

      cancelAnimationFrame(envRaf);
      analysisRef?.texture?.dispose();
      analysisRef?.maskedTexture?.dispose();
      analysisRef?.labelTexture?.dispose();
      envTarget?.dispose();
      disposeObject(scene);
      renderer.dispose();
    };
  }, [product, imageUrl]);

  if (webglFailed) {
    return fallbackImage ? (
      <img src={fallbackImage} alt={product?.name || 'Product 3D fallback'} className="w-full h-full object-contain max-h-52" />
    ) : null;
  }

  return (
    <div className="relative w-full h-[220px] sm:h-[248px]">
      <div
        ref={mountRef}
        aria-label={`Interactive 3D model of ${product?.name || 'product'}`}
        className="w-full h-full select-none"
      />

      {reconstructing && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="px-3 py-1 rounded-full bg-[#0B1B31]/80 text-[11px] font-medium text-sky-200 border border-sky-300/20 backdrop-blur-xs">
            Reconstructing 3D...
          </span>
        </div>
      )}

      {/* Zoom Controls */}
      <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-white/10 backdrop-blur-xs border border-white/15 p-1">
        <button
          type="button"
          onClick={() => {
            zoomTargetRef.current = Math.max(2.7, zoomTargetRef.current - 0.5);
          }}
          aria-label="Zoom in 3D model"
          title="Zoom In"
          className="w-6 h-6 rounded-full flex items-center justify-center text-white/90 hover:bg-white/20 transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            zoomTargetRef.current = Math.min(6.4, zoomTargetRef.current + 0.5);
          }}
          aria-label="Zoom out 3D model"
          title="Zoom Out"
          className="w-6 h-6 rounded-full flex items-center justify-center text-white/90 hover:bg-white/20 transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            zoomTargetRef.current = 4.45;
            targetYawRef.current = 0.14;
          }}
          aria-label="Reset 3D camera"
          title="Reset View"
          className="w-6 h-6 rounded-full flex items-center justify-center text-white/90 hover:bg-white/20 transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      {/* Separate GoodsTrail Brand Mark at Bottom of 3D Viewer */}
      <div className="pointer-events-none absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#0B1B31]/65 border border-white/10 text-[9px] font-semibold tracking-widest uppercase text-teal-300/90">
        GoodsTrail 3D
      </div>
    </div>
  );
}
