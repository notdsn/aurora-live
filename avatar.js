import * as THREE from 'three';

// ---------- parâmetros ----------
const params = new URLSearchParams(location.search);
const fundo = (params.get('fundo') || '').toLowerCase();
const mostrarUI = params.get('ui') === '1';
if (fundo === 'verde') document.body.classList.add('verde');
if (fundo === 'azul' || fundo === 'navy') document.body.classList.add('azul');
if (mostrarUI) document.body.classList.add('ui');

const HUMORES = {
  normal:       { nome: 'Normal',       cor: [0.30, 0.88, 1.00], mistura: 0.00, brilho: 1.00, expr: null,       sorriso: 0.00, bocaBase: 0.00, squint: 0.00, blush: 0.00, olhar: [0, 0] },
  feliz:        { nome: 'Feliz',        cor: [1.00, 0.80, 0.38], mistura: 0.55, brilho: 1.10, expr: null,       sorriso: 0.80, bocaBase: 0.00, squint: 0.10, blush: 0.25, olhar: [0, 0] },
  bravo:        { nome: 'Bravo',        cor: [1.00, 0.30, 0.10], mistura: 1.00, brilho: 1.35, expr: 'bravo',    sorriso: 0.00, bocaBase: 0.00, squint: 0.12, blush: 0.00, olhar: [0, 0] },
  triste:       { nome: 'Triste',       cor: [0.20, 0.42, 1.00], mistura: 0.90, brilho: 0.80, expr: 'triste',   sorriso: 0.00, bocaBase: 0.00, squint: 0.18, blush: 0.00, olhar: [0, 0.6] },
  rindo:        { nome: 'Rindo',        cor: [1.00, 0.84, 0.45], mistura: 0.50, brilho: 1.15, expr: null,       sorriso: 1.00, bocaBase: 0.00, squint: 0.55, blush: 0.35, olhar: [0, 0] },
  surpreso:     { nome: 'Surpreso',     cor: [0.55, 0.95, 1.00], mistura: 0.35, brilho: 1.30, expr: 'surpreso', sorriso: 0.00, bocaBase: 0.00, squint: -0.1, blush: 0.00, olhar: [0, 0] },
  envergonhado: { nome: 'Envergonhado', cor: [1.00, 0.48, 0.78], mistura: 0.85, brilho: 1.00, expr: null,       sorriso: 0.30, bocaBase: 0.00, squint: 0.15, blush: 1.00, olhar: [0.8, 0.5] },
};
const ORDEM = Object.keys(HUMORES);
const TECLAS = { Digit1: 'normal', Digit2: 'feliz', Digit3: 'bravo', Digit4: 'triste', Digit5: 'rindo', Digit6: 'surpreso', Digit7: 'envergonhado',
  Numpad1: 'normal', Numpad2: 'feliz', Numpad3: 'bravo', Numpad4: 'triste', Numpad5: 'rindo', Numpad6: 'surpreso', Numpad7: 'envergonhado' };

// ---------- estado compartilhado ----------
const CHAVE = 'aurora-live-estado';
const canal = ('BroadcastChannel' in window) ? new BroadcastChannel('aurora-live') : null;
let estado = { humor: 'normal', falaTeste: false, nivel: 0, nivelEm: 0 };
try {
  const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
  if (salvo && HUMORES[salvo.humor]) { estado.humor = salvo.humor; estado.falaTeste = !!salvo.falaTeste; }
} catch (e) {}

function aplicarEstado(novo) {
  if (!novo || typeof novo !== 'object') return;
  if (novo.humor && HUMORES[novo.humor]) estado.humor = novo.humor;
  if (typeof novo.falaTeste === 'boolean') estado.falaTeste = novo.falaTeste;
  if (typeof novo.nivel === 'number') { estado.nivel = novo.nivel; estado.nivelEm = performance.now(); }
  atualizarPainel();
}
if (canal) canal.onmessage = (ev) => aplicarEstado(ev.data);
window.addEventListener('storage', (ev) => {
  if (ev.key !== CHAVE || !ev.newValue) return;
  try { aplicarEstado(JSON.parse(ev.newValue)); } catch (e) {}
});
function publicar() {
  const dados = { humor: estado.humor, falaTeste: estado.falaTeste };
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) {}
  if (canal) canal.postMessage(dados);
  atualizarPainel();
}
function definirHumor(h) { if (HUMORES[h]) { estado.humor = h; publicar(); } }

// ---------- painel ----------
const painel = document.getElementById('painel');
const btnMic = document.getElementById('btnMic');
const btnFala = document.getElementById('btnFala');
function atualizarPainel() {
  painel.querySelectorAll('button[data-humor]').forEach((b) => b.classList.toggle('ativo', b.dataset.humor === estado.humor));
  btnFala.classList.toggle('ativo', estado.falaTeste);
}
painel.querySelectorAll('button[data-humor]').forEach((b) => b.addEventListener('click', () => definirHumor(b.dataset.humor)));
btnFala.addEventListener('click', () => { estado.falaTeste = !estado.falaTeste; publicar(); });
window.addEventListener('keydown', (ev) => {
  const h = TECLAS[ev.code];
  if (h) definirHumor(h);
});
let pertoTimer = 0;
window.addEventListener('mousemove', () => {
  if (mostrarUI) return;
  document.body.classList.add('perto');
  clearTimeout(pertoTimer);
  pertoTimer = setTimeout(() => document.body.classList.remove('perto'), 2500);
});
atualizarPainel();

// ---------- microfone ----------
let micNivel = 0;
let micAtivo = false;
let audioCtx = null, analisador = null, dadosMic = null;
async function ativarMic() {
  if (micAtivo) { micAtivo = false; btnMic.classList.remove('ativo'); btnMic.textContent = 'Ativar microfone'; return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const fonte = audioCtx.createMediaStreamSource(stream);
    analisador = audioCtx.createAnalyser();
    analisador.fftSize = 1024;
    fonte.connect(analisador);
    dadosMic = new Uint8Array(analisador.fftSize);
    micAtivo = true;
    btnMic.classList.add('ativo');
    btnMic.textContent = 'Microfone ligado';
  } catch (e) {
    btnMic.textContent = 'Microfone bloqueado';
  }
}
btnMic.addEventListener('click', ativarMic);
// volume do microfone com porta de ruído: em silêncio a boca fica fechada
let micPiso = 0.012;     // ruído de fundo estimado
let micAberto = false;   // porta com histerese
function nivelDoRms(rms) {
  // acompanha o ruído de fundo devagar (desce rápido, sobe bem devagar)
  micPiso += (rms - micPiso) * (rms < micPiso ? 0.2 : 0.002);
  micPiso = Math.min(micPiso, 0.05);
  const abre = Math.max(0.03, micPiso * 2.4);
  const fecha = abre * 0.7;
  if (micAberto) { if (rms < fecha) micAberto = false; }
  else if (rms > abre) micAberto = true;
  if (!micAberto) return 0;
  const alto = abre + 0.16;
  const t = Math.min(1, Math.max(0, (rms - fecha) / (alto - fecha)));
  return Math.pow(t, 0.8);
}
function lerMic() {
  if (!micAtivo || !analisador) return 0;
  analisador.getByteTimeDomainData(dadosMic);
  let soma = 0;
  for (let i = 0; i < dadosMic.length; i++) { const v = (dadosMic[i] - 128) / 128; soma += v * v; }
  return nivelDoRms(Math.sqrt(soma / dadosMic.length));
}

// ---------- imagens ----------
const NOMES = ['aurora', 'fechado', 'boca1', 'boca2', 'boca3', 'boca4', 'sorriso1', 'sorriso2', 'bravo', 'triste', 'surpreso'];
function carregar(nome) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = falha;
    img.src = 'assets/' + nome + '.webp';
  });
}

const W = 1024;
const tela = document.createElement('canvas');
tela.width = W; tela.height = W;
const ctx = tela.getContext('2d');
const camada = document.createElement('canvas');
camada.width = W; camada.height = W;
const cctx = camada.getContext('2d');

function suave(e0, e1, x) { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

// máscara suave da boca (branco = mostra)
function mascaraElipse(cx, cy, rx, cima, baixo, dentro, fora) {
  const m = document.createElement('canvas');
  m.width = W; m.height = W;
  const g = m.getContext('2d');
  const img = g.createImageData(W, W);
  const d = img.data;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) / rx;
      const dy = y < cy ? (y - cy) / cima : (y - cy) / baixo;
      const r = Math.sqrt(dx * dx + dy * dy);
      const a = 1 - suave(dentro, fora, r);
      const i = (y * W + x) * 4;
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return m;
}

async function iniciar() {
  const lista = await Promise.all(NOMES.map(carregar));
  const IMG = {};
  NOMES.forEach((n, i) => IMG[n] = lista[i]);
  const BOCAS = [IMG.aurora, IMG.boca1, IMG.boca2, IMG.boca3, IMG.boca4];
  const mascaraBoca = mascaraElipse(512, 664, 120, 48, 60, 0.72, 1.0);

  // ---------- three ----------
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0);
  document.body.appendChild(renderer.domElement);

  const cena = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  cam.position.z = 5;

  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.minFilter = THREE.LinearFilter;
  textura.generateMipmaps = false;

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uMap: { value: textura },
      uCor: { value: new THREE.Color(0.3, 0.88, 1.0) },
      uMistura: { value: 0 },
      uBrilho: { value: 1 },
      uTempo: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uCor;
      uniform float uMistura;
      uniform float uBrilho;
      uniform float uTempo;
      varying vec2 vUv;
      vec3 rgb2hsv(vec3 c) {
        vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
        vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
        vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
        float d = q.x - min(q.w, q.y);
        float e = 1.0e-10;
        return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
      }
      vec3 hsv2rgb(vec3 c) {
        vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
        vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
        return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
      }
      void main() {
        vec4 t = texture2D(uMap, vUv);
        vec3 c = t.rgb;
        vec3 hsv = rgb2hsv(c);
        float ciano = smoothstep(0.42, 0.48, hsv.x) * (1.0 - smoothstep(0.56, 0.62, hsv.x));
        ciano *= smoothstep(0.10, 0.30, hsv.y);
        vec3 alvo = rgb2hsv(uCor);
        vec3 novo = hsv2rgb(vec3(alvo.x, hsv.y * mix(1.0, alvo.y, 0.8), hsv.z));
        c = mix(c, novo, ciano * uMistura);
        c *= mix(1.0, uBrilho, ciano);
        // leve pulso de luz nas partes acesas
        c += ciano * 0.04 * (0.5 + 0.5 * sin(uTempo * 1.7)) * c;
        gl_FragColor = vec4(c * t.a, t.a);
      }
    `,
  });
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const grupo = new THREE.Group();
  grupo.add(plano);
  cena.add(grupo);

  // brilho atrás da cabeça
  const brilhoTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const brilhoMat = new THREE.MeshBasicMaterial({ map: brilhoTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(0.3, 0.88, 1) });
  const brilho = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), brilhoMat);
  brilho.position.set(0, 0.25, -0.5);
  grupo.add(brilho);

  // partículas (só com fundo azul)
  let particulas = null;
  if (document.body.classList.contains('azul')) {
    const n = 90;
    const pos = new Float32Array(n * 3);
    const vel = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * 1.2;
      pos[i * 3 + 1] = Math.random() * 2 - 1;
      pos[i * 3 + 2] = -1;
      vel.push(0.01 + Math.random() * 0.03);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ptex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(190,245,255,1)');
      grd.addColorStop(0.3, 'rgba(90,210,255,0.6)');
      grd.addColorStop(1, 'rgba(60,180,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const pmat = new THREE.PointsMaterial({ map: ptex, size: 0.035, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false });
    particulas = new THREE.Points(geo, pmat);
    particulas.userData.vel = vel;
    cena.add(particulas);
  }

  function ajustar() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    const asp = w / h;
    if (asp >= 1) { cam.left = -asp; cam.right = asp; cam.top = 1; cam.bottom = -1; }
    else { cam.left = -1; cam.right = 1; cam.top = 1 / asp; cam.bottom = -1 / asp; }
    cam.updateProjectionMatrix();
    if (particulas) particulas.material.size = 0.035;
  }
  window.addEventListener('resize', ajustar);
  ajustar();

  // ---------- animação ----------
  const atual = { cor: new THREE.Color(0.3, 0.88, 1), mistura: 0, brilho: 1, expr: { bravo: 0, triste: 0, surpreso: 0 }, sorriso: 0, squint: 0, blush: 0, olharX: 0, olharY: 0 };
  let piscada = 0;          // 0 aberto, 1 fechado
  let proxPiscada = 1.5;
  let piscadaT = -1;
  let bocaAtual = 0;
  let tempo = 0;
  let ultimo = performance.now();
  const corAlvo = new THREE.Color();

  // ---------- boca da fala ----------
  // Em vez de misturar imagens (o que deixava os lábios duplicados/borrados),
  // a boca é aberta deformando a própria imagem: o lábio de cima sobe um pouco,
  // o de baixo (e o queixo) descem mais, e o vão é preenchido com o interior escuro.
  const BOCA = { xl: 431, xr: 592, cx: 511.5, hw: 80.5 };
  const BX0 = 372, BX1 = 652, BY0 = 580, BY1 = 772;
  const BW = BX1 - BX0, BH = BY1 - BY0;
  const regiao = document.createElement('canvas');
  regiao.width = BW; regiao.height = BH;
  const rctx = regiao.getContext('2d', { willReadFrequently: true });
  function suaveB(e0, e1, x) { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }

  // linha onde os lábios se encontram, por coluna
  function linhaLabios(x, centro, canto) {
    const u = (x - BOCA.cx) / BOCA.hw;
    return centro + (canto - centro) * u * u;
  }

  // interior da boca: dentes de cima tirados do sorriso (sorriso2), para ter a mesma cor e o mesmo brilho
  const SOR = (() => {
    const c = document.createElement('canvas'); c.width = W; c.height = W;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(IMG.sorriso2, 0, 0);
    return g.getImageData(0, 0, W, W).data;
  })();
  const SOR_X0 = 436;
  // linha da gengiva (embaixo do lábio de cima) no sorriso2, por coluna
  const GENGIVA = [648,649,648,647,647,636,636,635,634,634,634,634,634,635,635,635,635,635,635,635,635,635,635,635,636,636,636,637,637,637,638,638,638,638,638,638,638,638,638,638,638,638,639,639,639,639,639,640,640,640,640,640,640,640,640,640,640,640,640,640,640,641,641,641,641,641,641,641,642,642,642,642,642,642,643,643,643,643,643,643,643,643,643,643,640,640,640,640,641,641,641,641,641,641,641,641,641,641,641,641,641,641,641,641,641,641,641,640,640,640,640,640,640,639,639,639,639,639,638,638,638,638,638,638,638,638,638,638,638,638,637,637,637,637,637,636,636,636,636,636,636,636,636,636,636,636,636,635,635,635,635,635,639,648,648,649,649,648,648,648,648];
  function gengiva(x) {
    const i = Math.min(GENGIVA.length - 1, Math.max(0, Math.round(x) - SOR_X0));
    return GENGIVA[i];
  }
  function amostraSor(xf, yf, out) {
    xf = Math.min(W - 1.001, Math.max(0, xf));
    yf = Math.min(W - 1.001, Math.max(0, yf));
    const x0 = Math.floor(xf), y0 = Math.floor(yf), fx = xf - x0, fy = yf - y0;
    const i00 = (y0 * W + x0) * 4, i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4;
    for (let c = 0; c < 3; c++) {
      const a = SOR[i00 + c] * (1 - fx) + SOR[i10 + c] * fx;
      const b = SOR[i01 + c] * (1 - fx) + SOR[i11 + c] * fx;
      out[c] = a * (1 - fy) + b * fy;
    }
  }
  const ESC_D = 0.78;          // altura dos dentes de cima em relação ao sorriso
  const ALT_BAIXO = 8.5;       // altura dos dentes de baixo

  function abrirBoca(o, canto, linhaCentro, linhaCanto, forca) {
    if (forca <= 0.002) return;
    if (o <= 0.004 && Math.abs(canto) < 0.05) return;
    rctx.clearRect(0, 0, BW, BH);
    rctx.drawImage(tela, BX0, BY0, BW, BH, 0, 0, BW, BH);
    const id = rctx.getImageData(0, 0, BW, BH);
    const src = new Float32Array(id.data);
    const dst = id.data;
    const U = 6.0 * o, L = 27.0 * o;       // lábio de cima sobe pouco, o de baixo desce mais
    const Tu = 17, Tl = 27;                // espessura dos lábios
    const dente = [0, 0, 0], baixo = [0, 0, 0];
    for (let xi = 0; xi < BW; xi++) {
      const x = xi + BX0;
      const u = (x - BOCA.cx) / BOCA.hw;
      const au = Math.abs(u);
      const perf = Math.pow(Math.max(0, 1 - au * au), 0.55);
      const pc = Math.pow(Math.min(au, 1.25), 1.6);
      const sobe = U * perf, desce = L * perf;
      const cs = canto * pc;               // + sobe os cantos (sorriso), - desce (triste)
      if (sobe + desce < 0.02 && Math.abs(cs) < 0.02) continue;
      const s = linhaLabios(x, linhaCentro, linhaCanto) - BY0;
      const top = s - Tu - 34, bot = s + Tl + 46;
      const A = s - Tu - sobe - cs, B = s - sobe - cs;
      const C = s + desce - cs, D = s + Tl + desce - cs;
      const yIni = Math.max(0, Math.floor(top) - 1), yFim = Math.min(BH - 1, Math.ceil(bot) + 1);
      const amostra = (yf, out, k) => {
        yf = Math.min(BH - 1.001, Math.max(0, yf));
        const y0 = Math.floor(yf), f = yf - y0;
        const i0 = (y0 * BW + xi) * 4, i1 = i0 + BW * 4;
        for (let c = 0; c < 4; c++) out[k + c] = src[i0 + c] * (1 - f) + src[i1 + c] * f;
      };
      const tmp = [0, 0, 0, 0];
      const vao = C - B;
      // quanto os dentes aparecem conforme a boca abre
      const mostraBaixo = suaveB(15, 27, vao);
      const mostraLingua = suaveB(13, 30, vao);
      const gS = gengiva(x);
      const ladoEscuro = 1 - 0.22 * suaveB(0.7, 1.0, au);
      for (let yi = yIni; yi <= yFim; yi++) {
        const y = yi;
        let sy = y;
        if (y >= top && y < A) sy = top + (y - top) * (s - Tu - top) / Math.max(1e-3, A - top);
        else if (y >= A && y < B) sy = y + sobe + cs;
        else if (y > C && y <= D) sy = y - desce + cs;
        else if (y > D && y <= bot) sy = s + Tl + (y - D) * (bot - s - Tl) / Math.max(1e-3, bot - D);
        amostra(sy, tmp, 0);
        if (vao > 0.02) {
          const cob = Math.min(1, Math.max(0, Math.min(y + 0.5 - B, C - (y - 0.5))));
          if (cob > 0) {
            const dTopo = y - B;           // distância abaixo do lábio de cima
            const dBase = C - y;           // distância acima do lábio de baixo
            // fundo escuro, mais fundo no meio
            let r = 30, g = 11, b = 15;
            const prof = 1 - 0.35 * Math.sin(Math.PI * Math.min(1, Math.max(0, dTopo / vao)));
            r *= prof; g *= prof; b *= prof;
            // língua: aparece embaixo quando abre mais, presa ao maxilar
            if (mostraLingua > 0) {
              const meioL = C - 8.5 - 1.5 * (1 - perf);
              const dy = (y - meioL) / 5.5;
              const forma = Math.exp(-dy * dy) * Math.pow(Math.max(0, 1 - au * au * 1.15), 0.6);
              const lt = forma * mostraLingua * 0.8;
              if (lt > 0) {
                const luz = 1 - 0.25 * Math.max(0, dy);
                r = r * (1 - lt) + 162 * luz * lt;
                g = g * (1 - lt) + 98 * luz * lt;
                b = b * (1 - lt) + 100 * luz * lt;
              }
            }
            // dentes de baixo: presos ao maxilar, logo acima do lábio de baixo
            if (mostraBaixo > 0 && dBase < ALT_BAIXO + 1.5 && au < 0.86) {
              const v = (ALT_BAIXO - dBase) / ALT_BAIXO;      // 0 no topo do dente, 1 na base
              if (v > -0.15) {
                amostraSor(x, gS + 2.5 + (1 - Math.min(1, Math.max(0, v))) * 21.0, baixo);
                const borda = suaveB(-0.12, 0.06, v) * (1 - suaveB(0.86, 1.02, v));
                const lb = borda * mostraBaixo * (1 - suaveB(0.7, 0.86, au));
                if (lb > 0) {
                  const sombraB = 0.92 - 0.08 * Math.max(0, v);
                  r = r * (1 - lb) + baixo[0] * sombraB * lb;
                  g = g * (1 - lb) + baixo[1] * sombraB * lb;
                  b = b * (1 - lb) + baixo[2] * sombraB * lb;
                }
              }
            }
            // dentes de cima: logo abaixo do lábio de cima, acompanham o lábio
            const dS = dTopo / ESC_D;                         // posição dentro do sorriso
            if (dS < 30 && au < 1.02) {
              amostraSor(x, gS + 1.0 + dS, dente);
              const lum = (dente[0] + dente[1] + dente[2]) / 3;
              let td = suaveB(70, 125, lum);
              td *= 1 - suaveB(26, 30, dS);                    // nunca passa do fim dos dentes
              td *= 1 - suaveB(0.9, 1.02, au);
              td *= suaveB(-0.6, 0.9, dTopo);                  // encaixe suave sob o lábio
              if (td > 0) {
                const sombraC = 1.0 - 0.10 * (1 - suaveB(0, 2.5, dTopo));
                const f = sombraC * ladoEscuro;
                r = r * (1 - td) + dente[0] * f * td;
                g = g * (1 - td) + dente[1] * f * td;
                b = b * (1 - td) + dente[2] * f * td;
              }
            }
            // sombra de contato junto aos lábios
            const sombra = (1 - 0.18 * (1 - suaveB(0, 1.6, dTopo))) * (1 - 0.22 * (1 - suaveB(0, 1.8, dBase)));
            r *= sombra; g *= sombra; b *= sombra;
            tmp[0] = tmp[0] * (1 - cob) + r * cob;
            tmp[1] = tmp[1] * (1 - cob) + g * cob;
            tmp[2] = tmp[2] * (1 - cob) + b * cob;
          }
        }
        const kk = (yi * BW + xi) * 4;
        for (let c = 0; c < 4; c++) dst[kk + c] = tmp[c] + (src[kk + c] - tmp[c]) * (1 - forca);
      }
    }
    rctx.putImageData(id, 0, 0);
    ctx.drawImage(regiao, BX0, BY0);
  }

  function desenharSorriso(q, alfa) {
    if (alfa <= 0.002 || q <= 0.001) return;
    cctx.clearRect(0, 0, W, W);
    cctx.globalCompositeOperation = 'source-over';
    if (q <= 1) {
      cctx.drawImage(IMG.aurora, 0, 0);
      cctx.globalAlpha = q; cctx.drawImage(IMG.sorriso1, 0, 0); cctx.globalAlpha = 1;
    } else {
      cctx.drawImage(IMG.sorriso1, 0, 0);
      cctx.globalAlpha = q - 1; cctx.drawImage(IMG.sorriso2, 0, 0); cctx.globalAlpha = 1;
    }
    cctx.globalCompositeOperation = 'destination-in';
    cctx.drawImage(mascaraBoca, 0, 0);
    cctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alfa;
    ctx.drawImage(camada, 0, 0);
    ctx.globalAlpha = 1;
  }

  const OLHOS = [ { cx: 390, cy: 440, rx: 82 }, { cx: 632, cy: 440, rx: 84 } ];
  function desenharPiscada(amt) {
    if (amt <= 0.002) return;
    for (const o of OLHOS) {
      cctx.clearRect(0, 0, W, W);
      cctx.globalCompositeOperation = 'source-over';
      cctx.drawImage(IMG.fechado, 0, 0);
      // região do olho
      cctx.globalCompositeOperation = 'destination-in';
      cctx.save();
      cctx.translate(o.cx, o.cy);
      cctx.scale(1, 0.62);
      const gg = cctx.createRadialGradient(0, 0, o.rx * 0.72, 0, 0, o.rx);
      gg.addColorStop(0, 'rgba(0,0,0,1)');
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      cctx.fillStyle = gg;
      cctx.fillRect(-o.rx, -o.rx * 2, o.rx * 2, o.rx * 4);
      cctx.restore();
      // pálpebra descendo: mantém só o que está acima da linha da pálpebra
      cctx.globalCompositeOperation = 'destination-in';
      cctx.beginPath();
      const xl = o.cx - o.rx - 6, xr = o.cx + o.rx + 6;
      cctx.moveTo(xl, 300);
      for (let x = xl; x <= xr; x += 4) {
        const tt = (x - o.cx) / 60;
        const ylash = 414 + 28 * tt * tt;
        const ylow = 486;
        const yedge = ylash - 6 + (ylow - ylash + 6) * amt;
        cctx.lineTo(x, yedge);
      }
      cctx.lineTo(xr, 300);
      cctx.closePath();
      cctx.fillStyle = '#000';
      cctx.fill();
      cctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(camada, 0, 0);
    }
  }
  // olhar: move a íris e a pupila de leve dentro do olho
  const copia = document.createElement('canvas');
  copia.width = W; copia.height = W;
  const cpctx = copia.getContext('2d');
  const mascaraOlho = OLHOS.map((o) => mascaraElipse(o.cx, o.cy + 1, 40, 25, 23, 0.7, 1.0));
  function desenharOlhar(gx, gy) {
    if (Math.abs(gx) < 0.05 && Math.abs(gy) < 0.05) return;
    OLHOS.forEach((o, idx) => {
      cctx.clearRect(0, 0, W, W);
      cctx.globalCompositeOperation = 'source-over';
      cctx.drawImage(copia, o.cx - 60 + gx, o.cy - 40 + gy, 120, 80, o.cx - 60, o.cy - 40, 120, 80);
      cctx.globalCompositeOperation = 'destination-in';
      cctx.drawImage(mascaraOlho[idx], 0, 0);
      cctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(camada, 0, 0);
    });
  }

  function desenharBlush(q) {
    if (q <= 0.002) return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    for (const [cx, cy] of [[372, 520], [652, 520]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.62);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 78);
      g.addColorStop(0, 'rgba(255, 110, 150,' + (0.42 * q) + ')');
      g.addColorStop(1, 'rgba(255, 110, 150, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-80, -80, 160, 160);
      ctx.restore();
    }
    ctx.restore();
  }

  function quadro(agora) {
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    tempo += dt;
    const h = HUMORES[estado.humor] || HUMORES.normal;
    const k = 1 - Math.exp(-dt * 5);

    // transição suave de humor
    corAlvo.setRGB(h.cor[0], h.cor[1], h.cor[2]);
    atual.cor.lerp(corAlvo, k);
    atual.mistura += (h.mistura - atual.mistura) * k;
    atual.brilho += (h.brilho - atual.brilho) * k;
    for (const e of ['bravo', 'triste', 'surpreso']) {
      const alvo = h.expr === e ? 1 : 0;
      atual.expr[e] += (alvo - atual.expr[e]) * k;
    }
    atual.sorriso += (h.sorriso - atual.sorriso) * k;
    atual.squint += (h.squint - atual.squint) * k;
    atual.blush += (h.blush - atual.blush) * k;
    atual.olharX += (h.olhar[0] - atual.olharX) * k;
    atual.olharY += (h.olhar[1] - atual.olharY) * k;

    // piscada
    if (piscadaT < 0 && tempo > proxPiscada) { piscadaT = 0; }
    if (piscadaT >= 0) {
      piscadaT += dt;
      const d = 0.26;
      if (piscadaT < d * 0.45) piscada = piscadaT / (d * 0.45);
      else if (piscadaT < d) piscada = 1 - (piscadaT - d * 0.45) / (d * 0.55);
      else { piscada = 0; piscadaT = -1; proxPiscada = tempo + 2.2 + Math.random() * 3.2; }
    }
    let fechar = Math.max(piscada, Math.max(0, atual.squint));
    if (typeof window.__aurora.debug.piscar === 'number') fechar = window.__aurora.debug.piscar;

    // volume da fala
    let alvoBoca = 0;
    const mic = lerMic();
    micNivel += (mic - micNivel) * (1 - Math.exp(-dt * 18));
    alvoBoca = Math.max(alvoBoca, micNivel);
    if (performance.now() - estado.nivelEm < 400 && estado.nivel > 0.03) alvoBoca = Math.max(alvoBoca, Math.min(1, estado.nivel));
    if (estado.falaTeste) {
      const s = Math.sin(tempo * 11.0) * 0.5 + 0.5;
      const s2 = Math.sin(tempo * 6.3 + 1.0) * 0.5 + 0.5;
      const pausa = Math.sin(tempo * 0.9) > -0.6 ? 1 : 0;
      alvoBoca = Math.max(alvoBoca, s * s2 * pausa * 0.95);
    }
    // abre rápido, fecha um pouco mais devagar, sem tremer
    bocaAtual += (alvoBoca - bocaAtual) * (1 - Math.exp(-dt * (alvoBoca > bocaAtual ? 16 : 9)));
    if (bocaAtual < 0.004 && alvoBoca === 0) bocaAtual = 0;
    if (typeof window.__aurora.debug.boca === 'number') bocaAtual = window.__aurora.debug.boca;

    // ----- desenho -----
    ctx.clearRect(0, 0, W, W);
    ctx.globalAlpha = 1;
    ctx.drawImage(IMG.aurora, 0, 0);
    for (const e of ['bravo', 'triste', 'surpreso']) {
      if (atual.expr[e] > 0.002) { ctx.globalAlpha = atual.expr[e]; ctx.drawImage(IMG[e], 0, 0); }
    }
    ctx.globalAlpha = 1;

    // sorriso do humor (some quando fala)
    const fala = suaveB(0.0, 0.22, bocaAtual);
    const exprForte = Math.max(atual.expr.bravo, atual.expr.triste, atual.expr.surpreso);
    desenharSorriso(atual.sorriso * 2, (1 - fala) * (1 - exprForte * 0.85));
    // boca da fala: linha dos lábios conforme o humor atual
    const eB = atual.expr.bravo, eT = atual.expr.triste;
    const linhaCentro = 667.5 + eB * 2.0 + eT * 1.0;
    const linhaCanto = 652.0 + eB * 18.0 + eT * 20.0;
    const canto = atual.sorriso * 9.0 * fala;
    const limite = 1 - 0.55 * atual.expr.surpreso;   // surpresa já está de boca aberta
    const abertura = Math.min(1, bocaAtual) * limite;
    abrirBoca(abertura, canto, linhaCentro, linhaCanto, 1 - atual.expr.surpreso);
    if (window.__aurora) window.__aurora.bocaAtual = bocaAtual;

    desenharBlush(atual.blush);
    const gx = (Math.sin(tempo * 0.43) * 2.2 + Math.sin(tempo * 0.97 + 1.3) * 1.2) + atual.olharX * 3.5;
    const gy = Math.sin(tempo * 0.61 + 0.5) * 1.2 + atual.olharY * 2.5;
    if (fechar < 0.6) {
      cpctx.clearRect(0, 0, W, W);
      cpctx.drawImage(tela, 0, 0);
      desenharOlhar(gx * (1 - fechar), gy * (1 - fechar));
    }
    desenharPiscada(fechar);

    textura.needsUpdate = true;

    // movimento
    const bob = Math.sin(tempo * 1.3) * 0.018;
    const riso = estado.humor === 'rindo' ? Math.abs(Math.sin(tempo * 7.0)) * 0.025 : 0;
    grupo.position.y = bob + riso;
    grupo.position.x = Math.sin(tempo * 0.7) * 0.008;
    grupo.rotation.z = Math.sin(tempo * 0.55) * 0.018 + (estado.humor === 'triste' ? -0.03 : 0) + atual.olharX * -0.012;
    const esc = 1 + Math.sin(tempo * 1.3) * 0.004;
    grupo.scale.set(esc, esc, 1);

    mat.uniforms.uCor.value.copy(atual.cor);
    mat.uniforms.uMistura.value = atual.mistura;
    mat.uniforms.uBrilho.value = atual.brilho;
    mat.uniforms.uTempo.value = tempo;
    brilhoMat.color.copy(atual.cor);
    brilhoMat.opacity = 0.35 + atual.mistura * 0.25;

    if (particulas) {
      const p = particulas.geometry.attributes.position;
      const vel = particulas.userData.vel;
      for (let i = 0; i < vel.length; i++) {
        let y = p.getY(i) + vel[i] * dt;
        if (y > 1.05) y = -1.05;
        p.setY(i, y);
      }
      p.needsUpdate = true;
    }

    renderer.render(cena, cam);
    requestAnimationFrame(quadro);
  }

  // estado inicial desenhado
  ctx.drawImage(IMG.aurora, 0, 0);
  requestAnimationFrame(quadro);
  window.__aurora = { estado, definirHumor, pronto: true, tela, debug: {} };
  window.__aurora.forcar = (o) => Object.assign(window.__aurora.debug, o);
}

iniciar().catch((e) => {
  console.error(e);
  document.getElementById('erro').style.display = 'flex';
});
