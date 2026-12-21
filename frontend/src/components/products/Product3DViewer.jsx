import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

function createBasePedestal() {
  const shadowGeo = new THREE.CircleGeometry(1.45, 48);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x081926,
    transparent: true,
    opacity: 0.34,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.02;
  return shadow;
}

function buildPcrKitMesh() {
  const group = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.35, metalness: 0.08 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1b4361, roughness: 0.32, metalness: 0.2 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.3, emissive: 0x0ea5e9, emissiveIntensity: 0.25 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.1,
    metalness: 0.05,
    transparent: true,
    opacity: 0.65,
  });

  // Main cryo box body
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 1.25), whiteMat);
  body.position.y = -0.35;
  group.add(body);

  // Hinged navy top lid (angled slightly open to show vials)
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.18, -0.6);
  lidGroup.rotation.x = -0.58;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.28), navyMat);
  lid.position.set(0, 0.08, 0.6);
  lidGroup.add(lid);

  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 20), accentMat);
  led.position.set(0.72, 0.18, 1.05);
  lidGroup.add(led);
  group.add(lidGroup);

  // Inner rack
  const rack = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 1.02), navyMat);
  rack.position.y = 0.16;
  group.add(rack);

  // 4 Reagent vials
  const vialColors = [0x0ea5e9, 0x10b981, 0x38bdf8, 0xf59e0b];
  vialColors.forEach((hex, idx) => {
    const x = -0.54 + idx * 0.36;
    const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.62, 24), glassMat);
    vial.position.set(x, 0.42, 0);
    group.add(vial);

    const liquidMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.2, metalness: 0.1 });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.34, 20), liquidMat);
    liquid.position.set(x, 0.28, 0);
    group.add(liquid);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.12, 24), liquidMat);
    cap.position.set(x, 0.76, 0);
    group.add(cap);
  });

  // Front label band
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.03), navyMat);
  band.position.set(0, -0.32, 0.63);
  group.add(band);

  return group;
}

function buildSwabPackMesh() {
  const group = new THREE.Group();

  const pouchMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.06 });
  const headerMat = new THREE.MeshStandardMaterial({ color: 0x0f4c75, roughness: 0.3, metalness: 0.2 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.28, metalness: 0.15 });
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    transparent: true,
    opacity: 0.58,
  });

  // Sterile backing card
  const card = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.85, 0.16), pouchMat);
  card.position.set(0, -0.05, -0.14);
  group.add(card);

  const header = new THREE.Mesh(new THREE.BoxGeometry(1.67, 0.36, 0.18), headerMat);
  header.position.set(0, 0.72, -0.13);
  group.add(header);

  // 3 Transport swab tubes
  [-0.44, 0, 0.44].forEach((x, idx) => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.28, 24), tubeMat);
    tube.position.set(x, -0.12, 0.08);
    group.add(tube);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.22, 24),
      idx === 1 ? tealMat : headerMat
    );
    cap.position.set(x, 0.54, 0.08);
    group.add(cap);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1.0, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4 })
    );
    shaft.position.set(x, -0.04, 0.08);
    group.add(shaft);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })
    );
    tip.scale.set(1, 1.5, 1);
    tip.position.set(x, -0.56, 0.08);
    group.add(tip);
  });

  return group;
}

function buildGlovesBoxMesh() {
  const group = new THREE.Group();

  const boxMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.06 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1b4361, roughness: 0.32, metalness: 0.18 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.08 });

  // Dispenser box
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.96, 1.15), boxMat);
  box.position.y = -0.45;
  group.add(box);

  const topStrip = new THREE.Mesh(new THREE.BoxGeometry(2.07, 0.24, 1.17), navyMat);
  topStrip.position.y = -0.06;
  group.add(topStrip);

  const slot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 })
  );
  slot.scale.set(1.8, 1, 0.7);
  slot.position.y = 0.06;
  group.add(slot);

  // Stylized 3D glove emerging from slot
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.18), gloveMat);
  palm.position.set(0, 0.36, 0);
  palm.rotation.z = -0.08;
  group.add(palm);

  const fingerSpecs = [
    { x: -0.22, h: 0.42, y: 0.82, r: 0.065, rz: 0.12 },
    { x: -0.07, h: 0.5, y: 0.86, r: 0.068, rz: 0.04 },
    { x: 0.08, h: 0.52, y: 0.87, r: 0.068, rz: -0.02 },
    { x: 0.23, h: 0.42, y: 0.81, r: 0.062, rz: -0.1 },
    { x: 0.38, h: 0.34, y: 0.52, r: 0.065, rz: -0.58 },
  ];

  fingerSpecs.forEach((f) => {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, f.h - f.r * 2, 8, 16), gloveMat);
    finger.position.set(f.x, f.y, 0);
    finger.rotation.z = f.rz;
    group.add(finger);
  });

  return group;
}

function buildVialsRackMesh() {
  const group = new THREE.Group();

  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1b4361, roughness: 0.3, metalness: 0.22 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f9ff,
    roughness: 0.1,
    transparent: true,
    opacity: 0.62,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.34, 0.92), navyMat);
  base.position.y = -0.76;
  group.add(base);

  const midRail = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.08, 0.72), railMat);
  midRail.position.y = -0.15;
  group.add(midRail);

  const vialColors = [0xdc2626, 0x7c3aed, 0x0284c7, 0x059669, 0xd97706];
  vialColors.forEach((hex, idx) => {
    const x = -0.76 + idx * 0.38;
    const h = idx % 2 === 1 ? 1.18 : 1.04;

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 24), glassMat);
    tube.position.set(x, -0.58 + h / 2, 0);
    group.add(tube);

    const liquidMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.2 });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, h * 0.42, 20), liquidMat);
    liquid.position.set(x, -0.58 + (h * 0.42) / 2 + 0.04, 0);
    group.add(liquid);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.132, 0.2, 24), liquidMat);
    cap.position.set(x, -0.58 + h + 0.08, 0);
    group.add(cap);
  });

  return group;
}

function buildDefaultCrateMesh() {
  const group = new THREE.Group();

  const crateMat = new THREE.MeshStandardMaterial({ color: 0xe2eef8, roughness: 0.36, metalness: 0.1 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1b4361, roughness: 0.3, metalness: 0.25 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x079fad, roughness: 0.25, metalness: 0.2 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.32, 1.55), crateMat);
  box.position.y = -0.22;
  group.add(box);

  const band = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 1.6), tealMat);
  band.position.y = 0.05;
  group.add(band);

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 1.62), navyMat);
  topCap.position.y = 0.46;
  group.add(topCap);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.04), navyMat);
  badge.position.set(0, -0.35, 0.78);
  group.add(badge);

  return group;
}

function buildProductMesh(product) {
  const sku = String(product?.sku || '').toUpperCase();
  const name = String(product?.name || '').toLowerCase();

  if (sku === 'NS-PCR-100' || name.includes('pcr') || name.includes('reagent')) {
    return buildPcrKitMesh();
  }
  if (sku === 'NS-SWB-200' || name.includes('swab')) {
    return buildSwabPackMesh();
  }
  if (sku === 'NS-GLV-300' || name.includes('glove') || name.includes('nitrile')) {
    return buildGlovesBoxMesh();
  }
  if (sku === 'NS-VIL-400' || name.includes('vial') || name.includes('vacutainer')) {
    return buildVialsRackMesh();
  }
  return buildDefaultCrateMesh();
}

export function Product3DViewer({ product, targetYaw = null, flipTrigger = 0, fallbackImage = '' }) {
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const targetYawRef = useRef(null);

  // Sync external targetYaw glides (Front / Back / Side)
  useEffect(() => {
    if (typeof targetYaw === 'number') {
      targetYawRef.current = targetYaw;
    }
  }, [targetYaw]);

  // Half-turn 180-deg flip trigger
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
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.55, 4.4);
    camera.lookAt(0, -0.08, 0);

    // Studio 3-point lighting
    const hemi = new THREE.HemisphereLight(0xe1eef8, 0x133148, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(3.2, 4.6, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-3.5, 2.2, -3.2);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    const mesh = buildProductMesh(product);
    pivot.add(mesh);
    pivot.add(createBasePedestal());
    scene.add(pivot);

    // Turntable interaction state (N07 physics)
    let yaw = 0.42;
    let pitch = 0.08;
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
      pitch = Math.max(-0.42, Math.min(0.52, pitch + dy * 0.006));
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
      targetYawRef.current = null;
      yawVelocity += e.deltaY * 0.0008;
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
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);

      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [product]);

  if (webglFailed) {
    return fallbackImage ? (
      <img src={fallbackImage} alt={product?.name || 'Product 3D fallback'} className="w-full h-full object-contain max-h-52" />
    ) : null;
  }

  return (
    <div
      ref={mountRef}
      aria-label={`Interactive 3D model of ${product?.name || 'product'}`}
      className="w-full h-[210px] sm:h-[235px] select-none"
    />
  );
}
