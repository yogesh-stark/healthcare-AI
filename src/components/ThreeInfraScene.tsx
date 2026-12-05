import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Eye,
  RotateCw,
  ShieldAlert,
} from 'lucide-react';
import type { IncidentRecord, ServiceId, SimulatedService } from '../types/sentinel';

interface ThreeInfraSceneProps {
  services: SimulatedService[];
  activeIncident: IncidentRecord | null;
  onInspectIncident: () => void;
}

type CameraPresetId = 'overview' | 'web-app' | 'api' | 'database' | 'auth' | 'notification' | 'network';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const NODE_POSITIONS: Record<ServiceId, [number, number, number]> = {
  'web-app': [0, 0, -5.8],
  api: [0, 0, -1.8],
  database: [-5.0, 0, 1.8],
  auth: [0, 0, 2.0],
  notification: [5.0, 0, 1.8],
  network: [0, 0, 6.2],
};

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'overview', label: 'Overview', position: [10.5, 8.2, 12.2], target: [0, 1.1, 0.2] },
  { id: 'web-app', label: 'Web App', position: [3.2, 3.6, -1.8], target: [0, 1.3, -5.8] },
  { id: 'api', label: 'API Tier', position: [4.2, 3.8, 1.6], target: [0, 1.3, -1.8] },
  { id: 'database', label: 'Database', position: [-2.2, 3.9, 5.4], target: [-5.0, 1.3, 1.8] },
  { id: 'auth', label: 'Auth', position: [3.5, 3.4, 5.2], target: [0, 1.2, 2.0] },
  { id: 'notification', label: 'Notify', position: [7.8, 3.8, 5.4], target: [5.0, 1.4, 1.8] },
  { id: 'network', label: 'Network Hub', position: [4.6, 4.2, 10.6], target: [0, 1.4, 6.2] },
];

const EDGES: Array<[ServiceId, ServiceId]> = [
  ['web-app', 'api'],
  ['api', 'database'],
  ['api', 'auth'],
  ['api', 'notification'],
  ['database', 'network'],
  ['auth', 'network'],
  ['notification', 'network'],
];

const STATUS_HEX: Record<SimulatedService['status'], number> = {
  healthy: 0xc8ff2e,
  degraded: 0xff9422,
  critical: 0xff3d7f,
};

function createTechFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#130a22';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle multi-hue architectural floor grid
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 61, 127, 0.09)';
  ctx.lineWidth = 1;
  for (let i = 32; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
  grad.addColorStop(0, 'rgba(6, 2, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 2, 12, 0.32)');
  grad.addColorStop(1, 'rgba(6, 2, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const ThreeInfraScene: React.FC<ThreeInfraSceneProps> = ({
  services,
  activeIncident,
  onInspectIncident,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const servicesRef = useRef<SimulatedService[]>(services);
  const selectedIdRef = useRef<ServiceId>('database');

  const [selectedId, setSelectedId] = useState<ServiceId>('database');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [autoRotate, setAutoRotate] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const autoRotateRef = useRef(autoRotate);
  const presetTriggerRef = useRef<{ preset: CameraPreset; version: number }>({
    preset: CAMERA_PRESETS[0],
    version: 0,
  });

  useEffect(() => {
    servicesRef.current = services;
  }, [services]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const applyCameraPreset = (presetId: CameraPresetId) => {
    const found = CAMERA_PRESETS.find((p) => p.id === presetId) ?? CAMERA_PRESETS[0];
    setActivePreset(presetId);
    if (presetId !== 'overview') {
      setSelectedId(presetId);
    }
    presetTriggerRef.current = {
      preset: found,
      version: presetTriggerRef.current.version + 1,
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        powerPreference: 'high-performance',
        antialias: true,
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context. Use the 2D Dependency Map on the Dashboard.');
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuName = debugExt ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|ANGLE.*Google/i.test(gpuName);

    if (isSoftwareGl) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
      renderer.shadowMap.enabled = false;
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x110820);
    scene.fog = new THREE.FogExp2(0x110820, 0.021);

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 800) / (container.clientHeight || 600),
      0.1,
      120
    );
    camera.position.set(10.5, 8.2, 12.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.target.set(0, 1.1, 0.2);

    // Studio IBL environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;

    // Key warm light + cool hemisphere fill
    const keyLight = new THREE.DirectionalLight(0xfff1d8, 2.4);
    keyLight.position.set(9, 14, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x88d4ff, 0x261242, 0.9);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xff3d7f, 0.85);
    rimLight.position.set(-10, 6, -9);
    scene.add(rimLight);

    // Architectural grid floor
    const floorTex = createTechFloorTexture();
    floorTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floorGeo = new THREE.PlaneGeometry(44, 44);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.22,
      envMapIntensity: 0.6,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    // Shared materials with varied roughness >= 0.25 delta
    const darkChassisMat = new THREE.MeshStandardMaterial({
      color: 0x1b102d,
      roughness: 0.58,
      metalness: 0.45,
      envMapIntensity: 0.85,
    });
    const brushedAlloyMat = new THREE.MeshStandardMaterial({
      color: 0x8e86b8,
      roughness: 0.28,
      metalness: 0.86,
      envMapIntensity: 1.0,
    });
    const apricotMat = new THREE.MeshStandardMaterial({
      color: 0xf4dfba,
      roughness: 0.68,
      metalness: 0.12,
      envMapIntensity: 0.7,
    });
    const glassMat = isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x00e5ff,
          roughness: 0.2,
          metalness: 0.1,
          transparent: true,
          opacity: 0.55,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x00e5ff,
          roughness: 0.15,
          metalness: 0.05,
          transmission: 0.55,
          thickness: 0.4,
          ior: 1.45,
        });

    const nodeGroups = new Map<ServiceId, THREE.Group>();
    const beaconMats = new Map<ServiceId, THREE.MeshStandardMaterial>();
    const selectionRings = new Map<ServiceId, THREE.Mesh>();
    const animParts: {
      authTorus?: THREE.Mesh;
      networkDish?: THREE.Group;
      notifyRings: THREE.Mesh[];
    } = { notifyRings: [] };

    const makeBeaconMat = (id: ServiceId) => {
      const m = new THREE.MeshStandardMaterial({
        color: 0xc8ff2e,
        emissive: 0xc8ff2e,
        emissiveIntensity: 0.85,
        roughness: 0.3,
        metalness: 0.2,
      });
      beaconMats.set(id, m);
      return m;
    };

    const addBaseAndShadow = (group: THREE.Group, id: ServiceId, radius = 1.65) => {
      const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.2, radius * 2.2), shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.02;
      group.add(shadowPlane);

      const selRing = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.92, radius * 1.05, 40),
        new THREE.MeshBasicMaterial({
          color: 0x00e5ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      );
      selRing.rotation.x = -Math.PI / 2;
      selRing.position.y = 0.035;
      selRing.visible = id === selectedIdRef.current;
      group.add(selRing);
      selectionRings.set(id, selRing);

      // Invisible hit proxy for smooth raycasting
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.95, radius * 0.95, 2.8, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 1.4;
      hitMesh.userData.serviceId = id;
      group.add(hitMesh);
    };

    // 1. Web App Kiosk (5 parts + shadow/ring)
    {
      const g = new THREE.Group();
      g.position.set(...NODE_POSITIONS['web-app']);
      addBaseAndShadow(g, 'web-app', 1.4);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.28, 24), darkChassisMat);
      plinth.position.y = 0.14;
      plinth.castShadow = true;
      const column = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.45), brushedAlloyMat);
      column.position.y = 0.95;
      column.castShadow = true;
      const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.18), darkChassisMat);
      visorFrame.position.set(0, 1.8, 0.12);
      visorFrame.rotation.x = -0.22;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.08), glassMat);
      screen.position.set(0, 1.81, 0.2);
      screen.rotation.x = -0.22;
      const crownBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 16), makeBeaconMat('web-app'));
      crownBeacon.position.set(0, 2.45, 0);
      g.add(plinth, column, visorFrame, screen, crownBeacon);
      scene.add(g);
      nodeGroups.set('web-app', g);
    }

    // 2. Appointment API Compute Rack (7 parts)
    {
      const g = new THREE.Group();
      g.position.set(...NODE_POSITIONS.api);
      addBaseAndShadow(g, 'api', 1.6);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.6), darkChassisMat);
      plinth.position.y = 0.12;
      g.add(plinth);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 1.28), i % 2 === 0 ? darkChassisMat : brushedAlloyMat);
        blade.position.y = 0.48 + i * 0.4;
        blade.castShadow = true;
        g.add(blade);
      }
      const busbar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.2), makeBeaconMat('api'));
      busbar.position.set(0.75, 1.15, 0.58);
      const topFin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 1.0), apricotMat);
      topFin.position.y = 2.02;
      g.add(busbar, topFin);
      scene.add(g);
      nodeGroups.set('api', g);
    }

    // 3. Database Service Twin Vault Cluster (6 parts)
    {
      const g = new THREE.Group();
      g.position.set(...NODE_POSITIONS.database);
      addBaseAndShadow(g, 'database', 1.75);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 1.5), darkChassisMat);
      plate.position.y = 0.12;
      const drumL = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.65, 28), brushedAlloyMat);
      drumL.position.set(-0.62, 1.05, 0);
      drumL.castShadow = true;
      const drumR = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.65, 28), brushedAlloyMat);
      drumR.position.set(0.62, 1.05, 0);
      drumR.castShadow = true;
      const collarL = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.07, 12, 28), makeBeaconMat('database'));
      collarL.rotation.x = Math.PI / 2;
      collarL.position.set(-0.62, 1.55, 0);
      const collarR = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.07, 12, 28), beaconMats.get('database')!);
      collarR.rotation.x = Math.PI / 2;
      collarR.position.set(0.62, 1.55, 0);
      const manifold = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.45), darkChassisMat);
      manifold.position.set(0, 1.98, 0);
      g.add(plate, drumL, drumR, collarL, collarR, manifold);
      scene.add(g);
      nodeGroups.set('database', g);
    }

    // 4. Authentication Service Crypto Pedestal (5 parts)
    {
      const g = new THREE.Group();
      g.position.set(...NODE_POSITIONS.auth);
      addBaseAndShadow(g, 'auth', 1.4);
      const hexBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.3, 6), darkChassisMat);
      hexBase.position.y = 0.15;
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.5, 0.24), brushedAlloyMat);
      pillarL.position.set(-0.65, 1.0, 0);
      const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.5, 0.24), brushedAlloyMat);
      pillarR.position.set(0.65, 1.0, 0);
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glassMat);
      prism.position.y = 1.35;
      const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 14, 32), makeBeaconMat('auth'));
      shieldRing.position.y = 1.35;
      animParts.authTorus = shieldRing;
      g.add(hexBase, pillarL, pillarR, prism, shieldRing);
      scene.add(g);
      nodeGroups.set('auth', g);
    }

    // 5. Notification Service Emitter Array (6 parts)
    {
      const g = new THREE.Group();
      g.position.set(...NODE_POSITIONS.notification);
      addBaseAndShadow(g, 'notification', 1.45);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.32, 20), darkChassisMat);
      base.position.y = 0.16;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.05, 16), brushedAlloyMat);
      mast.position.y = 1.25;
      g.add(base, mast);
      const notifMat = makeBeaconMat('notification');
      [1.05, 1.45, 1.85].forEach((yPos, i) => {
        const disc = new THREE.Mesh(
          new THREE.TorusGeometry(0.65 - i * 0.12, 0.055, 12, 28),
          i === 2 ? notifMat : apricotMat
        );
        disc.rotation.x = Math.PI / 2;
        disc.position.y = yPos;
        animParts.notifyRings.push(disc);
        g.add(disc);
      });
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), notifMat);
      tip.position.y = 2.38;
      g.add(tip);
      scene.add(g);
      nodeGroups.set('notification', g);
    }

    // 6. Hospital Network Gateway Core Dish Hub (5 parts)
    {
      const g = new THREE.Group();
      g.position.set(...NODE_POSITIONS.network);
      addBaseAndShadow(g, 'network', 1.85);
      const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 0.36, 8), darkChassisMat);
      hubBase.position.y = 0.18;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.1, 16), brushedAlloyMat);
      stem.position.y = 0.86;
      const dishAssembly = new THREE.Group();
      dishAssembly.position.y = 1.55;
      const dishPoints = [
        new THREE.Vector2(0.05, 0),
        new THREE.Vector2(0.65, 0.12),
        new THREE.Vector2(1.1, 0.42),
        new THREE.Vector2(1.22, 0.56),
      ];
      const dishBowl = new THREE.Mesh(
        new THREE.LatheGeometry(dishPoints, 28),
        new THREE.MeshStandardMaterial({
          color: 0xd9d2f5,
          roughness: 0.35,
          metalness: 0.72,
          side: THREE.DoubleSide,
        })
      );
      dishBowl.rotation.x = -0.35;
      const emitterOrb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 18), makeBeaconMat('network'));
      emitterOrb.position.set(0, 0.72, -0.22);
      dishAssembly.add(dishBowl, emitterOrb);
      animParts.networkDish = dishAssembly;
      g.add(hubBase, stem, dishAssembly);
      scene.add(g);
      nodeGroups.set('network', g);
    }

    // Fiber Conduits + Animated Instanced Telemetry Packets
    const edgeCurves: Array<{ from: ServiceId; to: ServiceId; curve: THREE.CatmullRomCurve3; mat: THREE.MeshStandardMaterial }> = [];
    for (const [fromId, toId] of EDGES) {
      const pA = new THREE.Vector3(...NODE_POSITIONS[fromId]);
      const pB = new THREE.Vector3(...NODE_POSITIONS[toId]);
      const mid = pA.clone().lerp(pB, 0.5);
      mid.y = 0.55;
      pA.y = 0.42;
      pB.y = 0.42;

      const curve = new THREE.CatmullRomCurve3([pA, mid, pB]);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.055, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.4,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tubeMesh);
      edgeCurves.push({ from: fromId, to: toId, curve, mat: tubeMat });
    }

    const packetCount = edgeCurves.length * 3;
    const packetGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const packetInstanced = new THREE.InstancedMesh(packetGeo, packetMat, packetCount);
    scene.add(packetInstanced);

    // Pre-allocated math scratch objects (zero per-frame GC allocation)
    const scratchDummy = new THREE.Object3D();
    const scratchVec = new THREE.Vector3();
    const scratchCamPos = new THREE.Vector3();
    const scratchTarget = new THREE.Vector3();
    const scratchColor = new THREE.Color();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    // Pointer click-vs-drag raycasting
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const intersects = raycaster.intersectObjects(Array.from(nodeGroups.values()), true);
      for (const hit of intersects) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj && !obj.userData.serviceId) {
          obj = obj.parent;
        }
        if (obj?.userData?.serviceId) {
          const id = obj.userData.serviceId as ServiceId;
          applyCameraPreset(id);
          break;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let activeTransition = false;
    let lastPresetVer = presetTriggerRef.current.version;
    const onControlsStart = () => {
      activeTransition = false;
    };
    controls.addEventListener('start', onControlsStart);

    // Context loss & resize observers
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D WebGL context was interrupted. Attempting recovery...');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, Math.floor(entry.contentRect.width));
      const h = Math.max(200, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let disposed = false;

    const afterDraw = () => {
      if (isSoftwareGl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (fence) {
          gl.flush();
          gl.deleteSync(fence);
        }
      }
    };

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);

      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Sync camera preset transitions smoothly via MathUtils.damp
      if (presetTriggerRef.current.version !== lastPresetVer) {
        lastPresetVer = presetTriggerRef.current.version;
        activeTransition = true;
      }

      if (activeTransition) {
        const preset = presetTriggerRef.current.preset;
        scratchCamPos.set(...preset.position);
        scratchTarget.set(...preset.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, scratchCamPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, scratchCamPos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, scratchCamPos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, scratchTarget.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, scratchTarget.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, scratchTarget.z, 6, dt);
        if (camera.position.distanceTo(scratchCamPos) < 0.04) {
          activeTransition = false;
        }
      }

      controls.autoRotate = autoRotateRef.current && !activeTransition;
      controls.autoRotateSpeed = 0.55;
      controls.update();

      // Update beacons & selection rings from mutable live servicesRef
      const currentServices = servicesRef.current;
      const svcMap = new Map<ServiceId, SimulatedService>();
      for (const s of currentServices) {
        svcMap.set(s.id, s);
        const mat = beaconMats.get(s.id);
        if (mat) {
          const hex = STATUS_HEX[s.status];
          mat.color.setHex(hex);
          mat.emissive.setHex(hex);
          mat.emissiveIntensity =
            s.status === 'critical' ? 1.2 + Math.sin(elapsed * 7) * 0.45 : s.status === 'degraded' ? 0.95 : 0.75;
        }
        const ring = selectionRings.get(s.id);
        if (ring) {
          ring.visible = s.id === selectedIdRef.current;
        }
      }

      // Subtle mechanical motion on parts
      if (animParts.authTorus) {
        animParts.authTorus.rotation.y = elapsed * 0.85;
      }
      if (animParts.networkDish) {
        animParts.networkDish.rotation.y = Math.sin(elapsed * 0.45) * 0.38;
      }
      animParts.notifyRings.forEach((r, i) => {
        r.rotation.z = elapsed * (0.4 + i * 0.15);
      });

      // Update conduit edges + instanced packet positions
      let idx = 0;
      for (const edge of edgeCurves) {
        const fromSvc = svcMap.get(edge.from);
        const toSvc = svcMap.get(edge.to);
        const broken =
          fromSvc?.status === 'critical' || toSvc?.status === 'critical'
            ? 'critical'
            : fromSvc?.status === 'degraded' || toSvc?.status === 'degraded'
              ? 'degraded'
              : 'healthy';
        const edgeHex = STATUS_HEX[broken];
        edge.mat.color.setHex(edgeHex);
        edge.mat.emissive.setHex(edgeHex);
        scratchColor.setHex(broken === 'healthy' ? 0x00e5ff : edgeHex);

        const speed = broken === 'critical' ? 0.18 : broken === 'degraded' ? 0.34 : 0.62;
        for (let b = 0; b < 3; b++) {
          const raw = (elapsed * speed + b / 3) % 1;
          const t = Math.min(0.9999, Math.max(0, raw < 0 ? raw + 1 : raw));
          edge.curve.getPointAt(t, scratchVec);
          scratchDummy.position.copy(scratchVec);
          const scale = broken === 'critical' ? 1.3 : 1.0;
          scratchDummy.scale.setScalar(scale);
          scratchDummy.updateMatrix();
          packetInstanced.setMatrixAt(idx, scratchDummy.matrix);
          packetInstanced.setColorAt(idx, scratchColor);
          idx++;
        }
      }
      packetInstanced.instanceMatrix.needsUpdate = true;
      if (packetInstanced.instanceColor) packetInstanced.instanceColor.needsUpdate = true;

      renderer.render(scene, camera);
      afterDraw();
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      roomEnv.dispose();
      envTex.dispose();
      pmrem.dispose();
      floorTex.dispose();
      shadowTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const m = mesh.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m?.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  const inspectedService = useMemo(
    () => services.find((s) => s.id === selectedId) ?? services[0],
    [services, selectedId]
  );

  const hasFault = Boolean(activeIncident && activeIncident.status !== 'resolved');

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] min-h-[520px] bg-[#110820] overflow-hidden select-none">
      {/* Isolated WebGL Mount (never receives React overlay state re-renders) */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#110820]/95 z-20">
          <div className="max-w-md rounded-2xl bg-[#160C24] border-2 border-[#FF3D7F] p-6 text-center text-[#F6F0FF] space-y-2">
            <AlertTriangle className="w-8 h-8 text-[#FF9422] mx-auto" />
            <h2 className="font-display font-bold text-lg">3D Renderer Notice</h2>
            <p className="text-sm text-[#D6C8F0]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Top-Left Title & Selected Service Telemetry Inspector (Solid opaque/semi-opaque, NO backdrop-filter over WebGL) */}
      {inspectedService && (
        <div className="absolute top-4 left-4 z-10 w-[290px] sm:w-[320px] rounded-2xl bg-[#12091E]/92 border-2 border-[#332052] p-4 text-[#F6F0FF] shadow-xl space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-extrabold text-[#00E5FF]">
                3D Hospital Infrastructure Twin
              </div>
              <h2 className="font-display font-bold text-base text-[#F6F0FF] mt-0.5">
                {inspectedService.name}
              </h2>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                inspectedService.status === 'critical'
                  ? 'bg-[#FF3D7F]/25 border-[#FF3D7F] text-[#FF85AE]'
                  : inspectedService.status === 'degraded'
                    ? 'bg-[#FF9422]/25 border-[#FF9422] text-[#FF9422]'
                    : 'bg-[#C8FF2E]/20 border-[#C8FF2E] text-[#C8FF2E]'
              }`}
            >
              {inspectedService.status.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-[#1D1030] border border-[#332052] p-2">
            <div>
              <div className="text-[10px] text-[#D6C8F0]">Latency</div>
              <div className="font-mono-tabular font-bold text-sm text-[#C8FF2E]">
                {inspectedService.responseTimeMs}ms
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#D6C8F0]">CPU</div>
              <div className="font-mono-tabular font-bold text-sm text-[#00E5FF]">
                {inspectedService.cpuPercent}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#D6C8F0]">RAM</div>
              <div className="font-mono-tabular font-bold text-sm text-[#FF9422]">
                {inspectedService.memoryPercent}%
              </div>
            </div>
          </div>

          {hasFault && activeIncident && (
            <button
              type="button"
              onClick={onInspectIncident}
              className="w-full py-2 px-3 rounded-xl bg-[#FF3D7F] hover:bg-[#e32d6b] text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Inspect Active Incident ({activeIncident.id})</span>
            </button>
          )}
        </div>
      )}

      {/* Single Compact Collapsible Bottom Camera & Focus Dock (<= 15% height, NO backdrop-blur) */}
      <div className="absolute bottom-14 md:bottom-4 left-1/2 -translate-x-1/2 z-10 max-w-[95vw]">
        <div className="rounded-2xl bg-[#12091E]/95 border-2 border-[#332052] px-3 py-2 text-[#F6F0FF] shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] font-bold text-[#00E5FF]">
              <Eye className="w-3.5 h-3.5 text-[#C8FF2E]" />
              <span>3D Camera Focus</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                  autoRotate
                    ? 'bg-[#C8FF2E]/20 border-[#C8FF2E] text-[#C8FF2E]'
                    : 'bg-[#1D1030] border-[#332052] text-[#D6C8F0]'
                }`}
              >
                <RotateCw className="w-3 h-3" />
                <span>{autoRotate ? 'Orbit On' : 'Orbit Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className="p-1 rounded-lg bg-[#1D1030] hover:bg-[#2E1D47] text-[#D6C8F0]"
                aria-label={dockCollapsed ? 'Expand camera controls' : 'Collapse camera controls'}
              >
                {dockCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {!dockCollapsed && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyCameraPreset(preset.id)}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-bold transition-colors ${
                    activePreset === preset.id
                      ? 'bg-[#C8FF2E] text-[#12091E]'
                      : 'bg-[#1D1030] hover:bg-[#2E1D47] text-[#D6C8F0]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
