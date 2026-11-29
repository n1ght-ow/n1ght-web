// Shared modelling tools. Geometry is cached; moving assemblies remain independent.
export function createSculptTools(THREE, mesh) {
  const geometry = new Map();
  let contactShadowTexture = null;

  const cached = (key, build) => {
    if (!geometry.has(key)) geometry.set(key, build());
    return geometry.get(key);
  };

  function rounded(w, h, d, material, parent, position = [0, 0, 0], radius = 0.08) {
    const r = Math.max(0.001, Math.min(radius, w * 0.45, h * 0.45, d * 0.45));
    const key = `rounded:${w}:${h}:${d}:${r}`;
    const geo = cached(key, () => {
      const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y);
      s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      const result = new THREE.ExtrudeGeometry(s, {
        depth: Math.max(d - r * 0.5, 0.001),
        steps: 1,
        bevelEnabled: true,
        bevelSize: r * 0.22,
        bevelThickness: r * 0.25,
        bevelSegments: 3,
        curveSegments: 8,
      });
      result.translate(0, 0, -d / 2 + r * 0.25);
      result.computeVertexNormals();
      return result;
    });
    return mesh(geo, material, ...position, parent);
  }

  function lathe(profile, material, parent, position = [0, 0, 0], segments = 64) {
    const key = `lathe:${JSON.stringify(profile)}:${segments}`;
    const geo = cached(key, () => new THREE.LatheGeometry(profile.map(p => p.isVector2 ? p : new THREE.Vector2(...p)), segments));
    return mesh(geo, material, ...position, parent);
  }

  function tube(points, radius, material, parent, segments = 64, sides = 8) {
    const curve = points.isCurve ? points : new THREE.CatmullRomCurve3(points.map(p => p.isVector3 ? p : new THREE.Vector3(...p)));
    return mesh(new THREE.TubeGeometry(curve, segments, radius, sides, false), material, 0, 0, 0, parent);
  }

  function ring(radius, thickness, material, parent, position = [0, 0, 0], arc = Math.PI * 2) {
    const key = `ring:${radius}:${thickness}:${arc}`;
    const geo = cached(key, () => new THREE.TorusGeometry(radius, thickness, 12, Math.max(36, Math.round(84 * arc / (Math.PI * 2))), arc));
    return mesh(geo, material, ...position, parent);
  }

  function gear(radius, depth, teeth, material, parent, position = [0, 0, 0]) {
    const key = `gear:${radius}:${depth}:${teeth}`;
    const geo = cached(key, () => {
      const shape = new THREE.Shape();
      for (let i = 0; i <= teeth * 4; i++) {
        const angle = i / (teeth * 4) * Math.PI * 2;
        const r = radius * (i % 4 === 1 || i % 4 === 2 ? 1 : 0.87);
        const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      const hole = new THREE.Path(); hole.absarc(0, 0, radius * 0.24, 0, Math.PI * 2, true); shape.holes.push(hole);
      const result = new THREE.ExtrudeGeometry(shape, {
        depth,
        steps: 1,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: Math.min(0.018, radius * 0.025),
        bevelThickness: Math.min(depth * 0.2, 0.025),
        curveSegments: 20,
      });
      result.translate(0, 0, -depth / 2);
      result.computeVertexNormals();
      return result;
    });
    return mesh(geo, material, ...position, parent);
  }

  function surface(fn, uSegments, vSegments, material, parent) {
    const positions = [], uvs = [], indices = [];
    for (let j = 0; j <= vSegments; j++) for (let i = 0; i <= uSegments; i++) {
      const u = i / uSegments, v = j / vSegments, p = fn(u, v);
      positions.push(...(p.isVector3 ? p.toArray() : p)); uvs.push(u, v);
    }
    for (let j = 0; j < vSegments; j++) for (let i = 0; i < uSegments; i++) {
      const a = j * (uSegments + 1) + i, b = a + uSegments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return mesh(geo, material, 0, 0, 0, parent);
  }

  function instances(geo, material, placements, parent) {
    const result = new THREE.InstancedMesh(geo, material, placements.length), dummy = new THREE.Object3D();
    placements.forEach((placement, index) => {
      dummy.position.fromArray(placement.position || placement.pos || (Array.isArray(placement) ? placement : [0, 0, 0]));
      dummy.rotation.set(...(placement.rotation || [0, 0, 0]));
      const scale = placement.scale ?? 1;
      if (typeof scale === 'number') dummy.scale.setScalar(scale); else dummy.scale.fromArray(scale);
      dummy.updateMatrix(); result.setMatrixAt(index, dummy.matrix);
      if (placement.color !== undefined) result.setColorAt(index, new THREE.Color(placement.color));
    });
    result.instanceMatrix.needsUpdate = true; result.computeBoundingSphere();
    result.castShadow = result.receiveShadow = true; parent.add(result); return result;
  }

  function text(value, w, h, parent, options = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(128, Math.min(1024, Math.ceil(w * 204 / 32) * 32));
    canvas.height = Math.min(1536, Math.max(48, Math.round(canvas.width * h / w)));
    const textureScale = canvas.width / 1024;
    const ctx = canvas.getContext('2d'), padding = (options.padding ?? 38) * textureScale;
    const background = options.background === undefined ? '#f4efe1' : options.background;
    if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.fillStyle = options.color || '#253c3a'; ctx.textAlign = options.align || 'center'; ctx.textBaseline = 'middle';
    const family = options.serif === false ? '"Space Grotesk", "PingFang SC", "Microsoft YaHei", sans-serif' : 'Georgia, "Songti SC", "Microsoft YaHei", serif';
    let size = options.fontSize ? options.fontSize * textureScale : Math.min(90 * textureScale, canvas.height * 0.32);
    let lines = [];
    const buildLines = () => {
      ctx.font = `${options.weight ? `${options.weight} ` : ''}${size}px ${family}`; const result = [];
      for (const paragraph of String(value).split('\n')) {
        let current = '';
        const tokens = paragraph.match(/[A-Za-z0-9À-ž]+(?:['’][A-Za-z]+)*|\s+|./gu) || [''];
        for (const token of tokens) {
          if (current && ctx.measureText(current + token).width > canvas.width - padding * 2) { result.push(current.trim()); current = token.trimStart(); }
          else current += token;
        }
        result.push(current.trim());
      }
      return result;
    };
    lines = buildLines();
    while (lines.length * size * 1.38 > canvas.height - padding * 2 && size > 16 * textureScale) { size *= 0.91; lines = buildLines(); }
    const blockHeight = lines.length * size * 1.38;
    const x = ctx.textAlign === 'left' ? padding : ctx.textAlign === 'right' ? canvas.width - padding : canvas.width / 2;
    lines.forEach((line, index) => ctx.fillText(line, x, (canvas.height - blockHeight) / 2 + size * 0.69 + index * size * 1.38, canvas.width - padding * 2));
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map,
      side: THREE.DoubleSide,
      transparent: !background,
      depthWrite: Boolean(background),
      alphaTest: background ? 0 : 0.025,
      toneMapped: false,
    });
    return mesh(new THREE.PlaneGeometry(w, h), mat, 0, 0, 0, parent);
  }

  function getContactShadowTexture() {
    if (contactShadowTexture) return contactShadowTexture;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
    g.addColorStop(0, 'rgba(3, 5, 9, 0.85)');
    g.addColorStop(0.45, 'rgba(4, 6, 11, 0.48)');
    g.addColorStop(0.8, 'rgba(5, 8, 14, 0.14)');
    g.addColorStop(1, 'rgba(5, 8, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    contactShadowTexture = new THREE.CanvasTexture(c);
    contactShadowTexture.colorSpace = THREE.SRGBColorSpace;
    return contactShadowTexture;
  }

  function contactShadow(rx, rz, parent, y = 0.012, opacity = 0.56, x = 0, z = 0) {
    const geo = cached('contact-shadow-plane', () => {
      const plane = new THREE.PlaneGeometry(2, 2);
      plane.rotateX(-Math.PI / 2);
      return plane;
    });
    const mat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    });
    const disc = new THREE.Mesh(geo, mat);
    disc.position.set(x, y, z);
    disc.scale.set(rx, 1, rz);
    disc.castShadow = false;
    disc.receiveShadow = false;
    disc.userData.pickThrough = true;
    parent.add(disc);
    return disc;
  }

  function bevelFrame(w, h, border, depth, material, parent, position = [0, 0, 0], accentMat = null) {
    const frameGroup = new THREE.Group();
    frameGroup.position.set(...position);
    const outerW = w + border * 2;
    const outerH = h + border * 2;
    rounded(outerW, border, depth, material, frameGroup, [0, h / 2 + border / 2, 0], border * 0.24);
    rounded(outerW, border, depth, material, frameGroup, [0, -(h / 2 + border / 2), 0], border * 0.24);
    rounded(border, h, depth, material, frameGroup, [-(w / 2 + border / 2), 0, 0], border * 0.24);
    rounded(border, h, depth, material, frameGroup, [w / 2 + border / 2, 0, 0], border * 0.24);
    if (accentMat) {
      const fillet = Math.min(border * 0.22, 0.03);
      rounded(w + fillet * 2, fillet, depth * 0.52, accentMat, frameGroup, [0, h / 2 + fillet / 2, depth * 0.28], fillet * 0.35);
      rounded(w + fillet * 2, fillet, depth * 0.52, accentMat, frameGroup, [0, -(h / 2 + fillet / 2), depth * 0.28], fillet * 0.35);
      rounded(fillet, h, depth * 0.52, accentMat, frameGroup, [-(w / 2 + fillet / 2), 0, depth * 0.28], fillet * 0.35);
      rounded(fillet, h, depth * 0.52, accentMat, frameGroup, [w / 2 + fillet / 2, 0, depth * 0.28], fillet * 0.35);
    }
    parent.add(frameGroup);
    return frameGroup;
  }

  function plaque(title, subtitle, w, h, parent, position = [0, 0, 0], options = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(256, Math.min(1024, Math.ceil(w * 260 / 32) * 32));
    canvas.height = Math.max(96, Math.round(canvas.width * h / w));
    const ctx = canvas.getContext('2d');
    const bg = options.background || '#12151c';
    const border = options.border || '#d4a853';
    const titleColor = options.titleColor || '#f4efe1';
    const subColor = options.subtitleColor || '#d4a853';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle brushed brass hairline border
    const inset = Math.max(4, Math.round(canvas.height * 0.07));
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.45)';
    ctx.lineWidth = Math.max(2, canvas.height * 0.02);
    ctx.strokeRect(inset, inset, canvas.width - inset * 2, canvas.height - inset * 2);

    // Top accent rule
    ctx.fillStyle = border;
    ctx.fillRect(inset, inset, canvas.width - inset * 2, Math.max(3, canvas.height * 0.038));

    const draw = (nextTitle, nextSub) => {
      ctx.fillStyle = bg;
      ctx.fillRect(inset + 2, inset + Math.max(5, canvas.height * 0.05), canvas.width - inset * 2 - 4, canvas.height - inset * 2 - Math.max(7, canvas.height * 0.06));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (nextSub) {
        ctx.fillStyle = subColor;
        ctx.font = `500 ${Math.round(canvas.height * 0.2)}px "IBM Plex Mono", "PingFang SC", sans-serif`;
        ctx.fillText(String(nextSub), canvas.width / 2, canvas.height * 0.34, canvas.width - inset * 4);
        ctx.fillStyle = titleColor;
        ctx.font = `600 ${Math.round(canvas.height * 0.27)}px Georgia, "Songti SC", "Microsoft YaHei", serif`;
        ctx.fillText(String(nextTitle), canvas.width / 2, canvas.height * 0.69, canvas.width - inset * 4);
      } else {
        ctx.fillStyle = titleColor;
        ctx.font = `600 ${Math.round(canvas.height * 0.34)}px Georgia, "Songti SC", "Microsoft YaHei", serif`;
        ctx.fillText(String(nextTitle), canvas.width / 2, canvas.height * 0.54, canvas.width - inset * 4);
      }
    };
    draw(title || '', subtitle || '');
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false });
    const plane = mesh(new THREE.PlaneGeometry(w, h), mat, ...position, parent);
    plane.castShadow = false;
    plane.userData.updatePlaque = (nextTitle, nextSub) => {
      draw(nextTitle || '', nextSub || '');
      map.needsUpdate = true;
    };
    return plane;
  }

  function beacon(radius, color, parent, position = [0, 0, 0], bezelMat = null) {
    const root = new THREE.Group();
    root.position.set(...position);
    const housingMat = bezelMat || new THREE.MeshStandardMaterial({ color: '#c8a052', roughness: 0.26, metalness: 0.88 });
    const housing = mesh(
      cached(`beacon-housing:${radius}`, () => new THREE.CylinderGeometry(radius * 1.45, radius * 1.6, radius * 0.6, 24)),
      housingMat,
      0,
      0,
      0,
      root,
    );
    housing.rotation.x = Math.PI / 2;
    const jewelMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9,
      roughness: 0.22,
      metalness: 0.12,
    });
    const jewel = mesh(
      cached(`beacon-jewel:${radius}`, () => new THREE.SphereGeometry(radius, 20, 14)),
      jewelMat,
      0,
      0,
      radius * 0.22,
      root,
    );
    jewel.castShadow = false;
    parent.add(root);
    return {
      group: root,
      jewel,
      material: jewelMat,
      setState(hex, intensity = 0.95) {
        jewelMat.color.set(hex);
        jewelMat.emissive.set(hex);
        jewelMat.emissiveIntensity = intensity;
      },
    };
  }

  function dialTicks(radius, count, parent, material, position = [0, 0, 0], majorEvery = 4) {
    const tickGroup = new THREE.Group();
    tickGroup.position.set(...position);
    const minorGeo = cached('dial-tick-minor', () => new THREE.BoxGeometry(0.016, 0.07, 0.018));
    const majorGeo = cached('dial-tick-major', () => new THREE.BoxGeometry(0.024, 0.12, 0.024));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const isMajor = majorEvery > 0 && i % majorEvery === 0;
      const tick = new THREE.Mesh(isMajor ? majorGeo : minorGeo, material);
      tick.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, 0);
      tick.rotation.z = -angle;
      tick.castShadow = false;
      tickGroup.add(tick);
    }
    parent.add(tickGroup);
    return tickGroup;
  }

  return {
    rounded,
    lathe,
    tube,
    ring,
    gear,
    surface,
    instances,
    text,
    contactShadow,
    bevelFrame,
    plaque,
    beacon,
    dialTicks,
  };
}

export function createSurfaceLibrary(THREE) {
  const maps = new Map();
  function relief(kind) {
    if (maps.has(kind)) return maps.get(kind);
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(256, 256);
    let seed = 1934;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = (seed / 4294967296 - 0.5) * (kind === 'metal' ? 14 : 30);
      const weave = kind === 'wood'
        ? Math.sin(x * 0.22 + Math.sin(y * 0.03) * 1.8) * 24 + Math.sin(x * 0.9 + y * 0.015) * 10
        : kind === 'cloth'
          ? (x % 3 === 0 ? 15 : -5) + (y % 3 === 0 ? 15 : -5)
          : kind === 'metal'
            ? Math.sin(y * 1.35) * 10 + Math.sin(y * 0.32 + x * 0.02) * 5
            : Math.sin(x * 0.05 + Math.sin(y * 0.018) * 2) * 7 + Math.cos(y * 0.06) * 4;
      const level = Math.max(0, Math.min(255, Math.round(160 + noise + weave)));
      const offset = (y * 256 + x) * 4;
      pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = level;
      pixels.data[offset + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(kind === 'wood' ? 2 : kind === 'metal' ? 3 : 4, kind === 'wood' ? 1 : 4);
    maps.set(kind, map);
    return map;
  }

  function decorate(material, kind = 'stone') {
    material.bumpMap = relief(kind);
    material.bumpScale = kind === 'wood' ? 0.036 : kind === 'cloth' ? 0.018 : kind === 'metal' ? 0.012 : 0.026;
    return material;
  }

  // Multi-softbox museum architectural studio reflection map for crisp brass/ceramic/lacquer highlights
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#2a2f3b');
  sky.addColorStop(0.32, '#4f596c');
  sky.addColorStop(0.5, '#6d6960');
  sky.addColorStop(0.54, '#2d2a26');
  sky.addColorStop(1, '#12151c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft overhead gallery skylights & warm champagne key strip
  const softbox = (x, y, w, h, color, blur = 26) => {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  };
  softbox(85, 58, 220, 155, '#fff6e0', 34);
  softbox(390, 26, 170, 92, '#ffecc2', 28);
  softbox(640, 88, 250, 130, '#dbe9ff', 36);
  softbox(925, 145, 72, 200, '#c8d7e8', 24);
  softbox(190, 268, 320, 28, 'rgba(212, 168, 83, 0.55)', 18);

  const environment = new THREE.CanvasTexture(c);
  environment.colorSpace = THREE.SRGBColorSpace;
  environment.mapping = THREE.EquirectangularReflectionMapping;

  return {
    decorate,
    environment,
    dispose() {
      maps.forEach(map => map.dispose());
      environment.dispose();
    },
  };
}
