import { FEATURED_PHOTO } from '../gallery.js?v=4';
import { clamp, damp } from '../mechanics.js?v=1';

export function buildExperience(kit) {
  const { THREE, collection, mesh, box, cylinder, material, texture, image, sculpt, register, status, invalidate } = kit;
  const group = new THREE.Group();
  group.name = 'photo-light-table';

  const photos = collection.items;
  const entryIndex = Math.max(0, photos.findIndex(item => item.id === FEATURED_PHOTO));

  // Owned disposable resources
  const ownedGeometries = new Set();
  const ownedMaterials = new Set();
  const ownGeo = (g) => { if (g) ownedGeometries.add(g); return g; };
  const ownMat = (m) => { if (m) ownedMaterials.add(m); return m; };

  // Refined material palette with high roughness contrast (matte slate/velvet vs brushed brass)
  const brass = kit.brass || material('#d4a853', 0.24, 0.90);
  const darkBrass = material('#8f7038', 0.36, 0.78);
  const obsidian = material('#171b23', 0.56, 0.42);
  const slate = material('#252a34', 0.78, 0.14);
  const plinth = material('#1e222b', 0.84, 0.08);
  const velvet = material('#12141a', 0.94, 0.02);
  const diffuserMat = ownMat(new THREE.MeshBasicMaterial({ color: '#f3d79a', toneMapped: false }));
  const backlightMat = ownMat(new THREE.MeshBasicMaterial({ color: '#2b261d', toneMapped: false }));

  // Grounding contact shadow
  sculpt.contactShadow(4.7, 2.2, group, 0.012, 0.52, 0, 0.05);

  // ── Architectural Stepped Light-Table Chassis ──
  sculpt.rounded(8.8, 0.24, 3.28, plinth, group, [0, 0.14, 0.06], 0.08);
  sculpt.rounded(7.85, 0.15, 2.46, obsidian, group, [0, 0.32, 0.04], 0.055);
  box(7.52, 0.032, 0.05, brass, 0, 0.39, 1.24, group);
  box(7.52, 0.032, 0.05, brass, 0, 0.39, -1.16, group);
  for (const x of [-4.05, 4.05]) {
    for (const z of [-1.25, 1.35]) {
      cylinder(0.16, 0.18, 0.08, darkBrass, x, 0.04, z, group, 20);
    }
  }

  // Dual machined side stanchions + illuminated optical light bars
  for (const side of [-1, 1]) {
    const x = side * 3.56;
    sculpt.rounded(0.22, 5.15, 0.56, obsidian, group, [x, 2.88, -0.34], 0.05);
    sculpt.rounded(0.62, 0.16, 0.96, darkBrass, group, [x, 0.46, -0.32], 0.04);
    box(0.045, 4.65, 0.045, diffuserMat, x - side * 0.1, 2.98, -0.05, group).castShadow = false;
    box(0.03, 4.82, 0.06, brass, x + side * 0.11, 2.95, -0.1, group);
  }

  // Overhead cantilevered museum gallery light hood
  const hood = new THREE.Group();
  hood.position.set(0, 5.56, -0.12);
  group.add(hood);
  sculpt.rounded(7.36, 0.18, 0.54, obsidian, hood, [0, 0, 0], 0.05);
  box(7.1, 0.03, 0.04, brass, 0, -0.09, 0.25, hood);
  const topDiffuser = box(6.5, 0.04, 0.16, diffuserMat, 0, -0.095, 0.06, hood);
  topDiffuser.castShadow = false;

  // Main beveled display housing & backlit diffusion bay
  sculpt.rounded(7.02, 4.96, 0.28, slate, group, [0, 3.02, -0.22], 0.07);
  sculpt.bevelFrame(6.58, 4.54, 0.14, 0.24, obsidian, group, [0, 3.02, -0.03], brass);
  const backBay = box(6.52, 4.48, 0.04, backlightMat, 0, 3.02, -0.01, group);
  backBay.castShadow = false;
  box(6.48, 4.44, 0.02, velvet, 0, 3.02, 0.015, group).castShadow = false;

  // Print carrier group for smooth vertical/scale transitions
  const printStage = new THREE.Group();
  printStage.position.set(0, 3.02, 0.095);
  group.add(printStage);
  const print = image(photos[entryIndex].image, 1, 1, printStage);
  print.castShadow = false;

  // Subtle brass hover frame border around the active print
  const printBorderMat = ownMat(new THREE.MeshBasicMaterial({
    color: '#e5be6f',
    transparent: true,
    opacity: 0.22,
    toneMapped: false,
  }));
  const printBorder = new THREE.LineLoop(
    ownGeo(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.506, -0.506, 0.012),
      new THREE.Vector3(0.506, -0.506, 0.012),
      new THREE.Vector3(0.506, 0.506, 0.012),
      new THREE.Vector3(-0.506, 0.506, 0.012),
    ])),
    printBorderMat,
  );
  printStage.add(printBorder);

  // Museum overhead key & subtle warm bounce light
  const key = new THREE.PointLight('#ffe5b4', 18, 9.5, 1.5);
  key.position.set(0, 5.25, 2.35);
  group.add(key);

  // Live engraved museum nameplate on the front apron
  const nameplate = sculpt.plaque(
    photos[entryIndex]?.title || 'PHOTO ARCHIVE',
    `01 / ${photos.length} · 曝光 100%`,
    2.62,
    0.48,
    group,
    [-2.18, 0.56, 1.12],
  );
  nameplate.rotation.x = -0.44;
  sculpt.rounded(2.74, 0.56, 0.08, obsidian, group, [-2.18, 0.54, 1.07], 0.03).rotation.x = -0.44;

  // ── Tactile Spring-Return Brass Paddles (Prev / Next) ──
  const paddles = [];
  for (const [direction, id, label] of [[-1, 'prev-frame', '上一张照片'], [1, 'next-frame', '下一张照片']]) {
    const baseX = direction * 3.86;
    const pivot = new THREE.Group();
    pivot.position.set(baseX, 2.94, 0.14);
    group.add(pivot);

    // Mounting arm connecting stanchion to paddle
    box(0.42, 0.14, 0.16, darkBrass, -direction * 0.2, 0, -0.18, pivot);
    const paddleMat = ownMat(new THREE.MeshStandardMaterial({
      color: '#cfa352',
      roughness: 0.25,
      metalness: 0.88,
      emissive: '#3a280a',
      emissiveIntensity: 0,
    }));
    const body = sculpt.rounded(0.42, 1.02, 0.44, paddleMat, pivot, [0, 0, 0], 0.09);
    // Embossed directional arrow chevron on face
    const arrowMat = ownMat(new THREE.MeshBasicMaterial({ color: '#11141c', toneMapped: false }));
    box(0.18, 0.032, 0.02, arrowMat, 0, 0, 0.23, pivot).castShadow = false;
    for (const tilt of [-1, 1]) {
      const wing = box(0.13, 0.032, 0.02, arrowMat, direction * 0.068, tilt * 0.044, 0.23, pivot);
      wing.rotation.z = -direction * tilt * 0.74;
      wing.castShadow = false;
    }

    const entry = { pivot, direction, baseX, kick: 0, hovered: false, mat: paddleMat };
    paddles.push(entry);

    register(body, {
      id,
      label,
      mode: 'click',
      anchor: [0, 0, 0.22],
      beaconRadius: 0.9,
      hint: direction < 0 ? '点按左侧黄铜拨片，切换到上一张摄影作品' : '点按右侧黄铜拨片，切换到下一张摄影作品',
      stateText: () => `${String(index + 1).padStart(2, '0')} / ${photos.length}`,
      onHover(active) {
        entry.hovered = active;
        invalidate();
      },
      onClick() {
        entry.kick = 1;
        setFrame(index + direction);
      },
    });
  }

  // ── Illuminated Optical Dimmer Rail & Carriage ──
  const railGroup = new THREE.Group();
  railGroup.position.set(1.55, 0.56, 1.08);
  group.add(railGroup);
  sculpt.rounded(2.74, 0.16, 0.36, obsidian, railGroup, [0, -0.04, 0], 0.045);
  box(2.26, 0.045, 0.06, darkBrass, 0, 0.03, 0.04, railGroup);

  const scaleTicks = [];
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const tickMat = ownMat(new THREE.MeshBasicMaterial({ color: '#534730', toneMapped: false }));
    const tick = box(0.035, 0.028, 0.08, tickMat, (t - 0.5) * 2.1, 0.052, -0.09, railGroup);
    tick.castShadow = false;
    scaleTicks.push({ tick, mat: tickMat, threshold: 0.46 + t * 0.54 });
  }

  const sliderGroup = new THREE.Group();
  sliderGroup.position.set(1.05, 0.08, 0.04);
  railGroup.add(sliderGroup);
  const sliderMat = ownMat(new THREE.MeshStandardMaterial({
    color: '#d9b060',
    roughness: 0.22,
    metalness: 0.9,
    emissive: '#4d360d',
    emissiveIntensity: 0.08,
  }));
  const sliderBody = sculpt.rounded(0.32, 0.24, 0.34, sliderMat, sliderGroup, [0, 0, 0], 0.065);
  const sliderStripe = box(0.045, 0.16, 0.36, diffuserMat, 0, 0.01, 0.01, sliderGroup);
  sliderStripe.castShadow = false;

  // Status jewel on dimmer console
  const lightBeacon = sculpt.beacon(0.055, '#ecc87c', railGroup, [1.24, 0.04, 0.17], darkBrass);

  let index = entryIndex;
  let targetLight = 1;
  let visualLight = 1;
  let dragDistance = 0;
  let frameTransition = 0;
  let printHovered = false;
  let sliderHovered = false;
  let activeNow = false;

  function updateNameplate() {
    const item = photos[index];
    nameplate.userData.updatePlaque?.(
      item?.title || '未命名摄影',
      `${String(index + 1).padStart(2, '0')} / ${photos.length} · 曝光 ${Math.round(targetLight * 100)}%`,
    );
  }

  function applyLightVisual(level) {
    print.material.color.setScalar(level);
    const norm = (level - 0.46) / 0.54;
    sliderGroup.position.x = (norm - 0.5) * 2.1;
    key.intensity = 10 + norm * 11;
    backlightMat.color.setRGB(0.08 + norm * 0.14, 0.07 + norm * 0.11, 0.05 + norm * 0.07);
    scaleTicks.forEach(({ mat, threshold }) => {
      mat.color.set(level + 0.01 >= threshold ? '#f0ca7d' : '#3a352a');
    });
    lightBeacon.setState(level > 0.78 ? '#ecc87c' : '#85a6cc', 0.65 + norm * 0.55);
  }

  function setFrame(next, announce = true) {
    index = ((Number(next) || 0) % photos.length + photos.length) % photos.length;
    const item = photos[index];
    const ratio = (item.width || 4) / (item.height || 3);
    const height = Math.min(4.28, 6.24 / ratio);
    const width = height * ratio;
    print.scale.set(width, height, 1);
    printBorder.scale.set(width, height, 1);
    print.material.map = texture(item.image);
    print.material.needsUpdate = true;
    frameTransition = kit.reducedMotion?.() ? 0 : 1;
    updateNameplate();
    if (announce) status(`${item.title} · 第 ${index + 1} / ${photos.length} 张 · 点按画幅看大图`);
    invalidate();
  }

  function setLight(value, announce = true) {
    targetLight = clamp(value, 0.46, 1);
    if (kit.reducedMotion?.()) {
      visualLight = targetLight;
      applyLightVisual(visualLight);
    }
    updateNameplate();
    if (announce) status(`背光照度 ${Math.round(targetLight * 100)}%`);
    invalidate();
  }

  register(sliderBody, {
    id: 'light',
    label: '背光调光滑杆',
    mode: 'drag-click',
    anchor: [0, 0.06, 0.18],
    beaconRadius: 0.75,
    hint: '左右拖动调节透光台亮度；轻点在标准与柔光之间切换',
    stateText: () => `曝光 ${Math.round(targetLight * 100)}%`,
    onHover(active) {
      sliderHovered = active;
      invalidate();
    },
    onDown: () => { dragDistance = 0; },
    onDrag: ({ dx }) => {
      dragDistance += Math.abs(dx);
      setLight(targetLight + dx * 0.0055);
    },
    onKey(keyName) {
      if (keyName === 'ArrowLeft' || keyName === 'ArrowDown') setLight(targetLight - 0.12);
      if (keyName === 'ArrowRight' || keyName === 'ArrowUp') setLight(targetLight + 0.12);
    },
    onClick: () => {
      if (dragDistance < 5) setLight(targetLight > 0.78 ? 0.58 : 1);
    },
  });

  register(print, {
    id: 'view-print',
    label: '当前摄影作品',
    mode: 'click',
    anchor: [0, 0, 0.1],
    beaconRadius: 1.45,
    hint: '轻点画幅打开高清原图与拍摄题注',
    stateText: () => photos[index]?.title || '查看大图',
    onHover(active) {
      printHovered = active;
      invalidate();
    },
    onClick: () => kit.onSelect('photo', index),
  });

  setFrame(entryIndex, false);
  applyLightVisual(visualLight);
  status(`摄影透光台已就位 · ${photos[index]?.title || ''} · 拨片换片，滑杆调光`);

  return {
    group,
    hasContactShadow: true,
    focus: new THREE.Vector3(0, 2.72, 0.08),
    update(time, delta, active) {
      activeNow = Boolean(active);
      if (!activeNow) return;
      const dt = clamp(delta || 0.016, 0.001, 0.06);
      const reduced = Boolean(kit.reducedMotion?.());

      visualLight = reduced ? targetLight : damp(visualLight, targetLight, 10, dt);
      applyLightVisual(visualLight);

      frameTransition = reduced ? 0 : damp(frameTransition, 0, 9.5, dt);
      printStage.position.y = 3.02 + frameTransition * 0.11;
      printStage.position.z = 0.095 + frameTransition * 0.07 + (printHovered ? 0.035 : 0);
      printBorderMat.opacity = damp(printBorderMat.opacity, printHovered ? 0.85 : 0.24, 10, dt);

      sliderMat.emissiveIntensity = damp(sliderMat.emissiveIntensity, sliderHovered ? 0.48 : 0.08, 10, dt);

      let moving = Math.abs(visualLight - targetLight) > 0.002 || frameTransition > 0.002;
      for (const p of paddles) {
        p.kick = reduced ? 0 : damp(p.kick, 0, 11, dt);
        const hoverShift = p.hovered ? 0.06 : 0;
        p.pivot.position.x = p.baseX + p.direction * (p.kick * 0.11 + hoverShift);
        p.pivot.position.z = 0.14 - p.kick * 0.09;
        p.pivot.rotation.y = p.direction * p.kick * 0.14;
        p.mat.emissiveIntensity = damp(p.mat.emissiveIntensity, p.hovered ? 0.45 : 0, 10, dt);
        if (p.kick > 0.003) moving = true;
      }
      if (moving) invalidate();
    },
    setActive(value) {
      activeNow = Boolean(value);
      if (activeNow) invalidate();
    },
    interact(action, value) {
      if (action === 'select' && photos[value]) setFrame(value);
      if (action === 'next') setFrame(index + 1);
      if (action === 'previous') setFrame(index - 1);
      if (action === 'reset') {
        setLight(1, false);
        setFrame(entryIndex, false);
        status('摄影透光台已复位至首展作品');
      }
    },
    getState: () => ({
      index,
      light: Number(targetLight.toFixed(3)),
      title: photos[index]?.title || '',
    }),
    dispose() {
      ownedGeometries.forEach(g => g.dispose?.());
      ownedMaterials.forEach(m => m.dispose?.());
      ownedGeometries.clear();
      ownedMaterials.clear();
    },
  };
}
