import type { ApplicationStatus, Language } from '../types/scout';

export type ScoutDocumentId =
  | 'digital_commitment'
  | 'personal_commitment'
  | 'parental_consent'
  | 'handwritten_application'
  | 'membership_dossier';

export interface ScoutDocumentTemplate {
  id: ScoutDocumentId;
  fileNameBase: string;
  badgeAr: string;
  badgeFr: string;
  titleAr: string;
  titleFr: string;
  subtitleAr: string;
  subtitleFr: string;
  descriptionAr: string;
  descriptionFr: string;
  docHeaderAr: string;
  docHeaderFr: string;
  paragraphsAr: string[];
  paragraphsFr: string[];
  signaturesAr: [string, string];
  signaturesFr: [string, string];
}

export const SCOUT_EMBLEM_SRC = '/assets/aistudio/FB_IMG_1797361474976_bc69b174.jpg';

export const SCOUT_DOCUMENT_TEMPLATES: ScoutDocumentTemplate[] = [
  {
    id: 'personal_commitment',
    fileNameBase: 'التزام_شخصي_بالقانون_الداخلي_OSN',
    badgeAr: 'جاهزة للتحميل',
    badgeFr: 'Prêt au téléchargement',
    titleAr: 'التزام شخصي بالقانون الداخلي للمنظمة',
    titleFr: 'Engagement personnel au règlement intérieur',
    subtitleAr: 'وثيقة رسمية تُوقّع من طرف المنخرط(ة)',
    subtitleFr: 'Document officiel à signer par le candidat',
    descriptionAr:
      'نموذج التزام رسمي باحترام القانون الداخلي لمنظمة الكشاف الوطني ومبادئ الحركة الكشفية وأنظمة المخيمات.',
    descriptionFr:
      'Modèle officiel d’engagement à respecter le règlement intérieur et les principes du scoutisme national.',
    docHeaderAr: 'التزام شخصي باحترام القانون الداخلي للمنظمة',
    docHeaderFr: 'ENGAGEMENT PERSONNEL AU RÈGLEMENT INTÉRIEUR',
    paragraphsAr: [
      'أنا الموقع(ة) أسفله: ................................................................................',
      'المزداد(ة) بتاريخ: ............................. الساكن(ة) بـ: ...................................',
      'رقم البطاقة الوطنية / المرجع: ...................................................................',
      'بصفتي منخرطاً(ة) بصفوف منظمة الكشاف الوطني — مندوبية جمعة سحيم، ألتزم التزاماً تاماً بما يلي:',
      '1. احترام القانون الداخلي للمنظمة والانضباط لتوجيهات القيادة المحلية والأطر التربوية.',
      '2. التحلي بالأخلاق الكشفية والعمل التطوعي وروح التضامن والعمل الجماعي داخل الفوج.',
      '3. المواظبة على الأنشطة الأسبوعية والخرجات التربوية والمخيمات واحترام مواعيدها.',
      '4. المحافظة على ممتلكات وتجهيزات المندوبية وفضاءات دار الشباب جمعة سحيم.',
      'وقد حررت هذا الالتزام عن طواعية وبكامل قناعتي للعمل به عند الاقتضاء.',
    ],
    paragraphsFr: [
      'Je soussigné(e) : .....................................................................................',
      'Né(e) le : ............................. Résidant à : ...........................................',
      'CIN / Référence dossier : ...........................................................................',
      'En qualité de membre à l’Organisation Scout National — Délégation Jemaat Shaim, je m’engage à :',
      '1. Respecter le règlement intérieur de l’organisation et les directives de l’encadrement.',
      '2. Incarner les valeurs scoutes de discipline, solidarité, civisme et service communautaire.',
      '3. Participer avec assiduité aux réunions hebdomadaires, sorties et camps éducatifs.',
      '4. Préserver le matériel de la délégation et les espaces d’accueil de Dar Chabab Jemaat Shaim.',
      'Fait en toute conscience pour servir et valoir ce que de droit.',
    ],
    signaturesAr: ['إمضاء المنخرط(ة)', 'تأشيرة قيادة مندوبية جمعة سحيم'],
    signaturesFr: ['Signature du membre', 'Visa de la Délégation Jemaat Shaim'],
  },
  {
    id: 'parental_consent',
    fileNameBase: 'الموافقة_الأبوية_للقاصرين_OSN',
    badgeAr: 'جاهزة للتحميل — للقاصرين',
    badgeFr: 'Prêt au téléchargement — Mineurs',
    titleAr: 'وثيقة الموافقة الأبوية بالنسبة للقاصرين',
    titleFr: 'Autorisation parentale pour les mineurs',
    subtitleAr: 'إلزامية للمنخرطين أقل من 18 سنة',
    subtitleFr: 'Obligatoire pour les candidats de moins de 18 ans',
    descriptionAr:
      'تصريح وموافقة رسمية يوقّعها الأب أو الأم أو الولي القانوني للسماح للقاصر بالانخراط والمشاركة في الأنشطة والمخيمات.',
    descriptionFr:
      'Autorisation signée par le père, la mère ou le tuteur légal pour l’adhésion et la participation aux activités.',
    docHeaderAr: 'وثيقة الموافقة الأبوية لانخراط قاصر',
    docHeaderFr: 'AUTORISATION PARENTALE POUR CANDIDAT MINEUR',
    paragraphsAr: [
      'أنا الموقع(ة) أسفله (الأب / الأم / الولي الشرعي): ...................................................',
      'الحامل(ة) لبطاقة التعريف الوطنية رقم: ......................... الهاتف: ............................',
      'بصفتي ولي أمر الطفل(ة) / اليافع(ة): ...............................................................',
      'المزداد(ة) بتاريخ: ............................. بمدينة: ............................................',
      'أصرح بموافقتي الكاملة وغير المشروطة على انخراط ابني / ابنتي في منظمة الكشاف الوطني — مندوبية جمعة سحيم.',
      'كما أوافق على مشاركته(ا) في جميع الأنشطة التربوية والخرجات الاستكشافية والمخيمات الكشفية المؤطرة من طرف المندوبية.',
      'وأصرح أن حالته(ا) الصحية تسمح بمزاولة الأنشطة الكشفية مع التزامي بإبلاغ القيادة بأي ملاحظة صحية خاصة.',
      'حُرّر بجمعة سحيم بتاريخ: ........ / ........ / ............',
    ],
    paragraphsFr: [
      'Je soussigné(e) (Père / Mère / Tuteur légal) : .....................................................',
      'Titulaire de la CIN N° : ............................. Téléphone : ................................',
      'En qualité de responsable légal du mineur : .......................................................',
      'Né(e) le : ............................. À : .......................................................',
      'Autorise mon enfant à adhérer à l’Organisation Scout National — Délégation Jemaat Shaim.',
      'J’autorise également sa participation aux activités éducatives, sorties et camps encadrés par la délégation.',
      'Je certifie que son état de santé est compatible avec les activités scoutes et m’engage à signaler tout suivi médical.',
      'Fait à Jemaat Shaim, le : ........ / ........ / ............',
    ],
    signaturesAr: ['إمضاء الولي القانوني (مصادق عليه)', 'تأشيرة إدارة المندوبية'],
    signaturesFr: ['Signature du tuteur légal', 'Visa de la Délégation'],
  },
  {
    id: 'handwritten_application',
    fileNameBase: 'طلب_خطي_للانخراط_OSN',
    badgeAr: 'جاهزة للتحميل',
    badgeFr: 'Prêt au téléchargement',
    titleAr: 'نموذج طلب خطي للانخراط',
    titleFr: 'Modèle de demande écrite d’adhésion',
    subtitleAr: 'طلب رسمي موجه لقيادة مندوبية جمعة سحيم',
    subtitleFr: 'Demande officielle adressée à la délégation',
    descriptionAr:
      'نموذج جاهز لطلب الانخراط موجّه إلى قائد مندوبية جمعة سحيم لمنظمة الكشاف الوطني متضمن لبيانات المترشح.',
    descriptionFr:
      'Modèle prêt à remplir et signer adressé au commandement de la délégation OSN Jemaat Shaim.',
    docHeaderAr: 'طلب خطي للانخراط في منظمة الكشاف الوطني',
    docHeaderFr: 'DEMANDE ÉCRITE D’ADHÉSION À L’OSN',
    paragraphsAr: [
      'الاسم الكامل للمترشح(ة): ....................................... الهاتف: .........................',
      'تاريخ الازدياد: ............................ العنوان: ..............................................',
      'إلى السيد: قائد مندوبية جمعة سحيم لمنظمة الكشاف الوطني.',
      'الموضوع: طلب الانخراط في صفوف منظمة الكشاف الوطني للموسم الكشفي.',
      'سلام تام بوجود مولانا الإمام، وبعد:',
      'يشرفني أن أتقدم إلى سيادتكم بهذا الطلب قصد قبول انخراطي بأحد أفواج مندوبية جمعة سحيم لمنظمة الكشاف الوطني،',
      'وذلك لرغبتي الأكيدة في الاستفادة من برامج التربية الكشفية، وتنمية قدراتي القيادية، وخدمة مجتمعي ووطني.',
      'وأحيطكم علماً بأنني مستعد(ة) لاحترام القانون الداخلي للمنظمة وإتمام كافة وثائق ملف التسجيل المطلوبة.',
      'وفي انتظار جوابكم بالقبول، تقبلوا فائق عبارات التقدير والاحترام.   والسلام.',
    ],
    paragraphsFr: [
      'Nom complet du candidat : ....................................... Tél : ............................',
      'Date de naissance : ............................ Adresse : .........................................',
      'À Monsieur le Chef de Délégation Jemaat Shaim de l’Organisation Scout National.',
      'Objet : Demande d’adhésion au titre de la saison scoute.',
      'Monsieur le Chef de Délégation,',
      'J’ai l’honneur de solliciter votre bienveillance pour l’acceptation de mon adhésion au sein d’une troupe de la délégation Jemaat Shaim.',
      'Animé(e) par la volonté de m’épanouir à travers l’éducation scoute, l’aventure et l’engagement citoyen,',
      'je m’engage à respecter le règlement intérieur et à compléter l’ensemble du dossier administratif requis.',
      'Veuillez agréer l’expression de mes salutations scoutes les plus respectueuses.',
    ],
    signaturesAr: ['إمضاء صاحب(ة) الطلب', 'تاريخ الإيداع بمقر المندوبية'],
    signaturesFr: ['Signature du demandeur', 'Date de dépôt au siège'],
  },
  {
    id: 'membership_dossier',
    fileNameBase: 'وثائق_الانخراط_ومساطر_التسجيل_OSN',
    badgeAr: 'جاهزة للتحميل — الملف الكامل',
    badgeFr: 'Prêt au téléchargement — Dossier complet',
    titleAr: 'وثائق الانخراط ومسطرة التسجيل',
    titleFr: 'Dossier d’adhésion et procédures d’inscription',
    subtitleAr: 'الدليل الكامل للوثائق الإدارية المطلوبة',
    subtitleFr: 'Liste complète des pièces administratives requises',
    descriptionAr:
      'لائحة وثائق الانخراط الرسمية ومراحل إيداع الملف بمقر المندوبية بدار الشباب جمعة سحيم جاهزة للتحميل والطباعة.',
    descriptionFr:
      'Fiche récapitulative des documents exigés et étapes de validation à Dar Chabab Jemaat Shaim.',
    docHeaderAr: 'لائحة وثائق الانخراط ومساطر التسجيل',
    docHeaderFr: 'LISTE DES PIÈCES ET PROCÉDURES D’INSCRIPTION',
    paragraphsAr: [
      'الوثائق الإدارية المطلوبة لإتمام ملف الانخراط بمندوبية جمعة سحيم:',
      '• طلب خطي للانخراط موقّع وموجه لقائد المندوبية (متوفر للتحميل).',
      '• التزام شخصي باحترام القانون الداخلي لمنظمة الكشاف الوطني (متوفر للتحميل أو كوثيقة رقمية).',
      '• وثيقة الموافقة الأبوية موقّعة ومصادق عليها بالنسبة للقاصرين أقل من 18 سنة (متوفرة للتحميل).',
      '• نسخة من البطاقة الوطنية للتعريف أو نسخة من عقد الازدياد بالنسبة للقاصرين.',
      '• صورتان شمسيتان حديثتان للمترشح(ة) بمقاس صورة الهوية.',
      '• شهادة طبية تثبت القدرة البدنية على ممارسة الأنشطة الكشفية والرياضية.',
      '• وصل إيداع الاستمارة الإلكترونية الحامل لرمز التتبع (OSN-JS).',
      'مقر الإيداع: دار الشباب جمعة سحيم، إقليم آسفي — جهة مراكش آسفي.',
    ],
    paragraphsFr: [
      'Pièces administratives requises pour finaliser le dossier d’adhésion :',
      '• Demande écrite d’adhésion adressée au chef de délégation (disponible au téléchargement).',
      '• Engagement personnel au règlement intérieur (téléchargeable ou généré en version numérique).',
      '• Autorisation parentale légalisée pour les candidats mineurs de moins de 18 ans.',
      '• Photocopie de la CIN ou extrait d’acte de naissance pour les mineurs.',
      '• Deux (2) photos d’identité récentes du candidat.',
      '• Certificat médical d’aptitude physique aux activités scoutes.',
      '• Récépissé d’inscription en ligne portant le code de suivi (OSN-JS).',
      'Lieu de dépôt : Dar Chabab Jemaat Shaim, Province de Safi.',
    ],
    signaturesAr: ['إدارة مندوبية جمعة سحيم', 'دار الشباب جمعة سحيم — إقليم آسفي'],
    signaturesFr: ['Administration Délégation Jemaat Shaim', 'Dar Chabab Jemaat Shaim — Safi'],
  },
];

export const ENROLLMENT_DOCUMENTS_CHECKLIST = [
  {
    id: 'doc-1',
    ar: 'التزام شخصي بالقانون الداخلي للمنظمة',
    fr: 'Engagement personnel au règlement intérieur',
  },
  {
    id: 'doc-2',
    ar: 'الموافقة الأبوية بالنسبة للقاصرين (-18 سنة)',
    fr: 'Autorisation parentale pour les mineurs (-18 ans)',
  },
  {
    id: 'doc-3',
    ar: 'طلب خطي للانخراط موقّع',
    fr: 'Demande écrite d’adhésion signée',
  },
  {
    id: 'doc-4',
    ar: 'نسخة عقد الازدياد أو البطاقة الوطنية + صورتان شمسيتان + شهادة طبية',
    fr: 'Acte de naissance / CIN + 2 photos d’identité + certificat médical',
  },
];

export function buildDigitalCommitmentLines(
  lang: Language,
  seasonYear = '2026'
): string[] {
  const year = seasonYear.trim() || '2026';

  if (lang === 'fr') {
    return [
      'Je soussigné(e) : .....................................................................................',
      'Né(e) le : ............................. Ville : ........................... CIN / Réf : ...............',
      `Troupe / Branche : ...........................................  |  Saison scoute : ${year}`,
      'Déclare adhérer librement à l’Organisation Scout National — Délégation Jemaat Shaim et m’engage à :',
      '1. Respecter scrupuleusement le règlement intérieur de l’organisation et les lois scoutes.',
      '2. Honorer la discipline, la fraternité, l’esprit d’équipe et la protection de l’environnement.',
      '3. Participer activement aux activités, formations et camps sous l’encadrement des chefs.',
      '4. Préserver le matériel de la délégation ainsi que l’image honorable du mouvement scout.',
      `Document numérique officiel de l’Organisation Scout National — Saison ${year}.`,
    ];
  }

  return [
    'أنا الموقع(ة) أسفله: ................................................................................',
    'تاريخ الازدياد: ..........................  |  المدينة: ......................  |  ر.ب.و: ...............',
    `الفوج / المرحلة الكشفية: ...........................................  |  الموسم الكشفي: ${year}`,
    'أُعلن بمحض إرادتي انخراطي في منظمة الكشاف الوطني — مندوبية جمعة سحيم، وألتزم بما يلي:',
    '1. احترام القانون الداخلي للمنظمة والعمل بمبادئ الوعد والقانون الكشفي.',
    '2. التحلي بالانضباط والمسؤولية وروح الأخوة الكشفية وخدمة المجتمع والوطن.',
    '3. المواظبة على الأنشطة التربوية والتدريبية والمخيمات تحت إشراف القيادة والأطر.',
    '4. الحفاظ على تجهيزات المندوبية وممتلكات دار الشباب وتمثيل المنظمة بصورة مشرفة.',
    `وثيقة رقمية رسمية تضم شعار منظمة الكشاف الوطني ومضمون الالتزام — الموسم الكشفي ${year}.`,
  ];
}

export function sanitizeDownloadFilename(name: string, extension = 'png'): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
  const safeBase = cleaned || 'document_osn';
  return `${safeBase}.${extension}`;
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
  return lines.length > 0 ? lines : [text];
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderScoutDocumentCanvas(params: {
  title: string;
  subtitle: string;
  paragraphs: string[];
  signatures: [string, string];
  lang: Language;
  seasonYear?: string;
}): Promise<HTMLCanvasElement> {
  const { title, subtitle, paragraphs, signatures, lang, seasonYear = '2026' } = params;
  const isRtl = lang === 'ar';
  const width = 1240;
  const height = 1754;
  // Scale up to crisp ISO A4 (1754 × 2480 px ≈ 212 DPI)
  const scale = 1754 / 1240;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);

  // Crisp paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Outer official navy border & inner orange trim
  ctx.strokeStyle = '#073B70';
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  ctx.strokeStyle = '#F47721';
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, width - 104, height - 104);

  // Subtle top navy header band
  ctx.fillStyle = '#F7FAFD';
  ctx.fillRect(58, 58, width - 116, 268);

  // Load and draw official National Scout Emblem
  const emblem = await loadImageSafe(SCOUT_EMBLEM_SRC);
  const emblemRadius = 66;
  const emblemCx = width / 2;
  const emblemCy = 148;

  ctx.save();
  ctx.beginPath();
  ctx.arc(emblemCx, emblemCy, emblemRadius + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#073B70';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (emblem) {
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, emblemRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      emblem,
      emblemCx - emblemRadius,
      emblemCy - emblemRadius,
      emblemRadius * 2,
      emblemRadius * 2
    );
  }
  ctx.restore();

  // Organization masthead text under emblem
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#073B70';
  ctx.font = '700 28px "Cairo", "Tajawal", sans-serif';
  ctx.fillText(
    isRtl
      ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
      : 'Organisation Scout National — Délégation Jemaat Shaim',
    width / 2,
    256
  );

  ctx.fillStyle = '#C4550B';
  ctx.font = '600 21px "Tajawal", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isRtl
      ? `دار الشباب جمعة سحيم • إقليم آسفي • الموسم الكشفي ${seasonYear}`
      : `Dar Chabab Jemaat Shaim • Province de Safi • Saison ${seasonYear}`,
    width / 2,
    296
  );

  // Divider line
  ctx.strokeStyle = '#D7E0EC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 326);
  ctx.lineTo(width - 96, 326);
  ctx.stroke();

  // Document Title Banner
  ctx.fillStyle = '#073B70';
  ctx.fillRect(96, 356, width - 192, 92);
  ctx.fillStyle = '#F47721';
  ctx.fillRect(96, 444, width - 192, 5);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '800 34px "Cairo", "Tajawal", sans-serif';
  ctx.fillText(title, width / 2, 412);

  // Subtitle
  ctx.fillStyle = '#52657A';
  ctx.font = '600 22px "Tajawal", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, width / 2, 488);

  // Watermark Scout Emblem softly centered behind body
  if (emblem) {
    ctx.save();
    ctx.globalAlpha = 0.055;
    const wmSize = 460;
    ctx.drawImage(emblem, (width - wmSize) / 2, 640, wmSize, wmSize);
    ctx.restore();
  }

  // Body paragraphs (right-aligned for Arabic RTL, left-aligned for French LTR)
  const marginX = 112;
  const maxTextWidth = width - marginX * 2;
  let cursorY = 556;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  const anchorX = isRtl ? width - marginX : marginX;

  for (const para of paragraphs) {
    const isHighlight = /^\d+\.|^•/.test(para.trim());
    ctx.fillStyle = isHighlight ? '#073B70' : '#1E293B';
    ctx.font = isHighlight
      ? '600 24px "Cairo", "Tajawal", sans-serif'
      : '500 24px "Tajawal", "Plus Jakarta Sans", sans-serif';

    const wrapped = wrapTextLines(ctx, para, maxTextWidth);
    for (const line of wrapped) {
      if (cursorY > height - 350) break;
      ctx.fillText(line, anchorX, cursorY);
      cursorY += 44;
    }
    cursorY += 18;
  }

  // Bottom Signature Boxes
  const boxY = height - 295;
  const boxWidth = 470;
  const boxHeight = 160;
  const leftBoxX = 104;
  const rightBoxX = width - 104 - boxWidth;

  const boxSpecs = [
    { x: isRtl ? rightBoxX : leftBoxX, label: signatures[0] },
    { x: isRtl ? leftBoxX : rightBoxX, label: signatures[1] },
  ];

  for (const box of boxSpecs) {
    ctx.fillStyle = '#FAFBFD';
    ctx.fillRect(box.x, boxY, boxWidth, boxHeight);
    ctx.strokeStyle = '#B8C7D9';
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x, boxY, boxWidth, boxHeight);

    ctx.fillStyle = '#073B70';
    ctx.textAlign = 'center';
    ctx.font = '700 22px "Cairo", "Tajawal", sans-serif';
    ctx.fillText(box.label, box.x + boxWidth / 2, boxY + 42);
  }

  // Divider rule above footer
  ctx.strokeStyle = '#D7E0EC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(96, height - 106);
  ctx.lineTo(width - 96, height - 106);
  ctx.stroke();

  // Footer note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#52657A';
  ctx.font = '600 18px "Tajawal", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isRtl
      ? `منظمة الكشاف الوطني — مندوبية جمعة سحيم · دار الشباب جمعة سحيم، إقليم آسفي (${seasonYear})`
      : `Organisation Scout National — Délégation Jemaat Shaim · Province de Safi (${seasonYear})`,
    width / 2,
    height - 72
  );

  return canvas;
}

export async function renderScoutDocumentPngDataUrl(params: {
  title: string;
  subtitle: string;
  paragraphs: string[];
  signatures: [string, string];
  lang: Language;
  seasonYear?: string;
}): Promise<string> {
  const canvas = await renderScoutDocumentCanvas(params);
  return canvas.toDataURL('image/png', 1.0);
}

export function triggerFileDownload(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export interface ElectronicFormData {
  trackingCode: string;
  fullName: string;
  birthDate?: string;
  troop: string;
  stageLabel: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  city?: string;
  address?: string;
  educationLevel?: string;
  schoolName?: string;
  guardianName?: string;
  guardianPhone?: string;
  talent?: string;
  previousOrganization?: string;
  nationalId?: string;
  statusLabel: string;
  status: ApplicationStatus;
  submittedDateText: string;
  seasonYear?: string;
  adminNote?: string;
  photoDataUrl?: string | null;
  qrDataUrl?: string;
}

export interface ElectronicFormField {
  label: string;
  value: string;
  ltr?: boolean;
  fullWidth?: boolean;
}

export interface ElectronicFormSectionSpec {
  title: string;
  fields: ElectronicFormField[];
}

export function buildElectronicFormSections(
  data: ElectronicFormData,
  lang: Language
): ElectronicFormSectionSpec[] {
  const isAr = lang === 'ar';
  const none = isAr ? 'غير محدد' : 'Non renseigné';

  return [
    {
      title: isAr ? 'أولاً: الهوية والانتماء الكشفي' : '1. Identité et affiliation scoute',
      fields: [
        { label: isAr ? 'الاسم الكامل' : 'Nom complet', value: data.fullName.trim() || none },
        {
          label: isAr ? 'تاريخ الازدياد' : 'Date de naissance',
          value: data.birthDate?.trim() || none,
          ltr: true,
        },
        { label: isAr ? 'الفوج الكشفي' : 'Groupe scout', value: data.troop.trim() || none },
        { label: isAr ? 'المرحلة الكشفية' : 'Branche scoute', value: data.stageLabel.trim() || none },
        { label: isAr ? 'رمز التتبع' : 'Code de suivi', value: data.trackingCode, ltr: true },
        {
          label: isAr ? 'تاريخ الإيداع' : 'Date de dépôt',
          value: data.submittedDateText,
          ltr: true,
        },
      ],
    },
    {
      title: isAr ? 'ثانياً: معلومات التواصل ومقر السكن' : '2. Coordonnées et résidence',
      fields: [
        { label: isAr ? 'رقم الهاتف' : 'Téléphone', value: data.phone?.trim() || none, ltr: true },
        { label: isAr ? 'رقم الواتساب' : 'WhatsApp', value: data.whatsapp?.trim() || none, ltr: true },
        {
          label: isAr ? 'البريد الإلكتروني' : 'Adresse e-mail',
          value: data.email?.trim() || none,
          ltr: true,
        },
        {
          label: isAr ? 'المدينة / النواحي' : 'Ville / Localité',
          value: data.city?.trim() || none,
        },
        {
          label: isAr ? 'العنوان / الدوار أو الحي' : 'Adresse complète',
          value: data.address?.trim() || none,
          fullWidth: true,
        },
      ],
    },
    {
      title: isAr ? 'ثالثاً: المسار الدراسي وبيانات ولي الأمر والمواهب' : '3. Scolarité, tuteur et talents',
      fields: [
        {
          label: isAr ? 'المستوى الدراسي' : 'Niveau scolaire',
          value: data.educationLevel?.trim() || none,
        },
        {
          label: isAr ? 'المؤسسة التعليمية' : 'Établissement scolaire',
          value: data.schoolName?.trim() || none,
        },
        {
          label: isAr ? 'اسم ولي الأمر' : 'Nom du tuteur',
          value: data.guardianName?.trim() || none,
        },
        {
          label: isAr ? 'هاتف ولي الأمر' : 'Téléphone du tuteur',
          value: data.guardianPhone?.trim() || none,
          ltr: true,
        },
        {
          label: isAr ? 'الموهبة (إن وجدت)' : 'Talent / Compétence',
          value: data.talent?.trim() || none,
        },
        {
          label: isAr ? 'الجمعية/المنظمة السابقة' : 'Antécédent associatif',
          value: data.previousOrganization?.trim() || none,
        },
        {
          label: isAr ? 'رقم البطاقة الوطنية (CIN)' : 'N° de CIN',
          value: data.nationalId?.trim() || none,
          ltr: true,
        },
      ],
    },
  ];
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
): void {
  let out = text;
  if (ctx.measureText(out).width <= maxWidth) {
    ctx.fillText(out, x, y);
    return;
  }
  while (out.length > 3 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  ctx.fillText(`${out}...`, x, y);
}

export async function renderElectronicFormCanvas(
  data: ElectronicFormData,
  lang: Language
): Promise<HTMLCanvasElement> {
  const isRtl = lang === 'ar';
  const seasonYear = data.seasonYear?.trim() || '2026';
  const width = 1240;
  const height = 1754;
  // Scale up to crisp ISO A4 (1754 × 2480 px ≈ 212 DPI)
  const scale = 1754 / 1240;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);

  // White paper canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Double institutional border
  ctx.strokeStyle = '#073B70';
  ctx.lineWidth = 10;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  ctx.strokeStyle = '#F47721';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Top Navy Header Band
  const headerTop = 54;
  const headerHeight = 166;
  ctx.fillStyle = '#073B70';
  ctx.fillRect(54, headerTop, width - 108, headerHeight);
  ctx.fillStyle = '#F47721';
  ctx.fillRect(54, headerTop + headerHeight - 6, width - 108, 6);

  const [emblem, memberPhoto, qrImage] = await Promise.all([
    loadImageSafe(SCOUT_EMBLEM_SRC),
    data.photoDataUrl ? loadImageSafe(data.photoDataUrl) : Promise.resolve(null),
    data.qrDataUrl ? loadImageSafe(data.qrDataUrl) : Promise.resolve(null),
  ]);

  // Emblem inside header
  const emblemR = 52;
  const emblemCx = isRtl ? width - 134 : 134;
  const emblemCy = headerTop + 80;
  ctx.save();
  ctx.beginPath();
  ctx.arc(emblemCx, emblemCy, emblemR + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (emblem) {
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, emblemR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(emblem, emblemCx - emblemR, emblemCy - emblemR, emblemR * 2, emblemR * 2);
  }
  ctx.restore();

  // Header Organization Text
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  const orgTextX = isRtl ? emblemCx - emblemR - 26 : emblemCx + emblemR + 26;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px "Cairo", "Tajawal", sans-serif';
  ctx.fillText(
    isRtl
      ? 'منظمة الكشاف الوطني — مندوبية جمعة سحيم'
      : 'Organisation Scout National — Délégation Jemaat Shaim',
    orgTextX,
    headerTop + 72
  );
  ctx.fillStyle = '#FDBA74';
  ctx.font = '600 20px "Tajawal", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isRtl
      ? `دار الشباب جمعة سحيم • إقليم آسفي • الموسم الكشفي ${seasonYear}`
      : `Dar Chabab Jemaat Shaim • Province de Safi • Saison ${seasonYear}`,
    orgTextX,
    headerTop + 114
  );

  // Status badge on opposite corner of header
  const statusBg =
    data.status === 'approved'
      ? '#059669'
      : data.status === 'rejected'
      ? '#DC2626'
      : data.status === 'under_review'
      ? '#1D4ED8'
      : '#F47721';
  const badgeW = 216;
  const badgeH = 44;
  const badgeX = isRtl ? 86 : width - 86 - badgeW;
  const badgeY = headerTop + 42;
  ctx.fillStyle = statusBg;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 20px "Cairo", "Tajawal", sans-serif';
  ctx.fillText(data.statusLabel, badgeX + badgeW / 2, badgeY + 29);

  // Tracking Code pill under status badge
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY + 54, badgeW, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.direction = 'ltr';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(data.trackingCode, badgeX + badgeW / 2, badgeY + 77);

  // Form Banner Title
  ctx.fillStyle = '#F3F7FC';
  ctx.fillRect(84, 240, width - 168, 72);
  ctx.strokeStyle = '#D3DFEE';
  ctx.lineWidth = 2;
  ctx.strokeRect(84, 240, width - 168, 72);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#073B70';
  ctx.font = '800 30px "Cairo", "Tajawal", sans-serif';
  ctx.fillText(
    isRtl ? 'الاستمارة الإلكترونية للانخراط الكشفي' : 'FORMULAIRE ÉLECTRONIQUE D’ADHÉSION SCOUTE',
    width / 2,
    286
  );

  // Subtle Watermark Emblem
  if (emblem) {
    ctx.save();
    ctx.globalAlpha = 0.045;
    const wmSize = 440;
    ctx.drawImage(emblem, (width - wmSize) / 2, 720, wmSize, wmSize);
    ctx.restore();
  }

  // Member Identity Highlight Card (Photo | Full Name | QR)
  const idY = 332;
  const idH = 192;
  ctx.fillStyle = '#FAFBFD';
  ctx.fillRect(84, idY, width - 168, idH);
  ctx.strokeStyle = '#CBD8E8';
  ctx.lineWidth = 2;
  ctx.strokeRect(84, idY, width - 168, idH);

  // Member 3:4 photo box
  const photoW = 122;
  const photoH = 160;
  const photoX = isRtl ? width - 104 - photoW : 104;
  const photoY = idY + 16;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(photoX, photoY, photoW, photoH);
  ctx.strokeStyle = '#9FB4CE';
  ctx.lineWidth = 2;
  ctx.strokeRect(photoX, photoY, photoW, photoH);

  if (memberPhoto) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX + 2, photoY + 2, photoW - 4, photoH - 4);
    ctx.clip();
    ctx.drawImage(memberPhoto, photoX + 2, photoY + 2, photoW - 4, photoH - 4);
    ctx.restore();
  } else {
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'center';
    ctx.font = '600 16px "Tajawal", sans-serif';
    ctx.fillText(isRtl ? 'صورة' : 'Photo', photoX + photoW / 2, photoY + 76);
    ctx.fillText(isRtl ? 'المنخرط' : '3×4', photoX + photoW / 2, photoY + 100);
  }

  // QR Box
  const qrSize = 136;
  const qrX = isRtl ? 104 : width - 104 - qrSize;
  const qrY = idY + 16;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX, qrY, qrSize, qrSize);
  ctx.strokeStyle = '#CBD8E8';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX, qrY, qrSize, qrSize);
  if (qrImage) {
    ctx.drawImage(qrImage, qrX + 6, qrY + 6, qrSize - 12, qrSize - 12);
  }
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';
  ctx.font = '600 14px "Tajawal", sans-serif';
  ctx.fillText(
    isRtl ? 'امسح للتحقق من الطلب' : 'Scanner pour vérifier',
    qrX + qrSize / 2,
    qrY + qrSize + 20
  );

  // Name & Core Summary in Center
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  const centerX = isRtl ? photoX - 28 : photoX + photoW + 28;
  const centerMaxW = width - 208 - photoW - qrSize - 56;
  ctx.fillStyle = '#C4550B';
  ctx.font = '700 18px "Tajawal", sans-serif';
  ctx.fillText(isRtl ? 'الاسم الكامل للمنخرط(ة)' : 'Nom complet du candidat', centerX, idY + 46);

  ctx.fillStyle = '#073B70';
  ctx.font = '800 32px "Cairo", "Tajawal", sans-serif';
  drawTruncatedText(ctx, data.fullName.trim() || '—', centerX, idY + 92, centerMaxW);

  ctx.fillStyle = '#1E293B';
  ctx.font = '700 20px "Cairo", "Tajawal", sans-serif';
  drawTruncatedText(ctx, `${data.troop}  •  ${data.stageLabel}`, centerX, idY + 134, centerMaxW);

  ctx.fillStyle = '#52657A';
  ctx.font = '600 18px "Tajawal", sans-serif';
  drawTruncatedText(
    ctx,
    isRtl
      ? `المدينة: ${data.city || 'جمعة سحيم'}   |   تاريخ التسجيل: ${data.submittedDateText}`
      : `Ville : ${data.city || 'Jemaat Shaim'}   |   Déposé le : ${data.submittedDateText}`,
    centerX,
    idY + 168,
    centerMaxW
  );

  // Render Structured Sections
  const sections = buildElectronicFormSections(data, lang);
  let curY = 544;
  const tableX = 84;
  const tableW = width - 168;
  const halfW = tableW / 2;
  const rowH = 54;

  for (const section of sections) {
    // Section Header Bar
    ctx.fillStyle = '#073B70';
    ctx.fillRect(tableX, curY, tableW, 38);
    ctx.fillStyle = '#FFFFFF';
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = isRtl ? 'right' : 'left';
    ctx.font = '700 20px "Cairo", "Tajawal", sans-serif';
    ctx.fillText(section.title, isRtl ? tableX + tableW - 18 : tableX + 18, curY + 26);
    curY += 38;

    // Pair fields into rows (or render fullWidth row)
    let idx = 0;
    while (idx < section.fields.length) {
      const f1 = section.fields[idx];
      if (f1.fullWidth) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(tableX, curY, tableW, rowH);
        ctx.strokeStyle = '#D5E0EE';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tableX, curY, tableW, rowH);

        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = isRtl ? 'right' : 'left';
        const tx = isRtl ? tableX + tableW - 16 : tableX + 16;
        ctx.fillStyle = '#64748B';
        ctx.font = '600 15px "Tajawal", sans-serif';
        ctx.fillText(f1.label, tx, curY + 21);

        ctx.fillStyle = '#0F172A';
        ctx.font = '700 18px "Cairo", "Tajawal", sans-serif';
        drawTruncatedText(ctx, f1.value, tx, curY + 45, tableW - 32);

        curY += rowH;
        idx += 1;
        continue;
      }

      const f2 = section.fields[idx + 1];
      const cells = [
        { field: f1, x: isRtl ? tableX + halfW : tableX },
        ...(f2 ? [{ field: f2, x: isRtl ? tableX : tableX + halfW }] : []),
      ];

      for (const cell of cells) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(cell.x, curY, halfW, rowH);
        ctx.strokeStyle = '#D5E0EE';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cell.x, curY, halfW, rowH);

        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = isRtl ? 'right' : 'left';
        const labelX = isRtl ? cell.x + halfW - 16 : cell.x + 16;
        ctx.fillStyle = '#64748B';
        ctx.font = '600 14.5px "Tajawal", sans-serif';
        ctx.fillText(cell.field.label, labelX, curY + 20);

        ctx.fillStyle = '#073B70';
        ctx.font = cell.field.ltr
          ? '700 17px "JetBrains Mono", "Cairo", sans-serif'
          : '700 18px "Cairo", "Tajawal", sans-serif';
        if (cell.field.ltr) {
          ctx.direction = 'ltr';
          ctx.textAlign = isRtl ? 'right' : 'left';
        }
        drawTruncatedText(ctx, cell.field.value, labelX, curY + 44, halfW - 32);
      }

      curY += rowH;
      idx += 2;
    }

    curY += 16;
  }

  // Optional Admin Note Box
  if (data.adminNote && data.adminNote.trim()) {
    ctx.fillStyle = '#FFF8F1';
    ctx.fillRect(tableX, curY, tableW, 66);
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 2;
    ctx.strokeRect(tableX, curY, tableW, 66);

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = isRtl ? 'right' : 'left';
    const noteX = isRtl ? tableX + tableW - 16 : tableX + 16;
    ctx.fillStyle = '#C4550B';
    ctx.font = '700 16px "Cairo", sans-serif';
    ctx.fillText(isRtl ? 'ملاحظة الإدارة:' : 'Note de l’administration :', noteX, curY + 24);
    ctx.fillStyle = '#1E293B';
    ctx.font = '600 17px "Tajawal", sans-serif';
    drawTruncatedText(ctx, data.adminNote.trim(), noteX, curY + 50, tableW - 32);
    curY += 80;
  }

  // Declaration Notice
  const declY = Math.max(curY + 4, 1270);
  ctx.fillStyle = '#F3F7FC';
  ctx.fillRect(tableX, declY, tableW, 82);
  ctx.strokeStyle = '#CBD8E8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(tableX, declY, tableW, 82);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  const declX = isRtl ? tableX + tableW - 18 : tableX + 18;
  ctx.fillStyle = '#073B70';
  ctx.font = '700 17px "Cairo", sans-serif';
  ctx.fillText(
    isRtl ? 'تصريح بالشرف والتزام:' : 'Déclaration sur l’honneur :',
    declX,
    declY + 28
  );
  ctx.fillStyle = '#334155';
  ctx.font = '500 17px "Tajawal", sans-serif';
  drawTruncatedText(
    ctx,
    isRtl
      ? 'يُصرّح صاحب(ة) الطلب بصحة المعطيات المذكورة أعلاه ويوافق على معالجتها من طرف مندوبية جمعة سحيم لأغراض الانخراط الكشفي.'
      : 'Le candidat atteste de l’exactitude des renseignements ci-dessus pour le traitement de son adhésion scoute.',
    declX,
    declY + 58,
    tableW - 36
  );

  // Signature Boxes
  const boxY = 1412;
  const boxWidth = 510;
  const boxHeight = 165;
  const leftBoxX = 84;
  const rightBoxX = width - 84 - boxWidth;

  const sigBoxes = isRtl
    ? [
        { x: rightBoxX, label: 'إمضاء المنخرط(ة) أو ولي الأمر' },
        { x: leftBoxX, label: 'تأشيرة وتوقيع قيادة مندوبية جمعة سحيم' },
      ]
    : [
        { x: leftBoxX, label: 'Signature du membre ou du tuteur' },
        { x: rightBoxX, label: 'Visa de la Délégation Jemaat Shaim' },
      ];

  for (const box of sigBoxes) {
    ctx.fillStyle = '#FAFBFD';
    ctx.fillRect(box.x, boxY, boxWidth, boxHeight);
    ctx.strokeStyle = '#B8C7D9';
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x, boxY, boxWidth, boxHeight);

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#073B70';
    ctx.font = '700 20px "Cairo", "Tajawal", sans-serif';
    ctx.fillText(box.label, box.x + boxWidth / 2, boxY + 38);
  }

  // Signature line inside each box
  for (const box of sigBoxes) {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(box.x + 80, boxY + 124);
    ctx.lineTo(box.x + boxWidth - 80, boxY + 124);
    ctx.stroke();
  }

  // Divider rule above footer
  ctx.strokeStyle = '#D7E0EC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, height - 106);
  ctx.lineTo(width - 84, height - 106);
  ctx.stroke();

  // Bottom Footer Line
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#52657A';
  ctx.font = '600 17px "Tajawal", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isRtl
      ? `منظمة الكشاف الوطني — مندوبية جمعة سحيم · دار الشباب جمعة سحيم، إقليم آسفي (${seasonYear})`
      : `Organisation Scout National — Délégation Jemaat Shaim · Province de Safi (${seasonYear})`,
    width / 2,
    height - 72
  );

  return canvas;
}

export async function renderElectronicFormPngDataUrl(
  data: ElectronicFormData,
  lang: Language
): Promise<string> {
  const canvas = await renderElectronicFormCanvas(data, lang);
  return canvas.toDataURL('image/png', 1.0);
}
