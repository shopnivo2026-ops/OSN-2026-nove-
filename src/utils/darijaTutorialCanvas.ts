import {
  DARIJA_TUTORIAL_SCENES,
  type TutorialScene,
} from '../data/darijaTutorialScenes';

export { DARIJA_TUTORIAL_SCENES, type TutorialScene };

export const TUTORIAL_WIDTH = 1280;
export const TUTORIAL_HEIGHT = 720;

const FONT_DISPLAY = '"Cairo", "Tajawal", system-ui, -apple-system, sans-serif';
const FONT_BODY = '"Tajawal", "Cairo", system-ui, -apple-system, sans-serif';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCheck(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  p = 1
) {
  const prog = clamp01(p);
  if (prog <= 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.22);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const x0 = cx - size * 0.34;
  const y0 = cy + size * 0.04;
  const x1 = cx - size * 0.08;
  const y1 = cy + size * 0.3;
  const x2 = cx + size * 0.36;
  const y2 = cy - size * 0.26;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  if (prog < 0.45) {
    const k = prog / 0.45;
    ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
  } else {
    ctx.lineTo(x1, y1);
    const k = (prog - 0.45) / 0.55;
    ctx.lineTo(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tap = 0
) {
  ctx.save();
  if (tap > 0 && tap < 1) {
    const r = 8 + tap * 34;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(244, 119, 33, ${(1 - tap) * 0.9})`;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  const s = tap > 0.1 && tap < 0.42 ? 0.86 : 1;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 26);
  ctx.lineTo(6.5, 20);
  ctx.lineTo(13, 30);
  ctx.lineTo(17.5, 27);
  ctx.lineTo(11, 17);
  ctx.lineTo(20, 17);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#073B70';
  ctx.stroke();
  ctx.restore();
}

function drawSpotlightCallout(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  alpha: number
) {
  const a = clamp01(alpha);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 12);
  ctx.strokeStyle = '#F47721';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (label) {
    ctx.direction = 'rtl';
    ctx.font = `800 12.5px ${FONT_DISPLAY}`;
    const lw = Math.max(90, ctx.measureText(label).width + 24);
    const lx = x + w - lw;
    const ly = Math.max(114, y - 30);
    roundRect(ctx, lx, ly, lw, 24, 12);
    ctx.fillStyle = '#F47721';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + lw / 2, ly + 12.5);
  }
  ctx.restore();
}

/** Realistic desktop backdrop + monitor bezel + Chrome-like browser frame */
function drawDesktopBrowserFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: TutorialScene,
  sceneIndex: number
) {
  // Cool frosted platform canvas backdrop (matching .scout-app-shell)
  const desk = ctx.createLinearGradient(0, 0, w, h);
  desk.addColorStop(0, '#EDF5FD');
  desk.addColorStop(0.55, '#F7FBFF');
  desk.addColorStop(1, '#EBF3FC');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, w, h);

  // Soft ambient light orbs matching platform frosted glass
  const blueOrb = ctx.createRadialGradient(w * 0.12, h * 0.12, 10, w * 0.12, h * 0.12, 340);
  blueOrb.addColorStop(0, 'rgba(164, 206, 250, 0.55)');
  blueOrb.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = blueOrb;
  ctx.fillRect(0, 0, w, h);

  const peachOrb = ctx.createRadialGradient(w * 0.88, h * 0.2, 10, w * 0.88, h * 0.2, 320);
  peachOrb.addColorStop(0, 'rgba(254, 208, 166, 0.45)');
  peachOrb.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = peachOrb;
  ctx.fillRect(0, 0, w, h);

  // Browser Window Bounds (realistic wide desktop aspect)
  const bx = 26;
  const by = 14;
  const bw = w - 52;
  const bh = h - 110;

  ctx.save();
  ctx.shadowColor = 'rgba(7, 59, 112, 0.14)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  roundRect(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, bx, by, bw, bh, 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.98)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Light Frosted Browser Tab Strip
  roundRect(ctx, bx, by, bw, 40, 18);
  ctx.fillStyle = '#EDF4FC';
  ctx.fill();
  ctx.fillRect(bx, by + 22, bw, 18);

  // Soft macOS frosted window dots (left)
  ['#FCA5A5', '#FDE68A', '#86EFAC'].forEach((col, i) => {
    ctx.beginPath();
    ctx.arc(bx + 22 + i * 18, by + 19, 5, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });

  // Active Browser Tab (right side for Arabic desktop)
  const tabW = 290;
  const tabX = bx + bw - tabW - 18;
  roundRect(ctx, tabX, by + 7, tabW, 29, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#073B70';
  ctx.font = `800 12px ${FONT_DISPLAY}`;
  ctx.fillText('منظمة الكشاف الوطني — جمعة سحيم', tabX + tabW - 14, by + 21.5);

  // Soft peach scene badge
  roundRect(ctx, bx + 98, by + 8, 178, 22, 11);
  ctx.fillStyle = '#FEF2E8';
  ctx.fill();
  ctx.strokeStyle = '#FCD9B8';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#C4550B';
  ctx.textAlign = 'center';
  ctx.font = `800 11px ${FONT_DISPLAY}`;
  ctx.fillText(
    `${sceneIndex + 1}/${DARIJA_TUTORIAL_SCENES.length} · ${scene.badge}`,
    bx + 187,
    by + 19.5
  );

  // URL Address Bar Strip
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(bx, by + 37, bw, 36);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(bx, by + 72, bw, 1);

  // Nav arrows
  ctx.fillStyle = '#64748B';
  ctx.font = `700 14px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('←', bx + 26, by + 55);
  ctx.fillText('→', bx + 50, by + 55);
  ctx.fillText('↻', bx + 76, by + 55);

  // URL pill
  const urlX = bx + 100;
  const urlW = bw - 210;
  roundRect(ctx, urlX, by + 43, urlW, 24, 12);
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#16A34A';
  ctx.font = `700 11px sans-serif`;
  ctx.fillText('🔒', urlX + 12, by + 55.5);
  ctx.fillStyle = '#334155';
  ctx.font = `600 12px monospace`;
  ctx.fillText(`https://${scene.urlPath}`, urlX + 32, by + 55.5);

  return { x: bx, y: by + 73, w: bw, h: bh - 73 };
}

/** Real platform top navbar rendered faithfully inside the desktop viewport */
function drawPlatformNavbar(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  vw: number,
  emblem: HTMLImageElement | null,
  activeItem: string,
  highlightRegister = false
) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.fillRect(vx, vy, vw, 52);
  ctx.fillStyle = '#DCE4EE';
  ctx.fillRect(vx, vy + 51, vw, 1);

  // Right side: Brand emblem + title
  if (emblem && emblem.complete && emblem.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(vx + vw - 36, vy + 26, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(emblem, vx + vw - 53, vy + 9, 34, 34);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(vx + vw - 36, vy + 26, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#073B70';
    ctx.fill();
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#073B70';
  ctx.font = `900 13.5px ${FONT_DISPLAY}`;
  ctx.fillText('منظمة الكشاف الوطني', vx + vw - 60, vy + 20);
  ctx.fillStyle = '#C4550B';
  ctx.font = `700 10.5px ${FONT_BODY}`;
  ctx.fillText('مندوبية جمعة سحيم', vx + vw - 60, vy + 35);

  // Center nav links
  const navItems = ['الرئيسية', 'الهيكلة', 'الأنشطة', 'الشركاء', 'تتبع الطلب'];
  let curX = vx + vw - 220;
  navItems.forEach((label) => {
    const isAct = label === activeItem;
    ctx.font = `700 12.5px ${FONT_DISPLAY}`;
    const tw = ctx.measureText(label).width;
    const itemW = tw + 18;
    if (isAct) {
      roundRect(ctx, curX - itemW, vy + 13, itemW, 26, 13);
      ctx.fillStyle = '#EFF6FF';
      ctx.fill();
    }
    ctx.fillStyle = isAct ? '#073B70' : '#475569';
    ctx.textAlign = 'center';
    ctx.fillText(label, curX - itemW / 2, vy + 26);
    curX -= itemW + 8;
  });

  // Left side: Register orange button + Member Portal navy button + FR
  const regX = vx + 16;
  const regW = 114;
  roundRect(ctx, regX, vy + 10, regW, 32, 16);
  ctx.fillStyle = highlightRegister ? '#E06512' : '#F47721';
  if (highlightRegister) {
    ctx.shadowColor = 'rgba(244,119,33,0.6)';
    ctx.shadowBlur = 16;
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = `800 12.5px ${FONT_DISPLAY}`;
  ctx.fillText('سجّل الآن', regX + regW / 2, vy + 26);

  const memX = regX + regW + 8;
  const memW = 116;
  roundRect(ctx, memX, vy + 10, memW, 32, 16);
  ctx.fillStyle = activeItem === 'بوابة المنخرطين' ? '#0B4F94' : '#073B70';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 12px ${FONT_DISPLAY}`;
  ctx.fillText('بوابة المنخرطين', memX + memW / 2, vy + 26);

  const frX = memX + memW + 8;
  roundRect(ctx, frX, vy + 12, 34, 28, 14);
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#073B70';
  ctx.font = `800 11px ${FONT_DISPLAY}`;
  ctx.fillText('FR', frX + 17, vy + 26.5);

  ctx.restore();
  return { regBtn: { x: regX, y: vy + 10, w: regW, h: 32 }, memBtn: { x: memX, y: vy + 10, w: memW, h: 32 } };
}

/** Realistic 4-step registration masthead & horizontal stepper */
function drawDesktopRegMasthead(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  vw: number,
  activeStep: number,
  progressPct: number
) {
  // Subtle section canvas
  ctx.fillStyle = '#F3F6FA';
  ctx.fillRect(vx, vy + 52, vw, 472);

  // Masthead card
  const mx = vx + 26;
  const my = vy + 66;
  const mw = vw - 52;
  roundRect(ctx, mx, my, mw, 58, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D8E3EF';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Top gradient accent bar
  const bar = ctx.createLinearGradient(mx, my, mx + mw, my);
  bar.addColorStop(0, '#073B70');
  bar.addColorStop(0.5, '#F47721');
  bar.addColorStop(1, '#0B4F94');
  ctx.fillStyle = bar;
  ctx.fillRect(mx + 12, my, mw - 24, 3);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#C4550B';
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.fillText('إيداع ملف الانخراط — مندوبية جمعة سحيم', mx + mw - 18, my + 21);
  ctx.fillStyle = '#073B70';
  ctx.font = `900 17px ${FONT_DISPLAY}`;
  ctx.fillText('استمارة الترشيح والانخراط الإلكتروني', mx + mw - 18, my + 40);

  // Progress readout on left
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.fillText('استكمال الملف', mx + 20, my + 20);
  ctx.fillStyle = '#F47721';
  ctx.font = `900 15px monospace`;
  ctx.fillText(`${progressPct}%`, mx + 20, my + 40);

  // Progress bar line
  roundRect(ctx, mx, my + 54, mw, 4, 2);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  roundRect(ctx, mx + mw - (mw * progressPct) / 100, my + 54, (mw * progressPct) / 100, 4, 2);
  ctx.fillStyle = '#F47721';
  ctx.fill();

  // Horizontal 4-Step Connected Stepper Card
  const sx = mx;
  const sy = my + 68;
  const sw = mw;
  roundRect(ctx, sx, sy, sw, 368, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D8E3EF';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Stepper header strip
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(sx + 1, sy + 1, sw - 2, 56);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(sx, sy + 57, sw, 1);

  const steps = ['1. الهوية والانتماء', '2. التواصل والطوارئ', '3. الوثائق والمعاينة', '4. الموافقة والإرسال'];
  const colW = sw / 4;
  // Connecting track
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + colW * 0.5, sy + 22);
  ctx.lineTo(sx + sw - colW * 0.5, sy + 22);
  ctx.stroke();

  steps.forEach((lbl, idx) => {
    const num = idx + 1;
    const cx = sx + sw - (idx + 0.5) * colW;
    const done = num < activeStep;
    const active = num === activeStep;
    ctx.beginPath();
    ctx.arc(cx, sy + 22, 13, 0, Math.PI * 2);
    ctx.fillStyle = done ? '#16A34A' : active ? '#F47721' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = done ? '#16A34A' : active ? '#F47721' : '#94A3B8';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (done) {
      drawCheck(ctx, cx, sy + 22, 12, '#FFFFFF', 1);
    } else {
      ctx.fillStyle = active ? '#FFFFFF' : '#475569';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 12px ${FONT_DISPLAY}`;
      ctx.fillText(String(num), cx, sy + 22.5);
    }

    ctx.fillStyle = active ? '#C4550B' : done ? '#15803D' : '#64748B';
    ctx.textAlign = 'center';
    ctx.font = `${active ? '800' : '700'} 11.5px ${FONT_DISPLAY}`;
    ctx.fillText(lbl, cx, sy + 44);
  });

  return { cx: sx, cy: sy + 58, cw: sw, ch: 308 };
}

function drawDesktopField(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  label: string,
  value: string,
  fill: number,
  opts?: { highlight?: boolean; h?: number }
) {
  const fh = opts?.h ?? 36;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#334155';
  ctx.font = `700 11.5px ${FONT_DISPLAY}`;
  ctx.fillText(label, x + w - 2, y);

  const by = y + 17;
  roundRect(ctx, x, by, w, fh, 9);
  ctx.fillStyle = opts?.highlight ? '#FFF8F3' : '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = fill > 0.05 ? (opts?.highlight ? '#F47721' : '#0B4F94') : '#CBD5E1';
  ctx.lineWidth = fill > 0.05 ? 1.8 : 1;
  ctx.stroke();

  const shown = value.slice(0, Math.floor(value.length * clamp01(fill)));
  ctx.fillStyle = '#073B70';
  ctx.font = `700 13.5px ${FONT_BODY}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(shown, x + w - 12, by + fh / 2);

  if (fill >= 0.99) {
    ctx.beginPath();
    ctx.arc(x + 16, by + fh / 2, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#16A34A';
    ctx.fill();
    drawCheck(ctx, x + 16, by + fh / 2, 8.5, '#FFFFFF', 1);
  }
}

function drawScene1DesktopHome(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  // Light luminous frosted-glass Hero backdrop (matching HeroSection.tsx)
  const hx = v.x;
  const hy = v.y;
  const hw = v.w;
  const hh = v.h;

  const hg = ctx.createLinearGradient(hx, hy, hx + hw, hy + hh);
  hg.addColorStop(0, '#E2EFFC');
  hg.addColorStop(0.5, '#F4F9FF');
  hg.addColorStop(1, '#FCEEE0');
  ctx.fillStyle = hg;
  ctx.fillRect(hx, hy, hw, hh);

  // Subtle rounded frosted tiles representing the panoramic photo wall
  ctx.save();
  ctx.globalAlpha = 0.25;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 6; c++) {
      roundRect(ctx, hx + 14 + c * 204, hy + 60 + r * 145, 190, 128, 14);
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#DCEBFB';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();

  drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'الرئيسية', false);

  // Centered Frosted White Hero Glass Card
  const cx = hx + hw / 2;
  const cy = hy + hh / 2 + 24;
  const enter = easeOutCubic(t * 3);

  ctx.save();
  ctx.globalAlpha = enter;
  ctx.translate(0, (1 - enter) * 16);

  ctx.shadowColor = 'rgba(7,59,112,0.1)';
  ctx.shadowBlur = 28;
  roundRect(ctx, cx - 340, cy - 165, 680, 326, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.98)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (emblem && emblem.complete && emblem.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy - 92, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.clip();
    ctx.drawImage(emblem, cx - 42, cy - 134, 84, 84);
    ctx.restore();
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  roundRect(ctx, cx - 150, cy - 36, 300, 30, 15);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D7E0EC';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#073B70';
  ctx.textBaseline = 'middle';
  ctx.font = `800 12.5px ${FONT_DISPLAY}`;
  ctx.fillText('التسجيل مفتوح الآن • الموسم الكشفي 2026', cx, cy - 21);

  ctx.fillStyle = '#073B70';
  ctx.font = `900 36px ${FONT_DISPLAY}`;
  ctx.fillText('منظمة الكشاف الوطني', cx, cy + 26);
  ctx.fillStyle = '#1E4F87';
  ctx.font = `800 20px ${FONT_DISPLAY}`;
  ctx.fillText('مندوبية جمعة سحيم', cx, cy + 62);
  ctx.fillStyle = '#E06512';
  ctx.font = `800 17px ${FONT_DISPLAY}`;
  ctx.fillText('13 سنة من العطاء', cx, cy + 89);

  roundRect(ctx, cx - 95, cy + 108, 190, 40, 20);
  ctx.fillStyle = '#F47721';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 15px ${FONT_DISPLAY}`;
  ctx.fillText('سجّل الآن', cx, cy + 128.5);
  ctx.restore();
}

function drawScene2ClickRegister(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  const clicked = t >= 0.56;
  const nav = drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, clicked ? 'تسجيل' : 'الرئيسية', !clicked);

  if (!clicked) {
    // Show Hero section with pointer moving directly to the top-left orange "سجّل الآن" button
    drawScene1DesktopHome(ctx, v, 1, emblem);
    drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'الرئيسية', true);
    drawSpotlightCallout(ctx, nav.regBtn.x, nav.regBtn.y, nav.regBtn.w, nav.regBtn.h, 'برك هنا', clamp01(t * 3));
    const curP = easeInOutCubic((t - 0.1) / 0.36);
    const cx = v.x + v.w * 0.5 + (nav.regBtn.x + nav.regBtn.w / 2 - (v.x + v.w * 0.5)) * curP;
    const cy = v.y + 280 + (nav.regBtn.y + nav.regBtn.h / 2 - (v.y + 280)) * curP;
    const tap = t > 0.45 ? (t - 0.45) / 0.14 : 0;
    drawCursor(ctx, cx, cy, tap);
  } else {
    // Transition cleanly into the real 4-step Registration Masthead
    const m = drawDesktopRegMasthead(ctx, v.x, v.y, v.w, 1, 25);
    const enter = easeOutCubic((t - 0.56) * 4);
    ctx.save();
    ctx.globalAlpha = enter;
    const stepsDetail = [
      { n: '01', t: 'الهوية والانتماء', d: 'الصورة، الاسم، السن، الفرع والطليعة' },
      { n: '02', t: 'التواصل والطوارئ', d: 'الهاتف، الإيميل، المدينة وولي الأمر' },
      { n: '03', t: 'الوثائق والمعاينة', d: 'البطاقة الوطنية والشهادات مع معاينة' },
      { n: '04', t: 'الموافقة والإرسال', d: 'ملخص كامل، 3 موافقات وإيداع الملف' },
    ];
    const cw = (m.cw - 92) / 4;
    stepsDetail.forEach((s, i) => {
      const x = m.cx + m.cw - 26 - (i + 1) * cw - i * 14;
      const y = m.cy + 58;
      roundRect(ctx, x, y, cw, 180, 14);
      ctx.fillStyle = i === 0 ? '#FFF8F3' : '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = i === 0 ? '#F47721' : '#CBD5E1';
      ctx.lineWidth = i === 0 ? 2 : 1.2;
      ctx.stroke();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F47721';
      ctx.font = `900 28px monospace`;
      ctx.fillText(s.n, x + cw / 2, y + 48);
      ctx.fillStyle = '#073B70';
      ctx.font = `800 15px ${FONT_DISPLAY}`;
      ctx.fillText(s.t, x + cw / 2, y + 96);
      ctx.fillStyle = '#475569';
      ctx.font = `600 12.5px ${FONT_BODY}`;
      const lines = wrapTextLines(ctx, s.d, cw - 20);
      lines.forEach((ln, li) => ctx.fillText(ln, x + cw / 2, y + 128 + li * 19));
    });
    ctx.restore();
  }
}

function drawScene3Step1Desktop(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'تسجيل', false);
  const c = drawDesktopRegMasthead(ctx, v.x, v.y, v.w, 1, Math.round(10 + t * 25));

  // Right column: ID Portrait Photo Frame (matching real desktop form layout!)
  const px = c.cx + c.cw - 246;
  const py = c.cy + 18;
  const pw = 220;
  const ph = 240;
  roundRect(ctx, px, py, pw, ph, 14);
  ctx.fillStyle = t > 0.25 ? '#F0FDF4' : '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = t > 0.25 ? '#22C55E' : '#94A3B8';
  ctx.lineWidth = 2;
  ctx.setLineDash(t > 0.25 ? [] : [6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Avatar silhouette / uploaded indicator
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 84, 34, 0, Math.PI * 2);
  ctx.fillStyle = t > 0.25 ? '#073B70' : '#CBD5E1';
  ctx.fill();
  roundRect(ctx, px + pw / 2 - 46, py + 124, 92, 46, 22);
  ctx.fillStyle = t > 0.25 ? '#0B4F94' : '#CBD5E1';
  ctx.fill();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = t > 0.25 ? '#15803D' : '#073B70';
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillText(t > 0.25 ? '✓ تم إرفاق الصورة الشخصية' : 'ارفع الصورة الشخصية', px + pw / 2, py + 196);
  ctx.fillStyle = '#64748B';
  ctx.font = `600 11px ${FONT_BODY}`;
  ctx.fillText('JPG / PNG / WebP • حتى 5MB', px + pw / 2, py + 216);

  // Left area: Identity & Affiliation fields filling in sequence
  const fx = c.cx + 24;
  const fw = c.cw - 294;
  const halfW = (fw - 16) / 2;

  drawDesktopField(ctx, fx + halfW + 16, c.cy + 16, halfW, 'الاسم الكامل *', 'يوسف الإدريسي', (t - 0.1) * 4);
  drawDesktopField(ctx, fx, c.cy + 16, halfW, 'تاريخ الازدياد *', '2011-05-14 (15 سنة)', (t - 0.24) * 4, { highlight: true });

  drawDesktopField(ctx, fx + halfW + 16, c.cy + 80, halfW, 'الجنس / الفرع *', 'ذكر — مندوبية جمعة سحيم', (t - 0.36) * 4);
  drawDesktopField(ctx, fx, c.cy + 80, halfW, 'الفوج الكشفي *', 'فوج الأمل الكشفي', (t - 0.48) * 4);

  drawDesktopField(ctx, fx + halfW + 16, c.cy + 144, halfW, 'المرحلة الكشفية (مقترحة تلقائياً) *', 'الكشافة المتقدمة', (t - 0.58) * 4, { highlight: true });
  drawDesktopField(ctx, fx, c.cy + 144, halfW, 'الطليعة / المجموعة', 'طليعة النصر', (t - 0.68) * 4);

  drawDesktopField(ctx, fx + halfW + 16, c.cy + 208, halfW, 'المواهب والاهتمامات', 'الموسيقى، التخييم، الإسعاف', (t - 0.76) * 4);
  drawDesktopField(ctx, fx, c.cy + 208, halfW, 'رقم البطاقة الوطنية (عند الاقتضاء)', 'HH123456', (t - 0.82) * 4);

  // Next button
  roundRect(ctx, c.cx + 24, c.cy + 268, 178, 30, 15);
  ctx.fillStyle = '#073B70';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 12.5px ${FONT_DISPLAY}`;
  ctx.fillText('← حفظ ومتابعة', c.cx + 113, c.cy + 283);

  // Spotlight moving smoothly from photo -> birthDate/stage
  if (t < 0.35) {
    drawSpotlightCallout(ctx, px, py, pw, ph, '1. الصورة الشخصية', clamp01(t * 5));
  } else if (t < 0.75) {
    drawSpotlightCallout(ctx, fx, c.cy + 16, halfW, 56, 'السن كيتحسب تلقائياً', clamp01((t - 0.35) * 4));
  }
}

function drawScene4Step2Desktop(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'تسجيل', false);
  const c = drawDesktopRegMasthead(ctx, v.x, v.y, v.w, 2, Math.round(35 + t * 25));

  const x0 = c.cx + 24;
  const fullW = c.cw - 48;
  const thirdW = (fullW - 32) / 3;

  drawDesktopField(ctx, x0 + (thirdW + 16) * 2, c.cy + 16, thirdW, 'رقم الهاتف *', '06 12 34 56 78', (t - 0.08) * 4);
  drawDesktopField(ctx, x0 + thirdW + 16, c.cy + 16, thirdW, 'رقم الواتساب', '06 12 34 56 78', (t - 0.2) * 4);
  drawDesktopField(ctx, x0, c.cy + 16, thirdW, 'البريد الإلكتروني *', 'youssef@example.ma', (t - 0.3) * 4);

  const halfW = (fullW - 16) / 2;
  drawDesktopField(ctx, x0 + halfW + 16, c.cy + 80, halfW, 'المدينة / النواحي *', 'جمعة سحيم', (t - 0.4) * 4);
  drawDesktopField(ctx, x0, c.cy + 80, halfW, 'العنوان الكامل', 'حي الأمل، شارع الحسن الثاني', (t - 0.48) * 4);

  // Amber Minor Guardian Box (real UI banner from RegistrationForm.tsx!)
  const gx = x0;
  const gy = c.cy + 150;
  roundRect(ctx, gx, gy, fullW, 106, 14);
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#92400E';
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillText('تنبيه للقاصرين (أقل من 18 سنة): يرجى إدخال معلومات ولي الأمر وجهة الاتصال للطوارئ', gx + fullW - 16, gy + 12);

  drawDesktopField(ctx, gx + 16 + (halfW - 16 + 16), gy + 36, halfW - 16, 'اسم ولي الأمر', 'محمد الإدريسي', (t - 0.58) * 4, { highlight: true });
  drawDesktopField(ctx, gx + 16, gy + 36, halfW - 16, 'هاتف ولي الأمر / الطوارئ', '06 98 76 54 32', (t - 0.68) * 4, { highlight: true });

  // Buttons footer
  roundRect(ctx, x0, c.cy + 268, 178, 30, 15);
  ctx.fillStyle = '#073B70';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 12.5px ${FONT_DISPLAY}`;
  ctx.fillText('← حفظ ومتابعة', x0 + 89, c.cy + 283);

  roundRect(ctx, x0 + fullW - 110, c.cy + 268, 110, 30, 15);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#073B70';
  ctx.fillText('السابق →', x0 + fullW - 55, c.cy + 283);

  if (t > 0.52) {
    drawSpotlightCallout(ctx, gx, gy, fullW, 106, 'ضروري للقاصرين', clamp01((t - 0.52) * 4));
  }
}

function drawScene5Step3Desktop(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'تسجيل', false);
  const c = drawDesktopRegMasthead(ctx, v.x, v.y, v.w, 3, Math.round(60 + t * 20));

  const x0 = c.cx + 24;
  const fullW = c.cw - 48;

  const docs = [
    { name: 'نسخة البطاقة الوطنية (CIN)', meta: 'CIN_Recto_Verso.pdf • 320 KB', at: 0.2 },
    { name: 'الشهادة المدرسية / الوثائق الإدارية', meta: 'Attestation_Scolaire.jpg • 410 KB', at: 0.42 },
    { name: 'إذن ولي الأمر الموقع', meta: 'Autorisation_Parentale.pdf • 240 KB', at: 0.62 },
  ];

  docs.forEach((d, idx) => {
    const ry = c.cy + 18 + idx * 78;
    const ok = t >= d.at;
    roundRect(ctx, x0, ry, fullW, 66, 14);
    ctx.fillStyle = ok ? '#F0FDF4' : '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = ok ? '#86EFAC' : '#CBD5E1';
    ctx.lineWidth = ok ? 1.8 : 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x0 + fullW - 36, ry + 33, 18, 0, Math.PI * 2);
    ctx.fillStyle = ok ? '#16A34A' : '#E2E8F0';
    ctx.fill();
    if (ok) {
      drawCheck(ctx, x0 + fullW - 36, ry + 33, 15, '#FFFFFF', (t - d.at) * 6);
    }

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#073B70';
    ctx.font = `800 14.5px ${FONT_DISPLAY}`;
    ctx.fillText(d.name, x0 + fullW - 66, ry + 14);
    ctx.fillStyle = '#475569';
    ctx.font = `600 12px monospace`;
    ctx.fillText(ok ? d.meta : 'JPG / PNG / WebP / PDF ≤ 700 KB', x0 + fullW - 66, ry + 36);

    if (ok) {
      roundRect(ctx, x0 + 18, ry + 19, 112, 28, 14);
      ctx.fillStyle = '#073B70';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 12px ${FONT_DISPLAY}`;
      ctx.fillText('معاينة الملف', x0 + 74, ry + 33.5);
    }
  });

  // Preview popup modal opening smoothly near the end of scene 5
  if (t > 0.72) {
    const mp = easeOutCubic((t - 0.72) * 5);
    ctx.save();
    ctx.globalAlpha = mp;
    ctx.fillStyle = 'rgba(4,24,48,0.48)';
    ctx.fillRect(v.x, v.y + 52, v.w, v.h - 52);

    const mx = v.x + v.w / 2 - 220;
    const my = v.y + 115;
    roundRect(ctx, mx, my, 440, 290, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = '#073B70';
    ctx.fillRect(mx, my, 440, 44);
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 14px ${FONT_DISPLAY}`;
    ctx.fillText('معاينة الوثيقة قبل الإرسال', mx + 220, my + 22);

    // Mock clean document page inside modal
    roundRect(ctx, mx + 95, my + 64, 250, 198, 8);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#073B70';
    ctx.font = `800 13px ${FONT_DISPLAY}`;
    ctx.fillText('شهادة مدرسية رسمية', mx + 220, my + 100);
    for (let li = 0; li < 5; li++) {
      roundRect(ctx, mx + 125, my + 128 + li * 20, 190, 8, 4);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
    }
    ctx.fillStyle = '#16A34A';
    ctx.font = `800 12.5px ${FONT_DISPLAY}`;
    ctx.fillText('✓ ملف واضح وجاهز للإرسال', mx + 220, my + 242);
    ctx.restore();
  }
}

function drawScene6Step4Desktop(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'تسجيل', false);
  const c = drawDesktopRegMasthead(ctx, v.x, v.y, v.w, 4, t > 0.7 ? 100 : 90);

  const x0 = c.cx + 24;
  const fullW = c.cw - 48;

  // Compact summary review card
  roundRect(ctx, x0, c.cy + 12, fullW, 82, 12);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#073B70';
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillText('ملخص ملف الانخراط للمراجعة:', x0 + fullW - 14, c.cy + 22);
  ctx.fillStyle = '#334155';
  ctx.font = `700 12.5px ${FONT_BODY}`;
  ctx.fillText('الاسم: يوسف الإدريسي   |   الفرع: جمعة سحيم   |   المرحلة: الكشافة المتقدمة', x0 + fullW - 14, c.cy + 46);
  ctx.fillText('الهاتف: 06 12 34 56 78   |   الوثائق المرفقة: 3 ملفات + صورة شخصية ✓', x0 + fullW - 14, c.cy + 68);

  // Three mandatory consent checkboxes
  const consents = [
    { txt: 'أوافق على النظام الداخلي والمبادئ الكشفية للمنظمة', at: 0.2 },
    { txt: 'أوافق على معالجة البيانات الشخصية لأغراض التسجيل فقط', at: 0.38 },
    { txt: 'أؤكد أن جميع المعلومات والوثائق المدخلة صحيحة', at: 0.56 },
  ];
  consents.forEach((item, i) => {
    const cy = c.cy + 108 + i * 48;
    const checked = t >= item.at;
    roundRect(ctx, x0, cy, fullW, 40, 10);
    ctx.fillStyle = checked ? '#F0FDF4' : '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = checked ? '#86EFAC' : '#CBD5E1';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    roundRect(ctx, x0 + fullW - 36, cy + 9, 22, 22, 6);
    ctx.fillStyle = checked ? '#16A34A' : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = checked ? '#16A34A' : '#94A3B8';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    if (checked) {
      drawCheck(ctx, x0 + fullW - 25, cy + 20, 13, '#FFFFFF', (t - item.at) * 6);
    }
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 13.5px ${FONT_BODY}`;
    ctx.fillText(item.txt, x0 + fullW - 48, cy + 20.5);
  });

  // Big Submit button on the left (real desktop footer placement)
  const submitted = t >= 0.78;
  const bx = x0;
  const by = c.cy + 260;
  const bw = 250;
  const bh = 38;
  roundRect(ctx, bx, by, bw, bh, 19);
  ctx.fillStyle = submitted ? '#15803D' : '#F47721';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 14.5px ${FONT_DISPLAY}`;
  ctx.fillText(submitted ? '✓ تم إرسال طلب الانخراط!' : 'تأكيد وإيداع الملف', bx + bw / 2, by + bh / 2);

  if (!submitted) {
    const p = clamp01((t - 0.62) / 0.14);
    drawCursor(ctx, bx + bw * 0.52, by + bh * 0.55 + (1 - easeOutCubic(p)) * 45, t > 0.73 ? (t - 0.73) / 0.08 : 0);
  }
}

function drawScene7ReceiptToAdmin(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  const nav = drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'تتبع الطلب', false);
  ctx.fillStyle = '#F3F6FA';
  ctx.fillRect(v.x, v.y + 52, v.w, v.h - 52);

  const cx = v.x + v.w / 2;
  const cy = v.y + 82;
  const mw = 740;
  roundRect(ctx, cx - mw / 2, cy, mw, 330, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#86EFAC';
  ctx.lineWidth = 2;
  ctx.stroke();

  roundRect(ctx, cx - mw / 2, cy, mw, 64, 18);
  ctx.fillStyle = '#073B70';
  ctx.fill();
  ctx.fillRect(cx - mw / 2, cy + 36, mw, 28);
  ctx.fillStyle = '#F47721';
  ctx.fillRect(cx - mw / 2, cy + 62, mw, 4);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 19px ${FONT_DISPLAY}`;
  ctx.fillText('منظمة الكشاف الوطني — الاستمارة الإلكترونية للانخراط', cx, cy + 32);

  // Two code boxes
  roundRect(ctx, cx + 16, cy + 92, 326, 108, 14);
  ctx.fillStyle = '#EBF2FA';
  ctx.fill();
  ctx.strokeStyle = '#C5D9EE';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#073B70';
  ctx.font = `700 13px ${FONT_DISPLAY}`;
  ctx.fillText('رمز التتبع الخاص بك', cx + 179, cy + 120);
  ctx.direction = 'ltr';
  ctx.font = `900 22px monospace`;
  ctx.fillText('OSN-JS-2026-K8M4P2', cx + 179, cy + 158);

  roundRect(ctx, cx - 342, cy + 92, 326, 108, 14);
  ctx.fillStyle = '#FEF2E8';
  ctx.fill();
  ctx.strokeStyle = '#FCD9B8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.direction = 'rtl';
  ctx.fillStyle = '#C4550B';
  ctx.font = `700 13px ${FONT_DISPLAY}`;
  ctx.fillText('اسم المستخدم التلقائي', cx - 179, cy + 120);
  ctx.direction = 'ltr';
  ctx.fillStyle = '#073B70';
  ctx.font = `900 22px monospace`;
  ctx.fillText('youssef.id26', cx - 179, cy + 158);

  roundRect(ctx, cx - 342, cy + 224, 684, 72, 14);
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.direction = 'rtl';
  ctx.fillStyle = '#92400E';
  ctx.font = `800 14.5px ${FONT_DISPLAY}`;
  ctx.fillText('بعد قبول الملف والتوصل برمز التفعيل (6 أرقام)، اضغط الفوق على زر «الإدارة».', cx, cy + 260);

  if (t > 0.45) {
    drawSpotlightCallout(ctx, nav.regBtn.x, nav.regBtn.y, nav.regBtn.w, nav.regBtn.h, 'الإدارة', clamp01((t - 0.45) * 4));
    const curP = easeInOutCubic((t - 0.45) / 0.35);
    drawCursor(
      ctx,
      cx + (nav.regBtn.x + nav.regBtn.w / 2 - cx) * curP,
      cy + 140 + (nav.regBtn.y + nav.regBtn.h / 2 - (cy + 140)) * curP,
      t > 0.8 ? (t - 0.8) / 0.14 : 0
    );
  }
}

function drawScene8AdminMemberActivationLogin(
  ctx: CanvasRenderingContext2D,
  v: { x: number; y: number; w: number; h: number },
  t: number,
  emblem: HTMLImageElement | null
) {
  drawPlatformNavbar(ctx, v.x, v.y, v.w, emblem, 'بوابة المنخرطين', false);
  ctx.fillStyle = '#F3F6FA';
  ctx.fillRect(v.x, v.y + 52, v.w, v.h - 52);

  const cx = v.x + v.w / 2;
  const cy = v.y + 74;
  const mw = 580;

  if (t >= 0.86) {
    // MemberPortal Welcome Screen
    roundRect(ctx, cx - 440, cy + 24, 880, 120, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#D7E0EC';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#15803D';
    ctx.font = `800 13px ${FONT_DISPLAY}`;
    ctx.fillText('✓ حساب مفعّل', cx, cy + 56);
    ctx.fillStyle = '#073B70';
    ctx.font = `900 22px ${FONT_DISPLAY}`;
    ctx.fillText('مرحباً بك في فضاء المنخرط، يوسف الإدريسي', cx, cy + 94);
    return;
  }

  roundRect(ctx, cx - mw / 2, cy, mw, 396, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#C9D8EA';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  roundRect(ctx, cx - mw / 2, cy, mw, 54, 20);
  ctx.fillStyle = '#EEF4FB';
  ctx.fill();
  ctx.fillRect(cx - mw / 2, cy + 32, mw, 22);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#073B70';
  ctx.font = `900 18px ${FONT_DISPLAY}`;
  ctx.fillText(t < 0.16 ? 'فضاء الإدارة' : t < 0.66 ? 'تفعيل حساب المنخرط' : 'دخول المنخرط', cx, cy + 28);

  // Dual role switcher
  roundRect(ctx, cx - 250, cy + 68, 500, 42, 12);
  ctx.fillStyle = '#EDF3FA';
  ctx.fill();
  roundRect(ctx, cx + 4, cy + 72, 240, 34, 9);
  ctx.fillStyle = t < 0.16 ? '#073B70' : '#EDF3FA';
  ctx.fill();
  ctx.fillStyle = t < 0.16 ? '#FFFFFF' : '#334E68';
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillText('بوابة الإدارة', cx + 124, cy + 89.5);

  roundRect(ctx, cx - 244, cy + 72, 240, 34, 9);
  ctx.fillStyle = t >= 0.16 ? '#C4550B' : '#EDF3FA';
  ctx.fill();
  ctx.fillStyle = t >= 0.16 ? '#FFFFFF' : '#334E68';
  ctx.fillText('بوابة المنخرط', cx - 124, cy + 89.5);

  if (t >= 0.16) {
    // Member mode pills: دخول | تفعيل الحساب | إنشاء حساب | كلمة السر
    const isAct = t < 0.66;
    roundRect(ctx, cx - 250, cy + 122, 500, 34, 10);
    ctx.fillStyle = '#FFF6EE';
    ctx.fill();
    ['دخول', 'تفعيل الحساب', 'إنشاء حساب', 'كلمة السر'].forEach((lbl, i) => {
      const rx = cx + 125 - i * 125;
      const active = (isAct && i === 1) || (!isAct && i === 0);
      if (active) {
        roundRect(ctx, rx + 4, cy + 126, 117, 26, 7);
        ctx.fillStyle = '#C4550B';
        ctx.fill();
      }
      ctx.fillStyle = active ? '#FFFFFF' : '#073B70';
      ctx.font = `800 11.5px ${FONT_DISPLAY}`;
      ctx.fillText(lbl, rx + 62.5, cy + 139.5);
    });

    if (isAct) {
      drawDesktopField(ctx, cx - 220, cy + 168, 440, 'اسم المستخدم *', 'youssef.id26', (t - 0.3) * 8, { h: 36 });
      drawDesktopField(ctx, cx - 220, cy + 228, 440, 'رمز التفعيل (6 أرقام) *', '482915', (t - 0.4) * 8, { h: 38, highlight: true });
      drawDesktopField(ctx, cx - 220, cy + 286, 440, 'كلمة المرور الجديدة *', '••••••••', (t - 0.5) * 8, { h: 34 });
      roundRect(ctx, cx - 220, cy + 344, 440, 38, 12);
      ctx.fillStyle = '#059669';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 14px ${FONT_DISPLAY}`;
      ctx.fillText('تفعيل الحساب وحفظ كلمة المرور', cx, cy + 363);
    } else {
      drawDesktopField(ctx, cx - 220, cy + 186, 440, 'اسم المنخرط (المستخدم)', 'youssef.id26', (t - 0.67) * 10, { h: 38 });
      drawDesktopField(ctx, cx - 220, cy + 250, 440, 'كلمة السر', '••••••••', (t - 0.72) * 10, { h: 38 });
      roundRect(ctx, cx - 220, cy + 324, 440, 44, 12);
      ctx.fillStyle = '#C4550B';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 15px ${FONT_DISPLAY}`;
      ctx.fillText('دخول لفضاء المنخرط ←', cx, cy + 346);
    }
  }
}

function drawScene9InstallMemberApp(
  ctx: CanvasRenderingContext2D,
  vp: { x: number; y: number; w: number; h: number },
  p: number,
  emblem: HTMLImageElement | null
) {
  const t = clamp01(p);
  drawPlatformNavbar(ctx, vp.x, vp.y, vp.w, emblem, 'تنزيل التطبيق', false);
  ctx.fillStyle = '#EDF5FD';
  ctx.fillRect(vp.x, vp.y + 52, vp.w, vp.h - 52);

  // Top Install Strip
  roundRect(ctx, vp.x + 48, vp.y + 68, vp.w - 96, 62, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#D4E2F4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#073B70';
  ctx.font = `800 16px ${FONT_DISPLAY}`;
  ctx.fillText('تطبيق منظمة الكشاف الوطني — مندوبية جمعة سحيم', vp.x + vp.w - 72, vp.y + 92);
  ctx.fillStyle = '#52657A';
  ctx.font = `600 12px ${FONT_BODY}`;
  ctx.fillText('نزّل التطبيق وادخل مباشرة لحساب المنخرط بدون متصفح', vp.x + vp.w - 72, vp.y + 112);

  // Orange Install Button
  roundRect(ctx, vp.x + 68, vp.y + 82, 170, 34, 10);
  ctx.fillStyle = '#F47721';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = `800 12.5px ${FONT_DISPLAY}`;
  ctx.fillText('تحميل تطبيق الإدارة', vp.x + 153, vp.y + 99);

  if (t < 0.67) {
    // Modal card
    const mw = 460;
    const mh = 270;
    const mx = vp.x + (vp.w - mw) / 2;
    const my = vp.y + 170;
    ctx.save();
    ctx.shadowColor = 'rgba(7,59,112,0.16)';
    ctx.shadowBlur = 24;
    roundRect(ctx, mx, my, mw, mh, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
    roundRect(ctx, mx, my, mw, mh, 18);
    ctx.strokeStyle = '#C9D8EA';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#073B70';
    ctx.font = `800 18px ${FONT_DISPLAY}`;
    ctx.fillText('تنزيل وتثبيت تطبيق الإدارة والمنخرطين', mx + mw - 24, my + 44);
    ctx.fillStyle = '#52657A';
    ctx.font = `600 13px ${FONT_BODY}`;
    ctx.fillText('أندرويد وحاسوب: القائمة (⋮) ← تثبيت التطبيق', mx + mw - 24, my + 98);
    ctx.fillText('آيفون (Safari): مشاركة ← إضافة إلى الشاشة الرئيسية', mx + mw - 24, my + 128);

    roundRect(ctx, mx + 24, my + 188, 190, 42, 12);
    ctx.fillStyle = '#F47721';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = `800 14px ${FONT_DISPLAY}`;
    ctx.fillText('تثبيت تطبيق الإدارة', mx + 119, my + 209);

    if (t < 0.35) {
      drawSpotlightCallout(ctx, vp.x + 68, vp.y + 82, 170, 34, 'اضغط هنا للتنزيل', t / 0.2);
      drawCursor(ctx, vp.x + 153, vp.y + 99, t > 0.25 ? (t - 0.25) / 0.1 : 0);
    } else {
      drawSpotlightCallout(ctx, mx + 24, my + 188, 190, 42, 'اضغط للتثبيت', (t - 0.35) / 0.2);
      drawCursor(ctx, mx + 119, my + 209, t > 0.56 ? (t - 0.56) / 0.1 : 0);
    }
  } else {
    // Installed Home Icon + Direct Member Portal
    roundRect(ctx, vp.x + vp.w - 360, vp.y + 156, 312, 310, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#C9D8EA';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (emblem) {
      ctx.drawImage(emblem, vp.x + vp.w - 252, vp.y + 216, 96, 96);
    } else {
      roundRect(ctx, vp.x + vp.w - 252, vp.y + 216, 96, 96, 22);
      ctx.fillStyle = '#073B70';
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#073B70';
    ctx.font = `800 17px ${FONT_DISPLAY}`;
    ctx.fillText('تطبيق الكشاف الوطني', vp.x + vp.w - 204, vp.y + 344);
    ctx.fillStyle = '#059669';
    ctx.font = `700 13.5px ${FONT_DISPLAY}`;
    ctx.fillText('تم التثبيت بنجاح ✓', vp.x + vp.w - 204, vp.y + 382);

    // Left direct Member Account card
    roundRect(ctx, vp.x + 48, vp.y + 156, vp.w - 436, 310, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#C9D8EA';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#073B70';
    ctx.font = `900 22px ${FONT_DISPLAY}`;
    ctx.fillText('بوابة المنخرط — دخول مباشر من التطبيق', vp.x + vp.w - 418, vp.y + 214);
    ctx.fillStyle = '#52657A';
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillText('بطاقتي الرقمية • الأناشيد الكشفية • الأنشطة والمخيمات', vp.x + vp.w - 418, vp.y + 266);

    roundRect(ctx, vp.x + 80, vp.y + 342, vp.w - 500, 62, 14);
    ctx.fillStyle = '#ECFDF5';
    ctx.fill();
    ctx.strokeStyle = '#A7F3D0';
    ctx.stroke();
    ctx.fillStyle = '#065F46';
    ctx.textAlign = 'center';
    ctx.font = `800 15px ${FONT_DISPLAY}`;
    ctx.fillText('افتح التطبيق مباشرة من الشاشة الرئيسية وادخل لحسابك', vp.x + 80 + (vp.w - 500) / 2, vp.y + 373);
  }
}

function drawBottomSubtitleDock(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: TutorialScene,
  localProgress: number
) {
  const barW = w - 52;
  const barH = 78;
  const barX = 26;
  const barY = h - barH - 12;

  ctx.save();
  ctx.shadowColor = 'rgba(7, 59, 112, 0.1)';
  ctx.shadowBlur = 18;
  roundRect(ctx, barX, barY, barW, barH, 16);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  roundRect(ctx, barX + 18, barY + barH - 8, barW - 36, 4, 2);
  ctx.fillStyle = '#DCE6F2';
  ctx.fill();
  roundRect(ctx, barX + 18, barY + barH - 8, (barW - 36) * clamp01(localProgress), 4, 2);
  ctx.fillStyle = '#F47721';
  ctx.fill();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#073B70';
  ctx.font = `700 17.5px ${FONT_DISPLAY}`;
  const lines = wrapTextLines(ctx, scene.narration, barW - 60);
  const shown = lines.slice(0, 2);
  const sy = barY + (shown.length === 1 ? 35 : 24);
  shown.forEach((ln, i) => ctx.fillText(ln, w / 2, sy + i * 25));
  ctx.restore();
}

export function renderDarijaDesktopSceneFrame(
  ctx: CanvasRenderingContext2D,
  sceneIndex: number,
  localProgress: number,
  emblem: HTMLImageElement | null
): void {
  const safeIdx = Math.max(0, Math.min(DARIJA_TUTORIAL_SCENES.length - 1, sceneIndex));
  const scene = DARIJA_TUTORIAL_SCENES[safeIdx];
  const p = clamp01(localProgress);

  ctx.clearRect(0, 0, TUTORIAL_WIDTH, TUTORIAL_HEIGHT);
  const viewport = drawDesktopBrowserFrame(ctx, TUTORIAL_WIDTH, TUTORIAL_HEIGHT, scene, safeIdx);

  // Clip scene strictly inside the realistic desktop browser viewport
  ctx.save();
  ctx.beginPath();
  ctx.rect(viewport.x, viewport.y, viewport.w, viewport.h);
  ctx.clip();

  if (scene.id === 1) drawScene1DesktopHome(ctx, viewport, p, emblem);
  else if (scene.id === 2) drawScene2ClickRegister(ctx, viewport, p, emblem);
  else if (scene.id === 3) drawScene3Step1Desktop(ctx, viewport, p, emblem);
  else if (scene.id === 4) drawScene4Step2Desktop(ctx, viewport, p, emblem);
  else if (scene.id === 5) drawScene5Step3Desktop(ctx, viewport, p, emblem);
  else if (scene.id === 6) drawScene6Step4Desktop(ctx, viewport, p, emblem);
  else if (scene.id === 7) drawScene7ReceiptToAdmin(ctx, viewport, p, emblem);
  else if (scene.id === 8) drawScene8AdminMemberActivationLogin(ctx, viewport, p, emblem);
  else drawScene9InstallMemberApp(ctx, viewport, p, emblem);

  ctx.restore();
  drawBottomSubtitleDock(ctx, TUTORIAL_WIDTH, TUTORIAL_HEIGHT, scene, p);
}

/**
 * Fetches & decodes real Moroccan Darija voiceover WAV clips and records a full
 * 1280×720 HD WebM video WITH the real audio track muxed in!
 */
export async function exportDarijaDesktopVideoWithAudio(
  emblem: HTMLImageElement | null,
  audioBuffers: Array<AudioBuffer | null>,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback to system Arabic font
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = TUTORIAL_WIDTH;
  canvas.height = TUTORIAL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
    throw new Error('MediaRecorder unsupported');
  }

  const stream = canvas.captureStream(30);

  // Mix real Gemini TTS voiceover WAV audio track into the WebM stream if available
  const hasAnyAudio = audioBuffers.some(Boolean);
  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  if (hasAnyAudio && typeof AudioContext !== 'undefined') {
    audioCtx = new AudioContext();
    audioDest = audioCtx.createMediaStreamDestination();
    for (const track of audioDest.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
  }

  const mimeTypes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const recorder = new MediaRecorder(
    stream,
    mimeType ? { mimeType, videoBitsPerSecond: 3_000_000 } : { videoBitsPerSecond: 3_000_000 }
  );

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  const donePromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
    recorder.onerror = () => reject(new Error('Recording failed'));
  });

  // Compute exact scene durations from real decoded WAV durations (with gentle +0.4s pause)
  const durations = DARIJA_TUTORIAL_SCENES.map((s, i) => {
    const ab = audioBuffers[i];
    return ab ? Math.max(4, ab.duration + 0.45) : s.defaultDurationSec;
  });
  const totalSec = durations.reduce((a, b) => a + b, 0);

  renderDarijaDesktopSceneFrame(ctx, 0, 0, emblem);
  recorder.start(250);

  let elapsedSec = 0;
  for (let i = 0; i < DARIJA_TUTORIAL_SCENES.length; i++) {
    const sceneDur = durations[i];
    const ab = audioBuffers[i];
    let source: AudioBufferSourceNode | null = null;
    if (audioCtx && audioDest && ab) {
      source = audioCtx.createBufferSource();
      source.buffer = ab;
      source.connect(audioDest);
      source.start();
    }

    const startWall = performance.now();
    await new Promise<void>((resolve, reject) => {
      let rafId = 0;
      const tick = () => {
        if (signal?.aborted) {
          cancelAnimationFrame(rafId);
          try { source?.stop(); } catch { /* noop */ }
          if (recorder.state !== 'inactive') recorder.stop();
          reject(new Error('Export cancelled'));
          return;
        }
        const localSec = (performance.now() - startWall) / 1000;
        const p = Math.min(1, localSec / sceneDur);
        renderDarijaDesktopSceneFrame(ctx, i, p, emblem);
        onProgress(Math.min(99, Math.round(((elapsedSec + Math.min(localSec, sceneDur)) / totalSec) * 100)));
        if (localSec >= sceneDur) {
          resolve();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    });
    elapsedSec += sceneDur;
  }

  onProgress(100);
  if (recorder.state !== 'inactive') recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  if (audioCtx) {
    void audioCtx.close().catch(() => {});
  }
  return donePromise;
}

export function formatTutorialTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
