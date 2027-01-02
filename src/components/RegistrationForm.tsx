import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BuildingIcon,
  CalendarIcon,
  CameraIcon,
  CheckCircleIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  EyeIcon,
  FileTextIcon,
  GraduationCapIcon,
  HomeIcon,
  LockIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  RotateCcwIcon,
  SendIcon,
  ShieldCheckIcon,
  ShieldIcon,
  SolidDocumentIcon,
  SolidFilmIcon,
  SolidUserPlusIcon,
  SpinnerIcon,
  StarIcon,
  TentIcon,
  TrashIcon,
  UploadIcon,
  UserIcon,
  UsersIcon,
  WhatsAppIcon,
} from './ScoutIcons';
import { createPortal } from 'react-dom';
import { RegistrationDocumentsSection } from './RegistrationDocumentsSection';
import { RegistrationVideoTutorial } from './RegistrationVideoTutorial';
import { ScoutAlert } from './ScoutAlert';
import { ScoutCombobox, ScoutSelect } from './ScoutSelect';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getTranslations } from '../i18n/translations';
import { submitRegistration } from '../services/scoutService';
import {
  EDUCATION_LEVEL_GROUPS,
  SAFI_LOCALITY_GROUPS,
  SCOUT_BRANCHES,
  SCOUT_STAGES,
  SCOUT_TALENT_GROUPS,
  SCOUT_TROOPS,
  type Gender,
  type Language,
  type RegistrationDocumentItem,
  type ScoutStage,
  type SelectOptionItem,
  type TrackingStatusRecord,
} from '../types/scout';
import {
  compressDataUrlToThumbnail,
  compressImageToThumbnail,
  cropPhotoToPortrait,
} from '../utils/portalHelpers';
import {
  isSafeDocumentDataUrl,
  normalizePhoneInput,
  validateDocumentFile,
  validatePhotoFile,
  validateRegistrationInput,
  type ValidationErrors,
} from '../utils/validation';
import { ReceiptCard } from './ReceiptCard';

interface RegistrationFormProps {
  lang: Language;
  initialTroop?: string;
  seasonYear?: string;
  onSuccessTrack: (code: string) => void;
}

type StepId = 1 | 2 | 3 | 4;

interface DraftPayload {
  fullName: string;
  birthDate: string;
  gender: Gender;
  branch: string;
  troop: string;
  stage: ScoutStage | '';
  patrol: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  address: string;
  educationLevel: string;
  schoolName: string;
  guardianName: string;
  guardianPhone: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  talent?: string;
  previousOrganization?: string;
  nationalId?: string;
  photoThumb?: string;
}

const DRAFT_STORAGE_KEY = 'osn_js_registration_draft_v2';

const STEP_FIELDS: Record<Exclude<StepId, 4>, (keyof ValidationErrors)[]> = {
  1: ['fullName', 'birthDate', 'gender', 'troop', 'stage'],
  2: ['phone', 'whatsapp', 'email', 'city', 'educationLevel', 'guardianPhone', 'emergencyContactPhone'],
  3: [],
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getAgeFromBirthDate(birthDate: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  if (age < 3 || age > 100) return null;
  return age;
}

function suggestStageFromAge(age: number): ScoutStage {
  if (age < 8) return 'baraem';
  if (age < 12) return 'ashbal';
  if (age < 15) return 'kashaf';
  if (age < 18) return 'motaqadem';
  if (age < 25) return 'jawwala';
  return 'qada';
}

function loadDraftFromStorage(): Partial<DraftPayload> | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<DraftPayload>) : null;
  } catch {
    return null;
  }
}

export function RegistrationForm({
  lang,
  initialTroop = '',
  seasonYear = '2026',
  onSuccessTrack,
}: RegistrationFormProps) {
  const t = getTranslations(lang);
  const isRtl = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panelTopRef = useRef<HTMLDivElement | null>(null);
  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const savedDraft = useMemo(() => loadDraftFromStorage(), []);

  const cinDocInputRef = useRef<HTMLInputElement | null>(null);
  const adminDocInputRef = useRef<HTMLInputElement | null>(null);

  const [activeStep, setActiveStep] = useState<StepId>(1);
  const [acceptedRules, setAcceptedRules] = useState(false);
  const [acceptedDataProcessing, setAcceptedDataProcessing] = useState(false);
  const [confirmedAccuracy, setConfirmedAccuracy] = useState(false);

  const [fullName, setFullName] = useState(savedDraft?.fullName ?? '');
  const [birthDate, setBirthDate] = useState(savedDraft?.birthDate ?? '');
  const [gender, setGender] = useState<Gender>(savedDraft?.gender === 'female' ? 'female' : 'male');
  const [branch, setBranch] = useState(savedDraft?.branch || SCOUT_BRANCHES[0].ar);
  const [troop, setTroop] = useState(initialTroop || savedDraft?.troop || '');
  const [stage, setStage] = useState<ScoutStage | ''>(savedDraft?.stage ?? '');
  const [patrol, setPatrol] = useState(savedDraft?.patrol ?? '');
  const [phone, setPhone] = useState(savedDraft?.phone ?? '');
  const [whatsapp, setWhatsapp] = useState(savedDraft?.whatsapp ?? '');
  const [email, setEmail] = useState(savedDraft?.email ?? '');
  const [city, setCity] = useState(savedDraft?.city || 'جمعة سحيم');
  const [address, setAddress] = useState(savedDraft?.address ?? '');
  const [educationLevel, setEducationLevel] = useState(savedDraft?.educationLevel ?? '');
  const [schoolName, setSchoolName] = useState(savedDraft?.schoolName ?? '');
  const [guardianName, setGuardianName] = useState(savedDraft?.guardianName ?? '');
  const [guardianPhone, setGuardianPhone] = useState(savedDraft?.guardianPhone ?? '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    savedDraft?.emergencyContactName ?? ''
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    savedDraft?.emergencyContactPhone ?? ''
  );
  const [talent, setTalent] = useState(savedDraft?.talent ?? '');
  const [previousOrganization, setPreviousOrganization] = useState(
    savedDraft?.previousOrganization ?? ''
  );
  const [nationalId, setNationalId] = useState(savedDraft?.nationalId ?? '');
  const [photoPreview, setPhotoPreview] = useState<string | null>(savedDraft?.photoThumb ?? null);
  const [photoThumb, setPhotoThumb] = useState<string | undefined>(savedDraft?.photoThumb);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Uploaded documents (not persisted in localStorage to avoid quota overflow)
  const [nationalIdDoc, setNationalIdDoc] = useState<RegistrationDocumentItem | null>(null);
  const [adminDocuments, setAdminDocuments] = useState<RegistrationDocumentItem[]>([]);
  const [docError, setDocError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    name: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [declarationError, setDeclarationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<(TrackingStatusRecord & { generatedUsername?: string }) | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [draftNotice, setDraftNotice] = useState<boolean>(
    Boolean(
      savedDraft?.fullName ||
        savedDraft?.birthDate ||
        savedDraft?.phone ||
        savedDraft?.email ||
        savedDraft?.educationLevel ||
        savedDraft?.talent
    )
  );

  useEffect(() => {
    if (initialTroop) {
      setTroop(initialTroop);
    }
  }, [initialTroop]);

  const hasEnteredAnyData = Boolean(
    fullName.trim() ||
      birthDate ||
      troop ||
      stage ||
      patrol.trim() ||
      phone.trim() ||
      whatsapp.trim() ||
      email.trim() ||
      address.trim() ||
      educationLevel.trim() ||
      schoolName.trim() ||
      guardianName.trim() ||
      guardianPhone.trim() ||
      emergencyContactName.trim() ||
      emergencyContactPhone.trim() ||
      talent.trim() ||
      previousOrganization.trim() ||
      nationalId.trim() ||
      photoThumb
  );

  // Silently persist text draft + thumbnail to localStorage
  useEffect(() => {
    if (receipt) return;
    if (!hasEnteredAnyData) return;
    try {
      const draft: DraftPayload = {
        fullName,
        birthDate,
        gender,
        branch,
        troop,
        stage,
        patrol,
        phone,
        whatsapp,
        email,
        city,
        address,
        educationLevel,
        schoolName,
        guardianName,
        guardianPhone,
        emergencyContactName,
        emergencyContactPhone,
        talent,
        previousOrganization,
        nationalId,
        photoThumb,
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore quota or privacy-mode storage errors
    }
  }, [
    fullName,
    birthDate,
    gender,
    branch,
    troop,
    stage,
    patrol,
    phone,
    whatsapp,
    email,
    city,
    address,
    educationLevel,
    schoolName,
    guardianName,
    guardianPhone,
    emergencyContactName,
    emergencyContactPhone,
    talent,
    previousOrganization,
    nationalId,
    photoThumb,
    hasEnteredAnyData,
    receipt,
  ]);

  const calculatedAge = useMemo(() => getAgeFromBirthDate(birthDate), [birthDate]);
  const suggestedStage = useMemo(() => {
    if (calculatedAge === null) return null;
    const id = suggestStageFromAge(calculatedAge);
    return SCOUT_STAGES.find((s) => s.id === id) || null;
  }, [calculatedAge]);

  const troopOptions = useMemo<SelectOptionItem[]>(
    () =>
      SCOUT_TROOPS.map((item) => ({
        value: lang === 'ar' ? item.ar : item.fr,
        label: lang === 'ar' ? item.ar : item.fr,
        meta:
          lang === 'ar'
            ? `${item.zoneAr} • ${item.scheduleAr}`
            : `${item.zoneFr} • ${item.scheduleFr}`,
      })),
    [lang]
  );

  const stageOptions = useMemo<SelectOptionItem[]>(
    () =>
      SCOUT_STAGES.map((st) => ({
        value: st.id,
        label: lang === 'ar' ? st.ar : st.fr,
        meta: lang === 'ar' ? st.ageAr : st.ageFr,
        badge:
          suggestedStage?.id === st.id
            ? lang === 'ar'
              ? 'مقترحة لعمرك'
              : 'Recommandée'
            : undefined,
      })),
    [lang, suggestedStage]
  );

  const safiCityOptions = useMemo<SelectOptionItem[]>(
    () =>
      SAFI_LOCALITY_GROUPS.flatMap((group) =>
        group.items.map((item) => ({
          value: lang === 'ar' ? item.ar : item.fr,
          label: lang === 'ar' ? item.ar : item.fr,
          meta: lang === 'ar' ? item.metaAr : item.metaFr,
          group: lang === 'ar' ? group.groupAr : group.groupFr,
        }))
      ),
    [lang]
  );

  const talentOptions = useMemo<SelectOptionItem[]>(
    () =>
      SCOUT_TALENT_GROUPS.flatMap((group) =>
        group.items.map((item) => ({
          value: lang === 'ar' ? item.ar : item.fr,
          label: lang === 'ar' ? item.ar : item.fr,
          group: lang === 'ar' ? group.groupAr : group.groupFr,
        }))
      ),
    [lang]
  );

  const educationSelectOptions = useMemo<SelectOptionItem[]>(
    () =>
      EDUCATION_LEVEL_GROUPS.flatMap((group) =>
        group.items.map((item) => ({
          value: lang === 'ar' ? item.ar : item.fr,
          label: lang === 'ar' ? item.ar : item.fr,
          group: lang === 'ar' ? group.groupAr : group.groupFr,
        }))
      ),
    [lang]
  );

  const selectedStageMeta = useMemo(
    () => SCOUT_STAGES.find((s) => s.id === stage) || null,
    [stage]
  );

  const selectedStageLabel = useMemo(() => {
    if (!selectedStageMeta) return '';
    return lang === 'ar'
      ? `${selectedStageMeta.ar} (${selectedStageMeta.ageAr})`
      : `${selectedStageMeta.fr} (${selectedStageMeta.ageFr})`;
  }, [selectedStageMeta, lang]);

  const branchOptions = useMemo<SelectOptionItem[]>(
    () =>
      SCOUT_BRANCHES.map((b) => ({
        value: b.ar,
        label: lang === 'ar' ? b.ar : b.fr,
      })),
    [lang]
  );

  // Individual required field checks for live visual checkmarks & progress tracking
  const fieldValid = {
    fullName: fullName.trim().length >= 3 && fullName.trim().length <= 100,
    birthDate: Boolean(birthDate) && birthDate <= todayIso && birthDate >= '1930-01-01',
    troop: Boolean(troop),
    stage: Boolean(stage),
    phone: /^[+\d][\d\s-]{7,20}$/.test(phone.trim()),
    email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()),
    city: city.trim().length >= 2,
  };

  const allConsentsAccepted = acceptedRules && acceptedDataProcessing && confirmedAccuracy;
  const attachedDocsCount =
    (photoPreview ? 1 : 0) + (nationalIdDoc ? 1 : 0) + adminDocuments.length;

  const step1Done = [fieldValid.fullName, fieldValid.birthDate, fieldValid.troop, fieldValid.stage];
  const step2Done = [fieldValid.phone, fieldValid.email, fieldValid.city];
  const step3Done = [Boolean(photoPreview || nationalIdDoc || adminDocuments.length)];

  const allRequiredChecks = [...step1Done, ...step2Done];
  const completedCount = allRequiredChecks.filter(Boolean).length;
  const totalRequired = allRequiredChecks.length;
  const missingCount = totalRequired - completedCount;
  const progressPct = Math.round((completedCount / totalRequired) * 100);

  const steps: {
    id: StepId;
    num: string;
    title: string;
    shortTitle: string;
    desc: string;
    done: number;
    total: number;
    icon: typeof UserIcon;
  }[] = [
    {
      id: 1,
      num: '01',
      title: lang === 'ar' ? 'الهوية والانتماء الكشفي' : 'Identité & Affiliation',
      shortTitle: lang === 'ar' ? 'الهوية' : 'Identité',
      desc: lang === 'ar' ? 'الاسم، الجنس، الفرع، الفوج والصورة' : 'Nom, genre, branche et photo',
      done: step1Done.filter(Boolean).length,
      total: step1Done.length,
      icon: UserIcon,
    },
    {
      id: 2,
      num: '02',
      title: lang === 'ar' ? 'المعلومات الشخصية والتواصل' : 'Contact & Urgence',
      shortTitle: lang === 'ar' ? 'التواصل' : 'Contact',
      desc: lang === 'ar' ? 'الهاتف، البريد، العنوان والطوارئ' : 'Tél, e-mail, adresse et urgence',
      done: step2Done.filter(Boolean).length,
      total: step2Done.length,
      icon: PhoneIcon,
    },
    {
      id: 3,
      num: '03',
      title: lang === 'ar' ? 'الوثائق المطلوبة والمعاينة' : 'Pièces & Documents',
      shortTitle: lang === 'ar' ? 'الوثائق' : 'Documents',
      desc: lang === 'ar' ? 'الصورة، البطاقة الوطنية والوثائق الإدارية' : 'Photo, CIN et pièces administratives',
      done: step3Done.filter(Boolean).length,
      total: step3Done.length,
      icon: FileTextIcon,
    },
    {
      id: 4,
      num: '04',
      title: lang === 'ar' ? 'الموافقة والتأكيد النهائي' : 'Consentement & Validation',
      shortTitle: lang === 'ar' ? 'التأكيد' : 'Validation',
      desc: lang === 'ar' ? 'المراجعة والموافقة والإرسال' : 'Vérification et dépôt final',
      done: completedCount === totalRequired && allConsentsAccepted ? 1 : 0,
      total: 1,
      icon: ShieldCheckIcon,
    },
  ];

  const clearFieldError = (field: keyof ValidationErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const getPayload = () => ({
    fullName,
    birthDate,
    gender,
    branch: branch || SCOUT_BRANCHES[0].ar,
    troop,
    stage: (stage || 'kashaf') as ScoutStage,
    patrol,
    phone: normalizePhoneInput(phone),
    whatsapp: normalizePhoneInput(whatsapp),
    email: email.replace(/[\u200E\u200F\uFEFF]/g, '').trim(),
    city,
    address,
    educationLevel: educationLevel || (lang === 'ar' ? 'غير محدد' : 'Non précisé'),
    schoolName,
    guardianName,
    guardianPhone: normalizePhoneInput(guardianPhone),
    emergencyContactName,
    emergencyContactPhone: normalizePhoneInput(emergencyContactPhone),
    talent,
    previousOrganization,
    nationalId,
    hasPhoto: Boolean(photoPreview),
    photoDataUrl: photoThumb,
    documents: [
      ...(nationalIdDoc ? [nationalIdDoc] : []),
      ...adminDocuments,
    ],
    acceptedRules,
    acceptedDataProcessing,
    confirmedAccuracy,
  });

  const validateSingleField = (field: keyof ValidationErrors) => {
    const allErrors = validateRegistrationInput(
      { ...getPayload(), stage: stage as ScoutStage },
      lang
    );
    if (field === 'birthDate' && birthDate && (birthDate > todayIso || birthDate < '1930-01-01')) {
      setErrors((prev) => ({
        ...prev,
        birthDate:
          lang === 'ar'
            ? 'يرجى اختيار تاريخ ازدياد صحيح ومنطقي.'
            : 'Veuillez choisir une date de naissance valide.',
      }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      if (allErrors[field]) {
        next[field] = allErrors[field];
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const scrollToPanelTop = () => {
    if (panelTopRef.current) {
      panelTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const validateStep = (step: StepId): boolean => {
    if (step === 4) return true;
    const allErrors = validateRegistrationInput(
      { ...getPayload(), stage: stage as ScoutStage },
      lang
    );
    if (birthDate && (birthDate > todayIso || birthDate < '1930-01-01')) {
      allErrors.birthDate =
        lang === 'ar'
          ? 'يرجى اختيار تاريخ ازدياد صحيح ومنطقي.'
          : 'Veuillez choisir une date de naissance valide.';
    }
    const stepKeys = STEP_FIELDS[step];
    const stepErrors: ValidationErrors = {};
    for (const k of stepKeys) {
      if (allErrors[k]) {
        stepErrors[k] = allErrors[k];
      }
    }
    if (Object.keys(stepErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...stepErrors }));
      setSubmitError(
        lang === 'ar'
          ? 'يرجى استكمال الخانات الإلزامية المشار إليها باللون الأحمر قبل الانتقال للخطوة الموالية.'
          : 'Veuillez compléter les champs obligatoires signalés en rouge avant de continuer.'
      );
      const firstKey = Object.keys(stepErrors)[0];
      const fieldEl = document.getElementById(firstKey);
      if (fieldEl) {
        fieldEl.focus({ preventScroll: true });
        fieldEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }
    setSubmitError(null);
    return true;
  };

  const handleNextStep = () => {
    if (!validateStep(activeStep)) return;
    if (activeStep < 4) {
      setActiveStep((prev) => (prev + 1) as StepId);
      scrollToPanelTop();
    }
  };

  const handleGoToStep = (target: StepId) => {
    setSubmitError(null);
    setDeclarationError(null);
    setActiveStep(target);
    scrollToPanelTop();
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && activeStep < 4) {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT') {
        e.preventDefault();
        handleNextStep();
      }
    }
  };

  const findFirstIncompleteStep = (): StepId => {
    if (!step1Done.every(Boolean)) return 1;
    if (!step2Done.every(Boolean)) return 2;
    if (!step3Done.every(Boolean)) return 3;
    return 4;
  };

  const processPhotoFile = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    const check = validatePhotoFile(file);
    if (!check.valid) {
      setPhotoError(
        check.reason === 'type'
          ? lang === 'ar'
            ? 'يرجى اختيار صورة بصيغة JPG أو PNG أو WebP.'
            : 'Veuillez choisir une image JPG, PNG ou WebP.'
          : lang === 'ar'
          ? 'حجم الصورة يتجاوز الحد الأقصى (5 ميجابايت).'
          : 'La taille de la photo dépasse 5 Mo.'
      );
      return;
    }
    const portraitDataUrl = await cropPhotoToPortrait(file, 450, 600);
    if (portraitDataUrl) {
      setPhotoPreview(portraitDataUrl);
      const compressed = await compressDataUrlToThumbnail(portraitDataUrl);
      setPhotoThumb(compressed ?? (await compressImageToThumbnail(file)));
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoPreview(reader.result);
        }
      };
      reader.readAsDataURL(file);
      const compressed = await compressImageToThumbnail(file);
      setPhotoThumb(compressed);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processPhotoFile(e.target.files?.[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    processPhotoFile(e.dataTransfer.files?.[0]);
  };

  const handleNationalIdDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDocError(null);
    const check = validateDocumentFile(file);
    if (!check.valid) {
      setDocError(
        check.reason === 'type'
          ? lang === 'ar'
            ? 'صيغة غير مدعومة. المسموح: JPG أو PNG أو WebP أو PDF.'
            : 'Format non pris en charge (JPG, PNG, WebP, PDF).'
          : lang === 'ar'
          ? 'حجم الملف يتجاوز 700 كيلوبايت. يرجى ضغط الملف.'
          : 'Le fichier dépasse 700 Ko. Veuillez le compresser.'
      );
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (!isSafeDocumentDataUrl(dataUrl)) {
        setDocError(lang === 'ar' ? 'ملف غير صالح.' : 'Fichier invalide.');
        return;
      }
      setNationalIdDoc({
        id: `cin-${Date.now()}`,
        kind: 'national_id',
        name: file.name,
        mimeType: file.type,
        dataUrl,
        uploadedAtMs: Date.now(),
      });
    } catch {
      setDocError(lang === 'ar' ? 'تعذر قراءة الملف.' : 'Impossible de lire le fichier.');
    }
  };

  const handleAdminDocsUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setDocError(null);

    const remainingSlots = Math.max(0, 4 - adminDocuments.length);
    if (remainingSlots === 0) {
      setDocError(
        lang === 'ar'
          ? 'الحد الأقصى للوثائق الإدارية هو 4 ملفات.'
          : 'Maximum 4 documents administratifs.'
      );
      return;
    }

    const nextItems: RegistrationDocumentItem[] = [];
    for (const file of files.slice(0, remainingSlots)) {
      const check = validateDocumentFile(file);
      if (!check.valid) {
        setDocError(
          check.reason === 'type'
            ? lang === 'ar'
              ? `الملف "${file.name}" بصيغة غير مدعومة (JPG/PNG/WebP/PDF فقط).`
              : `Format non supporté pour "${file.name}".`
            : lang === 'ar'
            ? `الملف "${file.name}" يتجاوز 700 كيلوبايت.`
            : `"${file.name}" dépasse 700 Ko.`
        );
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        if (!isSafeDocumentDataUrl(dataUrl)) continue;
        nextItems.push({
          id: `adm-${Date.now()}-${nextItems.length}`,
          kind: 'administrative',
          name: file.name,
          mimeType: file.type,
          dataUrl,
          uploadedAtMs: Date.now(),
        });
      } catch {
        setDocError(lang === 'ar' ? 'تعذر قراءة أحد الملفات.' : 'Impossible de lire un fichier.');
      }
    }
    if (nextItems.length > 0) {
      setAdminDocuments((prev) => [...prev, ...nextItems].slice(0, 4));
    }
  };

  const clearDraftStorage = () => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const resetForm = () => {
    clearDraftStorage();
    setDraftNotice(false);
    setActiveStep(1);
    setAcceptedRules(false);
    setAcceptedDataProcessing(false);
    setConfirmedAccuracy(false);
    setFullName('');
    setBirthDate('');
    setGender('male');
    setBranch(SCOUT_BRANCHES[0].ar);
    setTroop('');
    setStage('');
    setPatrol('');
    setPhone('');
    setWhatsapp('');
    setEmail('');
    setCity('جمعة سحيم');
    setAddress('');
    setEducationLevel('');
    setSchoolName('');
    setGuardianName('');
    setGuardianPhone('');
    setEmergencyContactName('');
    setEmergencyContactPhone('');
    setTalent('');
    setPreviousOrganization('');
    setNationalId('');
    setPhotoPreview(null);
    setPhotoThumb(undefined);
    setPhotoError(null);
    setNationalIdDoc(null);
    setAdminDocuments([]);
    setDocError(null);
    setPreviewDoc(null);
    setErrors({});
    setDeclarationError(null);
    setSubmitError(null);
    setReceipt(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    const el = document.getElementById('registration-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopySuccess = (key: string, value: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setDeclarationError(null);

    const payload = getPayload();
    const validation = validateRegistrationInput(
      { ...payload, stage: stage as ScoutStage },
      lang,
      { requireConsents: true }
    );

    if (birthDate && (birthDate > todayIso || birthDate < '1930-01-01')) {
      validation.birthDate =
        lang === 'ar'
          ? 'يرجى اختيار تاريخ ازدياد صحيح ومنطقي.'
          : 'Veuillez choisir une date de naissance valide.';
    }

    const fieldErrorsWithoutConsents: ValidationErrors = { ...validation };
    delete fieldErrorsWithoutConsents.acceptedRules;
    delete fieldErrorsWithoutConsents.acceptedDataProcessing;
    delete fieldErrorsWithoutConsents.confirmedAccuracy;

    if (Object.keys(fieldErrorsWithoutConsents).length > 0) {
      setErrors(validation);
      const firstInvalidStep = ([1, 2] as Exclude<StepId, 3 | 4>[]).find((s) =>
        STEP_FIELDS[s].some((k) => Boolean(fieldErrorsWithoutConsents[k]))
      );
      if (firstInvalidStep) {
        setActiveStep(firstInvalidStep);
      }
      setSubmitError(
        lang === 'ar'
          ? 'توجد معطيات إلزامية ناقصة أو غير صحيحة. تم توجيهك للخطوة المعنية لتصحيحها.'
          : 'Des champs obligatoires sont incomplets ou invalides. Veuillez corriger l’étape indiquée.'
      );
      setTimeout(() => {
        const firstKey = Object.keys(fieldErrorsWithoutConsents)[0];
        const fieldEl = document.getElementById(firstKey);
        if (fieldEl) {
          fieldEl.focus({ preventScroll: true });
          fieldEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 60);
      return;
    }

    if (!allConsentsAccepted) {
      const msg =
        lang === 'ar'
          ? 'يجب الموافقة على البنود الثلاثة (النظام الداخلي، معالجة البيانات، وصحة المعلومات) قبل الإرسال.'
          : 'Vous devez accepter les 3 engagements obligatoires avant de déposer votre dossier.';
      setDeclarationError(msg);
      setSubmitError(msg);
      setTimeout(() => {
        const consentsEl = document.getElementById('registration-consents-box');
        if (consentsEl) {
          consentsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 40);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const created = await submitRegistration(payload, lang);
      clearDraftStorage();
      setDraftNotice(false);
      setReceipt(created);
      const el = document.getElementById('registration-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      console.error('Submit registration failed:', err);
      const apiErr =
        typeof err === 'object' && err !== null
          ? (err as { code?: unknown; status?: unknown; fields?: Record<string, string>; message?: unknown })
          : {};
      const errCode = typeof apiErr.code === 'string' ? apiErr.code : '';
      const errStatus = typeof apiErr.status === 'number' ? apiErr.status : 0;

      if (errCode === 'EMAIL_EXISTS' || errStatus === 409) {
        setActiveStep(2);
        setErrors((prev) => ({
          ...prev,
          email:
            lang === 'ar'
              ? 'هذا البريد الإلكتروني مسجل مسبقاً بطلب انخراط.'
              : 'Cette adresse e-mail est déjà utilisée par une demande existante.',
        }));
        setSubmitError(
          lang === 'ar'
            ? 'يوجد طلب انخراط مسجل بنفس البريد الإلكتروني. يرجى تتبع طلبك أو استعمال بريد إلكتروني آخر.'
            : 'Une demande existe déjà avec cette adresse e-mail. Suivez votre dossier ou utilisez un autre e-mail.'
        );
      } else if (errStatus === 413) {
        setActiveStep(3);
        setSubmitError(
          lang === 'ar'
            ? 'حجم الوثائق المرفقة كبير جداً. يرجى تقليل حجم الملفات أو عددها والمحاولة مجدداً.'
            : 'La taille totale des pièces jointes est trop élevée. Veuillez réduire la taille des fichiers.'
        );
      } else if (errStatus === 400 && apiErr.fields && Object.keys(apiErr.fields).length > 0) {
        const fieldMap = apiErr.fields as ValidationErrors;
        setErrors(fieldMap);
        const firstInvalidStep = ([1, 2] as Exclude<StepId, 3 | 4>[]).find((s) =>
          STEP_FIELDS[s].some((k) => Boolean(fieldMap[k]))
        );
        if (firstInvalidStep) setActiveStep(firstInvalidStep);
        const firstMsg = Object.values(fieldMap).find((v) => Boolean(v));
        setSubmitError(
          firstMsg ||
            (lang === 'ar'
              ? 'يرجى التحقق من البيانات المدخلة وإعادة المحاولة.'
              : 'Veuillez vérifier les informations saisies.')
        );
      } else {
        setSubmitError(
          lang === 'ar'
            ? 'تعذر إرسال الطلب حالياً. يرجى التحقق من الاتصال بالإنترنت والمحاولة مجدداً.'
            : 'Impossible de déposer le dossier actuellement. Vérifiez votre connexion et réessayez.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase = (hasError?: boolean, isValid?: boolean) =>
    `scout-input ${
      hasError ? 'scout-input-error' : isValid ? 'scout-input-valid' : ''
    }`;

  const renderFieldLabel = (
    htmlFor: string,
    IconComponent: typeof UserIcon,
    label: string,
    opts?: { required?: boolean; valid?: boolean }
  ) => (
    <label htmlFor={htmlFor} className="scout-label">
      <span className="flex items-center gap-1.5 min-w-0">
        <IconComponent className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
        <span className="truncate">{label}</span>
        {opts?.required ? (
          <span className="text-red-600">*</span>
        ) : (
          <span className="text-[11px] font-medium text-[var(--scout-text-muted)]">
            ({lang === 'ar' ? 'اختياري' : 'optionnel'})
          </span>
        )}
      </span>
      {opts?.required && opts.valid && (
        <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
      )}
    </label>
  );

  const renderFieldError = (message: string, className = '') => (
    <p role="alert" className={`scout-field-error ${className}`.trim()}>
      <AlertCircleIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
      <span>{message}</span>
    </p>
  );

  const renderSummaryValue = (value: string, required = false) => {
    if (value && value.trim()) {
      return <span className="font-bold text-[#073B70]">{value}</span>;
    }
    if (required) {
      return (
        <span className="text-[12px] font-bold text-red-600">
          {lang === 'ar' ? 'غير مُدخل (إلزامي)' : 'Manquant (requis)'}
        </span>
      );
    }
    return <span className="text-slate-400 font-medium">{lang === 'ar' ? 'غير محدد' : 'Non renseigné'}</span>;
  };

  const currentStepMeta = steps[activeStep - 1];
  const samePhoneAsWhatsapp = Boolean(phone.trim()) && whatsapp.trim() === phone.trim();

  return (
    <section
      id="registration-section"
      className="scout-section-canvas scroll-mt-[4rem] py-8 border-t border-[var(--scout-border)]"
    >
      {/* Subtle Moroccan Zellij backdrop & corner edge accents */}
      <div className="absolute inset-0 zellij-pattern opacity-[0.025] pointer-events-none" />
      <div className="scout-edge-accent scout-edge-accent-top" aria-hidden="true" />
      <div className="scout-edge-accent scout-edge-accent-bottom" aria-hidden="true" />

      <div className="relative z-10 scout-container">
        {/* Official Competition / Recruitment Masthead Strip */}
        <div className="scout-card mb-4">
          <div className="scout-accent-bar" />
          <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] flex items-center justify-center shrink-0">
                <SolidUserPlusIcon className="w-5.5 h-5.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11.5px] font-bold text-[#C4550B] leading-tight">
                  {lang === 'ar'
                    ? 'إيداع ملف الانخراط — مندوبية جمعة سحيم'
                    : 'Dépôt du dossier — Délégation Jemaat Shaim'}
                </p>
                <h2 className="scout-section-title">
                  {lang === 'ar'
                    ? 'استمارة الترشيح والانخراط الإلكتروني'
                    : 'Formulaire officiel de candidature et d’adhésion'}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-start gap-x-5 gap-y-2 text-[12px]">
              <div>
                <span className="block text-[10.5px] text-[var(--scout-text-muted)] font-medium leading-none">
                  {lang === 'ar' ? 'مرجع الموسم' : 'Référence'}
                </span>
                <span className="font-[var(--font-mono)] font-bold text-[#073B70]" dir="ltr">
                  OSN-JS-{seasonYear}
                </span>
              </div>
              <div className="h-5 w-px bg-[var(--scout-border-subtle)]" aria-hidden="true" />
              <div>
                <span className="block text-[10.5px] text-[var(--scout-text-muted)] font-medium leading-none">
                  {lang === 'ar' ? 'حالة الإيداع' : 'Statut'}
                </span>
                <span className="font-bold text-emerald-700">
                  {lang === 'ar' ? 'مفتوح للتسجيل' : 'Inscriptions ouvertes'}
                </span>
              </div>
              <div className="h-5 w-px bg-[var(--scout-border-subtle)]" aria-hidden="true" />
              <div>
                <span className="block text-[10.5px] text-[var(--scout-text-muted)] font-medium leading-none">
                  {lang === 'ar' ? 'استكمال الملف' : 'Complétion'}
                </span>
                <span className="font-[var(--font-mono)] font-bold text-[#F47721] tabular-nums">
                  {completedCount}/{totalRequired} ({progressPct}%)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2E8] hover:bg-[#FDE6D2] border border-[#FCD9B8] text-[#C4550B] font-extrabold px-3.5 py-2 text-[12px] whitespace-nowrap transition-colors cursor-pointer shrink-0"
              >
                <SolidFilmIcon className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'شاهد الشرح بالدارجة' : 'Vidéo guide (Darija)'}</span>
              </button>
            </div>
          </div>
          {/* Smooth progress strip along bottom of masthead */}
          <div className="h-1 bg-slate-200 w-full">
            <div
              className="h-full bg-[#F47721] transition-[width] duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Complete Electronic Registration Form View (ready to download with all member data) */}
        {receipt ? (
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Automatic Pending Member Account Notice */}
            <div className="scout-card border-emerald-200 bg-white overflow-hidden">
              <div className="bg-emerald-700 text-white px-5 py-3 flex items-center gap-2.5">
                <CheckCircleIcon className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="font-[var(--font-display)] font-extrabold text-[15px] leading-tight">
                    {lang === 'ar'
                      ? 'تم تسجيل طلبك وإنشاء حسابك بنجاح (في انتظار التفعيل)'
                      : 'Demande enregistrée & compte créé (en attente d’activation)'}
                  </h3>
                  <p className="text-[11.5px] text-emerald-100">
                    {lang === 'ar'
                      ? 'الحساب غير مفعّل بعد حتى تصادق إدارة المندوبية على ملفك.'
                      : 'Votre compte reste inactif jusqu’à validation par l’administration.'}
                  </p>
                </div>
              </div>
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-xl bg-[#F3F6FA] border border-[var(--scout-border)]">
                  <p className="text-[11px] font-bold text-[#52657A]">
                    {lang === 'ar' ? 'رمز التتبع الخاص بك' : 'Code de suivi'}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="font-mono font-extrabold text-[15px] text-[#073B70]" dir="ltr">
                      {receipt.trackingCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopySuccess('code', receipt.trackingCode)}
                      className="scout-btn scout-btn-outline min-h-[30px] px-2.5 text-[11px]"
                    >
                      <CopyIcon className="w-3.5 h-3.5" />
                      <span>
                        {copiedKey === 'code'
                          ? lang === 'ar'
                            ? 'تم النسخ'
                            : 'Copié'
                          : lang === 'ar'
                          ? 'نسخ'
                          : 'Copier'}
                      </span>
                    </button>
                  </div>
                </div>

                {receipt.generatedUsername && (
                  <div className="p-3.5 rounded-xl bg-[#FFF8F3] border border-[#F47721]/30">
                    <p className="text-[11px] font-bold text-[#C4550B]">
                      {lang === 'ar' ? 'اسم المستخدم المنشأ تلقائياً' : 'Nom d’utilisateur généré'}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-[15px] text-[#073B70]" dir="ltr">
                        {receipt.generatedUsername}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopySuccess('user', receipt.generatedUsername!)}
                        className="scout-btn scout-btn-outline min-h-[30px] px-2.5 text-[11px]"
                      >
                        <CopyIcon className="w-3.5 h-3.5" />
                        <span>
                          {copiedKey === 'user'
                            ? lang === 'ar'
                              ? 'تم النسخ'
                              : 'Copié'
                            : lang === 'ar'
                            ? 'نسخ'
                            : 'Copier'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2 flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-[12.5px] text-amber-900">
                  <LockIcon className="w-4 h-4 text-[#C4550B] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {lang === 'ar'
                      ? 'بعد قبول ملفك من طرف الإدارة، سيتم تزويدك برمز تفعيل مكوّن من 6 أرقام تدخله في تبويب «تفعيل الحساب» لتعيين كلمة المرور والولوج مباشرة إلى بوابة المنخرطين.'
                      : 'Après approbation de votre dossier par la délégation, vous recevrez un code d’activation à 6 chiffres pour définir votre mot de passe.'}
                  </p>
                </div>
              </div>
            </div>

            <ReceiptCard
              lang={lang}
              mode="preview"
              trackingCode={receipt.trackingCode}
              fullName={fullName}
              email={email}
              phone={phone}
              whatsapp={whatsapp}
              address={address}
              educationLevel={educationLevel}
              schoolName={schoolName}
              guardianName={guardianName}
              guardianPhone={guardianPhone}
              troop={receipt.troop}
              stage={receipt.stage}
              city={city}
              birthDate={birthDate}
              status={receipt.status}
              adminNote={receipt.adminNote}
              submittedAtMs={receipt.createdAtMs}
              photoDataUrl={photoThumb || photoPreview}
              onTrackClick={() => onSuccessTrack(receipt.trackingCode)}
              onNewClick={resetForm}
            />
          </div>
        ) : (
          <div ref={panelTopRef} className="w-full">
            {/* Main Official Form Workspace (Full Width) */}
            <div className="w-full scout-card relative z-20 !overflow-visible hover:!translate-y-0">
              {/* Connected Horizontal Steps Progress Bar */}
              <div className="px-6 pt-4 pb-3 bg-white border-b border-[var(--scout-border-subtle)] rounded-t-[calc(var(--radius-lg)-1px)]">
                <div className="flex items-center justify-between gap-2 mb-1.5 text-[12px]">
                  <span className="font-bold text-[#073B70] flex items-center gap-1.5">
                    <span>
                      {lang === 'ar'
                        ? `تقدم تعبئة الاستمارة: ${progressPct}%`
                        : `Progression du dossier : ${progressPct}%`}
                    </span>
                    {missingCount === 0 && (
                      <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      missingCount === 0 ? 'text-emerald-700' : 'text-[var(--scout-text-muted)]'
                    }`}
                  >
                    {missingCount === 0
                      ? lang === 'ar'
                        ? 'جاهز للإيداع'
                        : 'Prêt au dépôt'
                      : lang === 'ar'
                      ? `متبقٍ ${missingCount} حقل إلزامي`
                      : `${missingCount} champ(s) requis`}
                  </span>
                </div>

                {/* Live Completion Progress Bar */}
                <div className="scout-progress-meter mb-2.5" aria-hidden="true">
                  <div
                    className={`scout-progress-meter-fill ${
                      missingCount === 0 ? 'scout-progress-meter-fill-done' : ''
                    }`}
                    style={{ width: `${Math.max(4, progressPct)}%` }}
                  />
                </div>

                {/* Connected Nodes + Track */}
                <div
                  className="relative"
                  role="tablist"
                  aria-label={lang === 'ar' ? 'شريط مراحل الاستمارة' : 'Barre des étapes'}
                >
                  <div className="scout-stepper-track" aria-hidden="true">
                    <div
                      className="scout-stepper-fill"
                      style={{ width: `${((activeStep - 1) / 3) * 100}%` }}
                    />
                  </div>

                  <div className="relative z-10 grid grid-cols-4 gap-1">
                    {steps.map((s) => {
                      const isActive = activeStep === s.id;
                      const isComplete = s.done === s.total;
                      const isPast = s.id < activeStep;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-current={isActive ? 'step' : undefined}
                          onClick={() => handleGoToStep(s.id)}
                          className="flex flex-col items-center gap-1 text-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F47721] rounded-md py-0.5"
                        >
                          <span
                            className={`scout-stepper-node ${
                              isComplete
                                ? 'scout-stepper-node-complete'
                                : isActive
                                ? 'scout-stepper-node-active'
                                : isPast
                                ? 'scout-stepper-node-past'
                                : 'group-hover:border-[#073B70]'
                            }`}
                          >
                            {isComplete ? (
                              <CheckCircleIcon className="w-4 h-4" />
                            ) : (
                              s.num
                            )}
                          </span>
                          <span
                            className={`text-[11.5px] leading-tight truncate max-w-full ${
                              isActive
                                ? 'font-extrabold text-[#073B70]'
                                : isComplete
                                ? 'font-bold text-emerald-700'
                                : 'font-semibold text-[var(--scout-text-muted)]'
                            }`}
                          >
                            {s.shortTitle}
                          </span>
                          <span
                            className={`text-[9.5px] font-[var(--font-mono)] tabular-nums leading-none ${
                              isComplete ? 'text-emerald-600 font-bold' : 'text-slate-400'
                            }`}
                          >
                            {s.done}/{s.total}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Active Step Official Header Band */}
              <div className="px-6 py-3 bg-[#F7F9FC] border-b border-[var(--scout-border-subtle)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11.5px] font-bold text-[#C4550B] leading-tight">
                    {lang === 'ar'
                      ? `الخطوة ${currentStepMeta.num} من 04`
                      : `Étape ${currentStepMeta.num} sur 04`}
                  </p>
                  <h3 className="scout-step-title mt-0.5 truncate">{currentStepMeta.title}</h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {hasEnteredAnyData && (
                    <>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10.5px] font-bold text-emerald-700 whitespace-nowrap">
                        <ShieldCheckIcon className="w-3 h-3 shrink-0" />
                        <span>{lang === 'ar' ? 'مسودة محفوظة' : 'Sauvegardé'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={resetForm}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--scout-border)] bg-white hover:border-red-300 hover:bg-red-50 text-[10.5px] font-bold text-[var(--scout-text-muted)] hover:text-red-600 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcwIcon className="w-3 h-3 shrink-0" />
                        <span>{lang === 'ar' ? 'مسح' : 'Effacer'}</span>
                      </button>
                    </>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-[var(--font-mono)] font-bold tabular-nums ${
                      currentStepMeta.done === currentStepMeta.total
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-white border-[var(--scout-border)] text-[#073B70]'
                    }`}
                  >
                    {currentStepMeta.done === currentStepMeta.total ? (
                      <>
                        <span>{lang === 'ar' ? 'مكتمل' : 'Complet'}</span>
                        <CheckIcon className="w-3 h-3 shrink-0" />
                      </>
                    ) : (
                      `${currentStepMeta.done}/${currentStepMeta.total}`
                    )}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} noValidate className="p-5 space-y-4">
                {draftNotice && activeStep === 1 && (
                  <ScoutAlert
                    variant="info"
                    title={lang === 'ar' ? 'مسودة محفوظة' : 'Brouillon restauré'}
                    action={
                      <button
                        type="button"
                        onClick={resetForm}
                        className="text-[11.5px] font-bold text-[#C4550B] hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? 'استمارة جديدة' : 'Nouveau'}
                      </button>
                    }
                  >
                    {lang === 'ar'
                      ? 'تم استرجاع بياناتك المحفوظة تلقائياً من آخر جلسة.'
                      : 'Votre brouillon précédent a été restauré automatiquement.'}
                  </ScoutAlert>
                )}

                {submitError && (
                  <ScoutAlert
                    variant="error"
                    title={lang === 'ar' ? 'يرجى مراجعة البيانات' : 'Vérification requise'}
                    onDismiss={() => setSubmitError(null)}
                    dismissLabel={lang === 'ar' ? 'إغلاق التنبيه' : 'Fermer'}
                  >
                    {submitError}
                  </ScoutAlert>
                )}

                {/* STEP 1: Identity, Photo & Scout Affiliation */}
                {activeStep === 1 && (
                  <div className="scout-step-panel space-y-3">
                    {/* Top Group: ID Portrait + Personal Identity */}
                    <div className="grid grid-cols-12 gap-4 items-stretch">
                      {/* Official Candidate ID Photo Frame */}
                      <div className="col-span-4 flex flex-col">
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                          }}
                          onDragLeave={() => setIsDragging(false)}
                          onDrop={handleDrop}
                          className={`flex-1 scout-photo-dropzone ${
                            isDragging ? 'scout-photo-dropzone-active' : ''
                          } ${photoPreview ? 'bg-white border-solid border-emerald-300' : ''}`}
                        >
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            aria-label={t.photoButton}
                            className="scout-photo-preview relative group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F47721]"
                          >
                            {photoPreview ? (
                              <>
                                <img
                                  src={photoPreview}
                                  alt={t.photoTitle}
                                  decoding="async"
                                  className="w-full h-full object-cover object-top"
                                />
                                <span
                                  className="absolute top-1 end-1 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm"
                                  aria-hidden="true"
                                >
                                  <CheckCircleIcon className="w-3 h-3" />
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="scout-photo-corner top-1.5 start-1.5 border-t-2 border-s-2 rounded-ss-xs" />
                                <span className="scout-photo-corner top-1.5 end-1.5 border-t-2 border-e-2 rounded-se-xs" />
                                <span className="scout-photo-corner bottom-1.5 start-1.5 border-b-2 border-s-2 rounded-es-xs" />
                                <span className="scout-photo-corner bottom-1.5 end-1.5 border-b-2 border-e-2 rounded-ee-xs" />
                                <div className="flex flex-col items-center gap-0.5 text-[#073B70]/55 group-hover:text-[#F47721] transition-colors px-1 text-center">
                                  <CameraIcon className="w-6 h-6" />
                                  <span className="text-[9px] font-bold leading-tight font-[var(--font-mono)]" dir="ltr">
                                    3×4
                                  </span>
                                </div>
                              </>
                            )}
                          </button>

                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handlePhotoChange}
                            className="hidden"
                            aria-label={t.photoButton}
                          />

                          <div className="flex-1 min-w-0 w-full flex flex-col items-center gap-1">
                            <div className="flex flex-wrap items-center gap-1.5 justify-center">
                              <span className="text-[12.5px] font-extrabold text-[#073B70]">
                                {lang === 'ar' ? 'الصورة الشخصية' : 'Photo d’identité'}
                              </span>
                              <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-white border border-[var(--scout-border-subtle)] text-[var(--scout-text-muted)]">
                                {lang === 'ar' ? 'اختياري' : 'optionnel'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 justify-center w-full">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className={`scout-btn ${
                                  photoPreview ? 'scout-btn-outline' : 'scout-btn-navy'
                                } min-h-[36px] px-3 text-[12px]`}
                              >
                                <CameraIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {photoPreview
                                    ? lang === 'ar'
                                      ? 'تغيير'
                                      : 'Changer'
                                    : lang === 'ar'
                                    ? 'إرفاق صورة'
                                    : 'Importer'}
                                </span>
                              </button>

                              {photoPreview && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPhotoPreview(null);
                                    setPhotoThumb(undefined);
                                    if (fileInputRef.current) fileInputRef.current.value = '';
                                  }}
                                  className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-md border border-red-200 bg-red-50 text-[11px] font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                                >
                                  <TrashIcon className="w-3 h-3" />
                                  <span>{t.photoRemove}</span>
                                </button>
                              )}
                            </div>

                            <p className="text-[10.5px] text-[var(--scout-text-muted)] leading-snug">
                              {lang === 'ar' ? (
                                <>
                                  قصّ تلقائي للوجه والكتفين بمقاس{' '}
                                  <span dir="ltr" className="inline-block font-semibold text-[#073B70]">
                                    3×4
                                  </span>{' '}
                                  |{' '}
                                  <span dir="ltr" className="inline-block">
                                    JPG / PNG | ≤ 5 Mo
                                  </span>
                                </>
                              ) : (
                                'Recadrage auto visage & épaules 3×4 | JPG / PNG | ≤ 5 Mo'
                              )}
                            </p>
                            {photoError && renderFieldError(photoError)}
                          </div>
                        </div>
                      </div>

                      {/* Personal Identity Card */}
                      <div className="col-span-8 scout-subcard flex flex-col justify-center">
                        <div className="scout-subcard-title">
                          <span className="flex items-center gap-1.5">
                            <UserIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                            <span>{lang === 'ar' ? 'البيانات الشخصية' : 'Informations personnelles'}</span>
                          </span>
                          {calculatedAge !== null && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EBF2FA] text-[#073B70] text-[10px] font-bold tabular-nums">
                              {lang === 'ar' ? `${calculatedAge} سنة` : `${calculatedAge} ans`}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            {renderFieldLabel('fullName', UserIcon, t.labelFullName, {
                              required: true,
                              valid: fieldValid.fullName,
                            })}
                            <input
                              id="fullName"
                              type="text"
                              required
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => {
                                setFullName(e.target.value);
                                clearFieldError('fullName');
                              }}
                              onBlur={() => {
                                if (fullName) validateSingleField('fullName');
                              }}
                              placeholder={t.placeholderFullName}
                              className={inputBase(Boolean(errors.fullName), fieldValid.fullName)}
                            />
                            {errors.fullName ? (
                              renderFieldError(errors.fullName)
                            ) : (
                              <p className="scout-field-hint">
                                {lang === 'ar'
                                  ? 'الاسم الشخصي والعائلي كما في الوثائق الرسمية'
                                  : 'Tel qu’inscrit sur vos documents officiels'}
                              </p>
                            )}
                          </div>

                          <div>
                            {renderFieldLabel('birthDate', CalendarIcon, t.labelBirthDate, {
                              required: true,
                              valid: fieldValid.birthDate,
                            })}
                            <div className="relative">
                              <input
                                id="birthDate"
                                type="date"
                                required
                                min="1930-01-01"
                                max={todayIso}
                                value={birthDate}
                                onChange={(e) => {
                                  setBirthDate(e.target.value);
                                  clearFieldError('birthDate');
                                }}
                                onBlur={() => {
                                  if (birthDate) validateSingleField('birthDate');
                                }}
                                className={`${inputBase(Boolean(errors.birthDate), fieldValid.birthDate)} ${
                                  !birthDate && isRtl ? 'scout-date-empty' : ''
                                }`}
                              />
                              {!birthDate && isRtl && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-y-0 inset-x-0 flex items-center justify-center text-[0.78rem] text-[#7A8B9E]"
                                >
                                  يوم / شهر / سنة
                                </span>
                              )}
                            </div>
                            {errors.birthDate ? (
                              renderFieldError(errors.birthDate)
                            ) : calculatedAge !== null && suggestedStage ? (
                              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-slate-600">
                                <span className="font-bold text-[#073B70]">
                                  {lang === 'ar'
                                    ? `مقترح: ${suggestedStage.ar}`
                                    : `Suggéré : ${suggestedStage.fr}`}
                                </span>
                                {stage !== suggestedStage.id && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStage(suggestedStage.id);
                                      clearFieldError('stage');
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-[#FEF2E8] text-[#C4550B] border border-[#F47721]/40 text-[10px] font-bold hover:bg-[#F47721] hover:text-white transition-colors cursor-pointer"
                                  >
                                    {lang === 'ar' ? 'تطبيق' : 'Appliquer'}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <p className="scout-field-hint">
                                {lang === 'ar'
                                  ? 'يُحدد العمر تلقائياً لاقتراح المرحلة المناسبة'
                                  : 'Suggère automatiquement votre branche scoute'}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Group: Scout Gender, Branch, Troop, Stage & Patrol */}
                    <div className="scout-subcard space-y-3.5">
                      <div className="scout-subcard-title">
                        <span className="flex items-center gap-1.5">
                          <TentIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? 'الجنس والانتماء الكشفي (الفرع، الفوج، المرحلة والطليعة)'
                              : 'Genre & Affiliation scoute'}
                          </span>
                        </span>
                        {selectedStageMeta && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                            <CheckCircleIcon className="w-3 h-3" />
                            <span>{lang === 'ar' ? selectedStageMeta.ar : selectedStageMeta.fr}</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {/* Gender Selector */}
                        <div>
                          <span className="scout-label">
                            <span>{lang === 'ar' ? 'الجنس' : 'Genre'}</span>
                            <span className="text-red-600">*</span>
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {([
                              { val: 'male' as const, ar: 'ذكر', fr: 'Masculin' },
                              { val: 'female' as const, ar: 'أنثى', fr: 'Féminin' },
                            ]).map((opt) => {
                              const active = gender === opt.val;
                              return (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() => {
                                    setGender(opt.val);
                                    clearFieldError('gender');
                                  }}
                                  className={`min-h-[40px] rounded-lg border text-[12.5px] font-bold transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#073B70] border-[#073B70] text-white'
                                      : 'bg-white border-[var(--scout-border)] text-[#243B53] hover:border-[#F47721]'
                                  }`}
                                >
                                  {lang === 'ar' ? opt.ar : opt.fr}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Branch / Unit */}
                        <div>
                          {renderFieldLabel(
                            'branch',
                            BuildingIcon,
                            lang === 'ar' ? 'الفرع / المندوبية' : 'Branche / Unité'
                          )}
                          <ScoutSelect
                            id="branch"
                            lang={lang}
                            value={branch}
                            onChange={(next) => setBranch(next)}
                            options={branchOptions}
                            placeholder={lang === 'ar' ? 'اختر الفرع...' : 'Choisir la branche...'}
                          />
                        </div>

                        {/* Patrol / Group */}
                        <div className="sm:col-span-2">
                          {renderFieldLabel(
                            'patrol',
                            UsersIcon,
                            lang === 'ar' ? 'الطليعة أو المجموعة' : 'Patrouille ou équipe'
                          )}
                          <input
                            id="patrol"
                            type="text"
                            value={patrol}
                            onChange={(e) => setPatrol(e.target.value)}
                            placeholder={
                              lang === 'ar'
                                ? 'مثال: طليعة الصقر / مجموعة الأمل'
                                : 'Ex : Patrouille Faucon'
                            }
                            className={inputBase(false)}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          {renderFieldLabel('troop', UsersIcon, t.labelTroop, {
                            required: true,
                            valid: fieldValid.troop,
                          })}
                          <ScoutSelect
                            id="troop"
                            lang={lang}
                            required
                            value={troop}
                            onChange={(next) => {
                              setTroop(next);
                              clearFieldError('troop');
                            }}
                            onBlur={() => {
                              if (troop) validateSingleField('troop');
                            }}
                            options={troopOptions}
                            placeholder={t.placeholderTroop}
                            hasError={Boolean(errors.troop)}
                            isValid={fieldValid.troop}
                          />
                          {errors.troop && renderFieldError(errors.troop)}
                        </div>

                        <div>
                          {renderFieldLabel('stage', TentIcon, t.labelStage, {
                            required: true,
                            valid: fieldValid.stage,
                          })}
                          <ScoutSelect
                            id="stage"
                            lang={lang}
                            required
                            value={stage}
                            onChange={(next) => {
                              setStage(next as ScoutStage);
                              clearFieldError('stage');
                            }}
                            onBlur={() => {
                              if (stage) validateSingleField('stage');
                            }}
                            options={stageOptions}
                            placeholder={t.placeholderStage}
                            hasError={Boolean(errors.stage)}
                            isValid={fieldValid.stage}
                          />
                          {errors.stage && renderFieldError(errors.stage)}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[var(--scout-border-subtle)]">
                        <div>
                          {renderFieldLabel('educationLevel', GraduationCapIcon, t.labelEducation)}
                          <ScoutCombobox
                            id="educationLevel"
                            lang={lang}
                            value={educationLevel}
                            onChange={(next) => {
                              setEducationLevel(next);
                              clearFieldError('educationLevel');
                            }}
                            options={educationSelectOptions}
                            placeholder={
                              lang === 'ar'
                                ? 'اختر المستوى الدراسي أو اكتبه...'
                                : 'Choisir le niveau scolaire...'
                            }
                            customPromptTitle={
                              lang === 'ar' ? 'إضافة مستوى دراسي:' : 'Niveau personnalisé :'
                            }
                            allowCustom
                            clearable
                            showSearchIcon
                          />
                        </div>
                        <div>
                          {renderFieldLabel('schoolName', BuildingIcon, t.labelSchool)}
                          <input
                            id="schoolName"
                            type="text"
                            value={schoolName}
                            onChange={(e) => setSchoolName(e.target.value)}
                            placeholder={t.placeholderSchool}
                            className={inputBase(false)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Subcard 3: Additional Questions */}
                    <div className="scout-subcard">
                      <div className="scout-subcard-title">
                        <span className="flex items-center gap-1.5">
                          <StarIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>{lang === 'ar' ? 'المواهب والانخراطات السابقة' : 'Talents et expériences'}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div>
                          {renderFieldLabel(
                            'talent-input',
                            StarIcon,
                            lang === 'ar' ? 'الموهبة' : 'Talent / Compétence'
                          )}
                          <ScoutCombobox
                            id="talent-input"
                            lang={lang}
                            value={talent}
                            onChange={setTalent}
                            options={talentOptions}
                            placeholder={
                              lang === 'ar'
                                ? 'اختر الموهبة أو اكتبها...'
                                : 'Choisir ou saisir un talent...'
                            }
                            customPromptTitle={
                              lang === 'ar' ? 'إضافة موهبة أخرى:' : 'Autre talent :'
                            }
                            allowCustom
                            clearable
                            showSearchIcon
                          />
                        </div>

                        <div>
                          <label htmlFor="prev-org-input" className="scout-label">
                            {lang === 'ar' ? 'سبق الانخراط في جمعية أو منظمة؟ (اسمها إن وجد)' : 'Antécédent associatif / scout (si oui, nom)'}
                          </label>
                          <input
                            id="prev-org-input"
                            type="text"
                            value={previousOrganization}
                            onChange={(e) => setPreviousOrganization(e.target.value)}
                            placeholder={lang === 'ar' ? 'مثال: لا، أو اسم الجمعية السابقة' : 'Ex: Non, ou nom de l’association'}
                            className={inputBase(false)}
                          />
                        </div>

                        <div>
                          <label htmlFor="national-id-input" className="scout-label">
                            {lang === 'ar' ? 'رقم البطاقة الوطنية (عند الاقتضاء)' : 'N° de CIN (le cas échéant)'}
                          </label>
                          <input
                            id="national-id-input"
                            type="text"
                            value={nationalId}
                            onChange={(e) => setNationalId(e.target.value)}
                            placeholder="AB123456"
                            className={inputBase(false)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: Contact & Address */}
                {activeStep === 2 && (
                  <div className="scout-step-panel space-y-3.5">
                    {/* Subcard 1: Direct Contact Channels */}
                    <div className="scout-subcard">
                      <div className="scout-subcard-title">
                        <span className="flex items-center gap-1.5">
                          <PhoneIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>{lang === 'ar' ? 'قنوات التواصل المباشر' : 'Canaux de contact'}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3.5">
                        <div>
                          {renderFieldLabel('phone', PhoneIcon, t.labelPhone, {
                            required: true,
                            valid: fieldValid.phone,
                          })}
                          <input
                            id="phone"
                            type="tel"
                            inputMode="tel"
                            required
                            dir="ltr"
                            autoComplete="tel"
                            value={phone}
                            onChange={(e) => {
                              setPhone(e.target.value);
                              clearFieldError('phone');
                            }}
                            onBlur={() => {
                              if (phone) validateSingleField('phone');
                            }}
                            placeholder="06 12 34 56 78"
                            className={inputBase(Boolean(errors.phone), fieldValid.phone)}
                          />
                          {errors.phone ? (
                            renderFieldError(errors.phone)
                          ) : (
                            <p className="scout-field-hint">
                              {lang === 'ar'
                                ? 'رقم هاتف مغربي أو دولي صالح للتواصل'
                                : 'Numéro marocain ou international valide'}
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <label htmlFor="whatsapp" className="scout-label mb-0">
                              <span className="flex items-center gap-1.5 min-w-0">
                                <WhatsAppIcon className="w-3.5 h-3.5 text-[#073B70]/60 shrink-0" />
                                <span className="truncate">{t.labelWhatsapp}</span>
                                <span className="text-[10.5px] font-medium text-[var(--scout-text-muted)]">
                                  ({lang === 'ar' ? 'اختياري' : 'optionnel'})
                                </span>
                              </span>
                            </label>
                            {phone.trim().length >= 8 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setWhatsapp(samePhoneAsWhatsapp ? '' : phone.trim());
                                  clearFieldError('whatsapp');
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                                  samePhoneAsWhatsapp
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-[#FEF2E8] border-[#F47721]/40 text-[#C4550B] hover:bg-[#F47721] hover:text-white'
                                }`}
                              >
                                {samePhoneAsWhatsapp ? (
                                  <>
                                    <CheckCircleIcon className="w-3 h-3 shrink-0" />
                                    <span>{lang === 'ar' ? 'نفس الهاتف' : 'Identique'}</span>
                                  </>
                                ) : (
                                  <span>{lang === 'ar' ? 'نسخ رقم الهاتف' : 'Copier le tél.'}</span>
                                )}
                              </button>
                            )}
                          </div>
                          <input
                            id="whatsapp"
                            type="tel"
                            inputMode="tel"
                            dir="ltr"
                            value={whatsapp}
                            onChange={(e) => {
                              setWhatsapp(e.target.value);
                              clearFieldError('whatsapp');
                            }}
                            onBlur={() => {
                              if (whatsapp) validateSingleField('whatsapp');
                            }}
                            placeholder="06 12 34 56 78"
                            className={inputBase(Boolean(errors.whatsapp), samePhoneAsWhatsapp)}
                          />
                          {errors.whatsapp && renderFieldError(errors.whatsapp)}
                        </div>

                        <div className="col-span-2">
                          {renderFieldLabel('email', MailIcon, t.labelEmail, {
                            required: true,
                            valid: fieldValid.email,
                          })}
                          <input
                            id="email"
                            type="email"
                            required
                            dir="ltr"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              clearFieldError('email');
                            }}
                            onBlur={() => {
                              if (email) validateSingleField('email');
                            }}
                            placeholder="exemple@email.com"
                            className={inputBase(Boolean(errors.email), fieldValid.email)}
                          />
                          {errors.email ? (
                            renderFieldError(errors.email)
                          ) : (
                            <p className="scout-field-hint">
                              {lang === 'ar'
                                ? 'يُستعمل لإشعارك بحالة ملف الانخراط ورمز التتبع'
                                : 'Utilisé pour le suivi officiel de votre dossier'}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Subcard 2: Residence & City */}
                    <div className="scout-subcard">
                      <div className="scout-subcard-title">
                        <span className="flex items-center gap-1.5">
                          <MapPinIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>{lang === 'ar' ? 'المدينة ومقر السكن' : 'Ville & Résidence'}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          {renderFieldLabel('city', MapPinIcon, t.labelCity, {
                            required: true,
                            valid: fieldValid.city,
                          })}
                          <ScoutCombobox
                            id="city"
                            lang={lang}
                            required
                            value={city}
                            onChange={(next) => {
                              setCity(next);
                              clearFieldError('city');
                            }}
                            onBlur={() => {
                              if (city) validateSingleField('city');
                            }}
                            options={safiCityOptions}
                            placeholder={
                              lang === 'ar'
                                ? 'اختر من مدينة آسفي ونواحيها أو اكتبها...'
                                : 'Choisir une localité de Safi ou saisir...'
                            }
                            customPromptTitle={
                              lang === 'ar' ? 'إضافة مدينة / جماعة:' : 'Utiliser la localité :'
                            }
                            emptyHint={
                              lang === 'ar'
                                ? 'غير موجودة في قائمة إقليم آسفي — يمكنك كتابتها مباشرة'
                                : 'Absente de la liste — vous pouvez la saisir librement'
                            }
                            hasError={Boolean(errors.city)}
                            isValid={fieldValid.city}
                            allowCustom
                            clearable
                            showSearchIcon
                          />
                          {errors.city ? (
                            renderFieldError(errors.city)
                          ) : (
                            <p className="scout-field-hint">
                              {lang === 'ar'
                                ? 'تشمل آسفي، جمعة سحيم وجميع نواحي الإقليم مع إمكانية الكتابة الحرة'
                                : 'Inclut Safi, Jemaat Shaim et toutes les communes de la province'}
                            </p>
                          )}
                        </div>

                        <div>
                          {renderFieldLabel('address', HomeIcon, t.labelAddress)}
                          <input
                            id="address"
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder={t.placeholderAddress}
                            className={inputBase(false)}
                          />
                          <p className="scout-field-hint">
                            {lang === 'ar'
                              ? 'الحي أو الشارع (يساعد في تنظيم القافلات والتنقل)'
                              : 'Quartier ou rue (utile pour la logistique locale)'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Subcard 3: Guardian (for minors) & Emergency Contact */}
                    <div
                      className={`scout-subcard ${
                        calculatedAge !== null && calculatedAge < 18
                          ? 'bg-[#FFFBF5] border-[#F47721]/35'
                          : ''
                      }`}
                    >
                      <div className="scout-subcard-title">
                        <span className="flex items-center gap-1.5">
                          <ShieldIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? 'ولي الأمر (للقاصرين) وجهة الاتصال للطوارئ'
                              : 'Tuteur légal & Contact d’urgence'}
                          </span>
                        </span>
                        {calculatedAge !== null && calculatedAge < 18 && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] font-bold border bg-[#FEF2E8] border-[#F47721]/40 text-[#C4550B]">
                            {lang === 'ar' ? 'موصى به للقاصرين' : 'Recommandé (< 18 ans)'}
                          </span>
                        )}
                      </div>

                      {calculatedAge !== null && calculatedAge < 18 && (
                        <ScoutAlert
                          variant="warning"
                          className="mb-3"
                          title={lang === 'ar' ? 'تنبيه لولي الأمر' : 'Information tuteur légal'}
                        >
                          {lang === 'ar'
                            ? `سن المترشح (${calculatedAge} سنة): يُرجى ملء اسم ورقم هاتف ولي الأمر لتسهيل التواصل الإداري.`
                            : `Âge du candidat (${calculatedAge} ans) : veuillez renseigner les coordonnées du tuteur légal.`}
                        </ScoutAlert>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          {renderFieldLabel('guardianName', UserIcon, t.labelGuardianName)}
                          <input
                            id="guardianName"
                            type="text"
                            value={guardianName}
                            onChange={(e) => setGuardianName(e.target.value)}
                            placeholder={t.placeholderGuardianName}
                            className={inputBase(false)}
                          />
                        </div>

                        <div>
                          {renderFieldLabel('guardianPhone', PhoneIcon, t.labelGuardianPhone)}
                          <input
                            id="guardianPhone"
                            type="tel"
                            inputMode="tel"
                            dir="ltr"
                            value={guardianPhone}
                            onChange={(e) => {
                              setGuardianPhone(e.target.value);
                              clearFieldError('guardianPhone');
                            }}
                            onBlur={() => {
                              if (guardianPhone) validateSingleField('guardianPhone');
                            }}
                            placeholder="06 12 34 56 78"
                            className={inputBase(Boolean(errors.guardianPhone))}
                          />
                          {errors.guardianPhone && renderFieldError(errors.guardianPhone)}
                        </div>

                        <div>
                          {renderFieldLabel(
                            'emergencyContactName',
                            UsersIcon,
                            lang === 'ar' ? 'اسم جهة الاتصال للطوارئ' : 'Nom du contact d’urgence'
                          )}
                          <input
                            id="emergencyContactName"
                            type="text"
                            value={emergencyContactName}
                            onChange={(e) => setEmergencyContactName(e.target.value)}
                            placeholder={
                              lang === 'ar' ? 'مثال: أحد الأقارب أو الولي' : 'Ex : Proche ou tuteur'
                            }
                            className={inputBase(false)}
                          />
                        </div>

                        <div>
                          {renderFieldLabel(
                            'emergencyContactPhone',
                            PhoneIcon,
                            lang === 'ar' ? 'هاتف جهة الطوارئ' : 'Téléphone d’urgence'
                          )}
                          <input
                            id="emergencyContactPhone"
                            type="tel"
                            inputMode="tel"
                            dir="ltr"
                            value={emergencyContactPhone}
                            onChange={(e) => {
                              setEmergencyContactPhone(e.target.value);
                              clearFieldError('emergencyContactPhone');
                            }}
                            onBlur={() => {
                              if (emergencyContactPhone) validateSingleField('emergencyContactPhone');
                            }}
                            placeholder="06 12 34 56 78"
                            className={inputBase(Boolean(errors.emergencyContactPhone))}
                          />
                          {errors.emergencyContactPhone &&
                            renderFieldError(errors.emergencyContactPhone)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3: Required Documents Upload & Inline Preview */}
                {activeStep === 3 && (
                  <div className="scout-step-panel space-y-3.5">
                    <ScoutAlert
                      variant="info"
                      title={lang === 'ar' ? 'الوثائق المطلوبة' : 'Documents requis'}
                    >
                      {lang === 'ar'
                        ? 'يمكنك إرفاق الصورة الشخصية ونسخة البطاقة الوطنية والوثائق الإدارية (JPG / PNG / WebP / PDF، حجم أقصى 700 كيلوبايت لكل ملف) مع إمكانية المعاينة قبل الإرسال.'
                        : 'Téléversez votre photo, copie de CIN et pièces administratives (JPG/PNG/WebP/PDF, max 700 Ko par fichier) avec aperçu avant envoi.'}
                    </ScoutAlert>

                    {docError && (
                      <ScoutAlert
                        variant="error"
                        onDismiss={() => setDocError(null)}
                        dismissLabel={lang === 'ar' ? 'إغلاق' : 'Fermer'}
                      >
                        {docError}
                      </ScoutAlert>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {/* 1. Personal Photo (synced with Step 1) */}
                      <div className="scout-subcard flex flex-col justify-between gap-3">
                        <div className="scout-subcard-title">
                          <span className="flex items-center gap-1.5">
                            <CameraIcon className="w-3.5 h-3.5 text-[#F47721]" />
                            <span>{lang === 'ar' ? 'الصورة الشخصية' : 'Photo d’identité'}</span>
                          </span>
                          <span className="text-[10px] font-bold text-[#52657A]">
                            {photoPreview
                              ? lang === 'ar'
                                ? 'مرفقة ✓'
                                : 'Ajoutée ✓'
                              : lang === 'ar'
                              ? 'اختياري'
                              : 'Optionnel'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="w-16 h-20 rounded-lg border border-[var(--scout-border)] bg-[#F3F6FA] overflow-hidden flex items-center justify-center shrink-0">
                            {photoPreview ? (
                              <img
                                src={photoPreview}
                                alt=""
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <CameraIcon className="w-6 h-6 text-slate-400" />
                            )}
                          </div>
                          <div className="space-y-2 flex-1 min-w-0">
                            <p className="text-[12px] text-[#52657A] leading-snug">
                              {lang === 'ar'
                                ? 'تتم مزامنة هذه الصورة تلقائياً مع بطاقتك الرقمية.'
                                : 'Synchronisée automatiquement avec votre carte digitale.'}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="scout-btn scout-btn-navy min-h-[34px] px-3 text-[11.5px]"
                              >
                                <UploadIcon className="w-3.5 h-3.5" />
                                <span>
                                  {photoPreview
                                    ? lang === 'ar'
                                      ? 'تغيير الصورة'
                                      : 'Changer'
                                    : lang === 'ar'
                                    ? 'تحميل الصورة'
                                    : 'Importer'}
                                </span>
                              </button>
                              {photoPreview && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewDoc({
                                      name: lang === 'ar' ? 'الصورة الشخصية' : 'Photo d’identité',
                                      mimeType: 'image/jpeg',
                                      dataUrl: photoPreview,
                                    })
                                  }
                                  className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[11.5px]"
                                >
                                  <EyeIcon className="w-3.5 h-3.5" />
                                  <span>{lang === 'ar' ? 'معاينة' : 'Aperçu'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 2. National ID Copy */}
                      <div className="scout-subcard flex flex-col justify-between gap-3">
                        <div className="scout-subcard-title">
                          <span className="flex items-center gap-1.5">
                            <SolidDocumentIcon className="w-3.5 h-3.5 text-[#F47721]" />
                            <span>
                              {lang === 'ar'
                                ? 'نسخة البطاقة الوطنية (عند الحاجة)'
                                : 'Copie de la CIN (si applicable)'}
                            </span>
                          </span>
                          <span className="text-[10px] font-bold text-[#52657A]">
                            {nationalIdDoc
                              ? lang === 'ar'
                                ? 'مرفقة ✓'
                                : 'Ajoutée ✓'
                              : lang === 'ar'
                              ? 'اختياري'
                              : 'Optionnel'}
                          </span>
                        </div>
                        <input
                          ref={cinDocInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={handleNationalIdDocUpload}
                          className="hidden"
                        />
                        {nationalIdDoc ? (
                          <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-emerald-200 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileTextIcon className="w-5 h-5 text-emerald-700 shrink-0" />
                              <span className="text-[12px] font-bold text-[#073B70] truncate">
                                {nationalIdDoc.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(nationalIdDoc)}
                                className="w-8 h-8 rounded-md border border-[var(--scout-border)] bg-white text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                                title={lang === 'ar' ? 'معاينة' : 'Aperçu'}
                              >
                                <EyeIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setNationalIdDoc(null)}
                                className="w-8 h-8 rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                                title={lang === 'ar' ? 'حذف' : 'Supprimer'}
                              >
                                <TrashIcon className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => cinDocInputRef.current?.click()}
                            className="w-full min-h-[76px] rounded-lg border-2 border-dashed border-[var(--scout-border)] hover:border-[#F47721] bg-[#FAFBFD] flex flex-col items-center justify-center gap-1 text-[12px] font-bold text-[#073B70] transition-colors cursor-pointer"
                          >
                            <UploadIcon className="w-4 h-4 text-[#F47721]" />
                            <span>
                              {lang === 'ar'
                                ? 'اضغط لتحميل صورة أو PDF للبطاقة الوطنية'
                                : 'Importer la copie CIN (Image ou PDF)'}
                            </span>
                            <span className="text-[10.5px] font-medium text-[#52657A]">
                              JPG / PNG / WebP / PDF · ≤ 700 Ko
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 3. Administrative Documents (up to 4 files) */}
                    <div className="scout-subcard space-y-3">
                      <div className="scout-subcard-title">
                        <span className="flex items-center gap-1.5">
                          <FileTextIcon className="w-3.5 h-3.5 text-[#F47721]" />
                          <span>
                            {lang === 'ar'
                              ? 'الوثائق الإدارية المطلوبة (شهادة مدرسية، إذن ولي الأمر، إلخ)'
                              : 'Documents administratifs (certificat scolaire, autorisation, etc.)'}
                          </span>
                        </span>
                        <span className="text-[10.5px] font-bold text-[#52657A] tabular-nums">
                          {adminDocuments.length}/4
                        </span>
                      </div>

                      <input
                        ref={adminDocInputRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={handleAdminDocsUpload}
                        className="hidden"
                      />

                      {adminDocuments.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {adminDocuments.map((doc) => (
                            <div
                              key={doc.id}
                              className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[var(--scout-border)] flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {doc.mimeType.startsWith('image/') ? (
                                  <img
                                    src={doc.dataUrl}
                                    alt={doc.name}
                                    className="w-9 h-9 rounded object-cover border border-[var(--scout-border)] shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
                                    <FileTextIcon className="w-4 h-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-[12px] font-bold text-[#073B70] truncate">
                                    {doc.name}
                                  </p>
                                  <p className="text-[10.5px] text-[#52657A]" dir="ltr">
                                    {doc.mimeType === 'application/pdf' ? 'PDF' : 'IMAGE'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setPreviewDoc(doc)}
                                  className="w-8 h-8 rounded-md border border-[var(--scout-border)] bg-white text-[#073B70] hover:bg-[#EAF2FA] flex items-center justify-center cursor-pointer"
                                  title={lang === 'ar' ? 'معاينة' : 'Aperçu'}
                                >
                                  <EyeIcon className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAdminDocuments((prev) => prev.filter((d) => d.id !== doc.id))
                                  }
                                  className="w-8 h-8 rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                                  title={lang === 'ar' ? 'حذف' : 'Supprimer'}
                                >
                                  <TrashIcon className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {adminDocuments.length < 4 && (
                        <button
                          type="button"
                          onClick={() => adminDocInputRef.current?.click()}
                          className="w-full min-h-[68px] rounded-lg border-2 border-dashed border-[var(--scout-border)] hover:border-[#F47721] bg-[#FAFBFD] flex items-center justify-center gap-2 text-[12.5px] font-bold text-[#073B70] transition-colors cursor-pointer"
                        >
                          <UploadIcon className="w-4 h-4 text-[#F47721]" />
                          <span>
                            {lang === 'ar'
                              ? 'إضافة وثيقة إدارية (صورة أو PDF)'
                              : 'Ajouter un document administratif'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* STEP 4: Official Summary Review & Sworn Declaration */}
                {activeStep === 4 && (
                  <div className="scout-step-panel space-y-3.5">
                    {/* Readiness Status Banner */}
                    {missingCount > 0 ? (
                      <ScoutAlert
                        variant="warning"
                        title={
                          lang === 'ar'
                            ? 'ملفك يحتاج إلى استكمال بعض الحقول'
                            : 'Champs obligatoires incomplets'
                        }
                        action={
                          <button
                            type="button"
                            onClick={() => handleGoToStep(findFirstIncompleteStep())}
                            className="text-[11.5px] font-bold text-[#073B70] underline hover:text-[#F47721] cursor-pointer"
                          >
                            {lang === 'ar' ? 'استكمال الحقول' : 'Compléter'}
                          </button>
                        }
                      >
                        {lang === 'ar'
                          ? `لا يزال هناك ${missingCount} حقل إلزامي غير مكتمل قبل إيداع الملف.`
                          : `Il reste ${missingCount} champ(s) obligatoire(s) à compléter avant le dépôt.`}
                      </ScoutAlert>
                    ) : (
                      <ScoutAlert
                        variant="success"
                        title={lang === 'ar' ? 'الملف مكتمل وجاهز للإيداع' : 'Dossier complet et prêt'}
                      >
                        {lang === 'ar'
                          ? 'جميع الحقول الإلزامية مكتملة، راجع بياناتك أدناه ثم أقرّ بالتصريح بالشرف.'
                          : 'Tous les champs obligatoires sont complets. Vérifiez puis validez.'}
                      </ScoutAlert>
                    )}

                    <div className="border border-[var(--scout-border)] rounded-xl overflow-hidden bg-white shadow-[var(--shadow-xs)]">
                      {/* Candidate Identity Masthead */}
                      <div className="bg-[#073B70] text-white px-4 py-3 flex items-center gap-3">
                        {photoPreview ? (
                          <img
                            src={photoPreview}
                            alt={t.photoTitle}
                            decoding="async"
                            className="w-12 aspect-[3/4] rounded-md border border-white/40 object-cover object-top shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-white/15 border border-white/30 text-white flex items-center justify-center font-[var(--font-display)] font-extrabold text-[15px] shrink-0">
                            {fullName.trim() ? fullName.trim().slice(0, 1).toUpperCase() : <UserIcon className="w-5 h-5" />}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-semibold text-[#FDBA74] leading-tight">
                            {lang === 'ar' ? 'ملخص ملف الانخراط الرسمي' : 'Récapitulatif officiel'}
                          </p>
                          <p className="font-[var(--font-display)] font-extrabold text-[15.5px] truncate leading-snug">
                            {fullName.trim() || (lang === 'ar' ? 'مترشح جديد' : 'Nouveau candidat')}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-slate-200 mt-0.5">
                            <span>{troop || (lang === 'ar' ? 'الفوج غير محدد' : 'Groupe non choisi')}</span>
                            {selectedStageMeta && (
                              <>
                                <span aria-hidden="true">|</span>
                                <span className="text-white font-semibold">
                                  {lang === 'ar' ? selectedStageMeta.ar : selectedStageMeta.fr}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="divide-y divide-[var(--scout-border-subtle)] text-[13px]">
                        {/* Section 1: Identity */}
                        <div className="p-3.5">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="inline-flex items-center gap-1.5 font-[var(--font-display)] font-bold text-[13px] text-[#073B70]">
                              <UserIcon className="w-3.5 h-3.5 text-[#F47721]" />
                              <span>{lang === 'ar' ? 'الهوية والانتماء الكشفي' : 'Identité & Affiliation'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleGoToStep(1)}
                              className="inline-flex items-center px-2.5 py-1 rounded-md border border-[var(--scout-border)] bg-[#FAFBFD] hover:border-[#F47721] hover:text-[#F47721] text-[10.5px] font-bold text-[#073B70] transition-colors shrink-0 cursor-pointer"
                            >
                              {lang === 'ar' ? 'تعديل' : 'Modifier'}
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelFullName}
                              </span>
                              <span className="block truncate">{renderSummaryValue(fullName, true)}</span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelBirthDate}
                              </span>
                              <span className="tabular-nums">
                                {renderSummaryValue(
                                  birthDate
                                    ? calculatedAge !== null
                                      ? `${birthDate} (${calculatedAge} ${lang === 'ar' ? 'سنة' : 'ans'})`
                                      : birthDate
                                    : '',
                                  true
                                )}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelTroop}
                              </span>
                              {renderSummaryValue(troop, true)}
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelStage}
                              </span>
                              {renderSummaryValue(selectedStageLabel, true)}
                            </div>
                            {talent.trim() && (
                              <div className="col-span-2 min-w-0">
                                <span className="block text-[10px] font-semibold text-slate-500">
                                  {lang === 'ar' ? 'الموهبة' : 'Talent / Compétence'}
                                </span>
                                {renderSummaryValue(talent)}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Section 2: Contact */}
                        <div className="p-3.5">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="inline-flex items-center gap-1.5 font-[var(--font-display)] font-bold text-[13px] text-[#073B70]">
                              <PhoneIcon className="w-3.5 h-3.5 text-[#F47721]" />
                              <span>{lang === 'ar' ? 'التواصل ومقر السكن' : 'Contact & Résidence'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleGoToStep(2)}
                              className="inline-flex items-center px-2.5 py-1 rounded-md border border-[var(--scout-border)] bg-[#FAFBFD] hover:border-[#F47721] hover:text-[#F47721] text-[10.5px] font-bold text-[#073B70] transition-colors shrink-0 cursor-pointer"
                            >
                              {lang === 'ar' ? 'تعديل' : 'Modifier'}
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelPhone}
                              </span>
                              <span dir="ltr" className="inline-block">
                                {renderSummaryValue(phone, true)}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelWhatsapp}
                              </span>
                              <span dir="ltr" className="inline-block">
                                {renderSummaryValue(whatsapp)}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelEmail}
                              </span>
                              <span dir="ltr" className="inline-block break-all">
                                {renderSummaryValue(email, true)}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelCity}
                              </span>
                              {renderSummaryValue(city, true)}
                            </div>
                            {address.trim() && (
                              <div className="col-span-2 min-w-0">
                                <span className="block text-[10px] font-semibold text-slate-500">
                                  {t.labelAddress}
                                </span>
                                {renderSummaryValue(address)}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Section 3: Documents & Emergency */}
                        <div className="p-3.5">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="inline-flex items-center gap-1.5 font-[var(--font-display)] font-bold text-[13px] text-[#073B70]">
                              <FileTextIcon className="w-3.5 h-3.5 text-[#F47721]" />
                              <span>{lang === 'ar' ? 'الوثائق المرفقة والطوارئ' : 'Documents & Urgence'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleGoToStep(3)}
                              className="inline-flex items-center px-2.5 py-1 rounded-md border border-[var(--scout-border)] bg-[#FAFBFD] hover:border-[#F47721] hover:text-[#F47721] text-[10.5px] font-bold text-[#073B70] transition-colors shrink-0 cursor-pointer"
                            >
                              {lang === 'ar' ? 'تعديل' : 'Modifier'}
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {lang === 'ar' ? 'الوثائق المرفقة' : 'Pièces jointes'}
                              </span>
                              <span className="font-bold text-[#073B70] tabular-nums">
                                {attachedDocsCount}{' '}
                                {lang === 'ar' ? 'ملف(ات)' : 'fichier(s)'}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {lang === 'ar' ? 'الجنس / الفرع' : 'Genre / Branche'}
                              </span>
                              <span className="font-bold text-[#073B70]">
                                {gender === 'female'
                                  ? lang === 'ar'
                                    ? 'أنثى'
                                    : 'Féminin'
                                  : lang === 'ar'
                                  ? 'ذكر'
                                  : 'Masculin'}{' '}
                                · {branch}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {t.labelGuardianName}
                              </span>
                              {renderSummaryValue(guardianName)}
                            </div>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-semibold text-slate-500">
                                {lang === 'ar' ? 'جهة الطوارئ' : 'Contact d’urgence'}
                              </span>
                              <span dir="ltr" className="inline-block">
                                {renderSummaryValue(
                                  [emergencyContactName, emergencyContactPhone]
                                    .filter(Boolean)
                                    .join(' - ')
                                )}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Three Mandatory Explicit Consent Checkboxes */}
                    <div
                      id="registration-consents-box"
                      className={`rounded-xl border p-4 space-y-3 transition-colors ${
                        declarationError
                          ? 'bg-red-50 border-red-400 ring-2 ring-red-200'
                          : allConsentsAccepted
                          ? 'bg-emerald-50/70 border-emerald-300'
                          : 'bg-[#F3F6FA] border-[var(--scout-border)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-[var(--font-display)] font-extrabold text-[13.5px] text-[#073B70]">
                          {lang === 'ar'
                            ? 'الموافقات والتأكيدات الإلزامية قبل الإرسال:'
                            : 'Consentements obligatoires avant l’envoi :'}
                        </p>
                        {!allConsentsAccepted && (
                          <button
                            type="button"
                            onClick={() => {
                              setAcceptedRules(true);
                              setAcceptedDataProcessing(true);
                              setConfirmedAccuracy(true);
                              setDeclarationError(null);
                              setSubmitError(null);
                            }}
                            className="text-[11.5px] font-extrabold text-[#C4550B] bg-[#FEF2E8] hover:bg-[#FDE6D2] border border-[#FCD9B8] rounded-full px-3 py-1 transition-colors cursor-pointer"
                          >
                            {lang === 'ar' ? 'الموافقة على الكل' : 'Tout accepter'}
                          </button>
                        )}
                      </div>

                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={acceptedRules}
                          onChange={(e) => {
                            setAcceptedRules(e.target.checked);
                            setDeclarationError(null);
                          }}
                          className="mt-0.5 w-4 h-4 accent-[#073B70] rounded shrink-0 cursor-pointer"
                        />
                        <span className="text-[12.5px] font-semibold text-[#1E293B] leading-relaxed">
                          {lang === 'ar'
                            ? 'أوافق على النظام الداخلي والمبادئ الكشفية لمنظمة الكشاف الوطني — مندوبية جمعة سحيم.'
                            : 'J’accepte le règlement intérieur et les principes scouts de l’OSN — Délégation Jemaat Shaim.'}
                        </span>
                      </label>

                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={acceptedDataProcessing}
                          onChange={(e) => {
                            setAcceptedDataProcessing(e.target.checked);
                            setDeclarationError(null);
                          }}
                          className="mt-0.5 w-4 h-4 accent-[#073B70] rounded shrink-0 cursor-pointer"
                        />
                        <span className="text-[12.5px] font-semibold text-[#1E293B] leading-relaxed">
                          {lang === 'ar'
                            ? 'أوافق على معالجة البيانات الشخصية والوثائق المرفقة لأغراض التسجيل والمتابعة الإدارية فقط.'
                            : 'J’autorise le traitement de mes données personnelles et pièces jointes à des fins d’adhésion uniquement.'}
                        </span>
                      </label>

                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={confirmedAccuracy}
                          onChange={(e) => {
                            setConfirmedAccuracy(e.target.checked);
                            setDeclarationError(null);
                          }}
                          className="mt-0.5 w-4 h-4 accent-[#073B70] rounded shrink-0 cursor-pointer"
                        />
                        <span className="text-[12.5px] font-semibold text-[#1E293B] leading-relaxed">
                          {lang === 'ar'
                            ? 'أؤكد أن جميع المعلومات والوثائق المدخلة صحيحة ومطابقة للواقع وأتحمل مسؤولية ذلك.'
                            : 'Je confirme l’exactitude de toutes les informations et pièces fournies dans ce formulaire.'}
                        </span>
                      </label>

                      {declarationError && renderFieldError(declarationError, 'pt-1')}
                    </div>
                  </div>
                )}

                {/* Official Desktop Action Footer Bar */}
                <div className="pt-3.5 border-t border-[var(--scout-border-subtle)] space-y-3">
                  {submitError && activeStep === 4 && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-[12.5px] font-bold text-red-800 flex items-center gap-2"
                    >
                      <AlertCircleIcon className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}
                  {activeStep > 1 ? (
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleGoToStep((activeStep - 1) as StepId)}
                        className="scout-btn scout-btn-outline min-h-[40px] px-5"
                      >
                        {isRtl ? (
                          <ArrowRightIcon className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <ArrowLeftIcon className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{lang === 'ar' ? 'السابق' : 'Précédent'}</span>
                      </button>

                      {activeStep < 4 ? (
                        <button
                          type="button"
                          onClick={handleNextStep}
                          className="scout-btn scout-btn-navy min-h-[40px] min-w-[205px]"
                        >
                          <span>{lang === 'ar' ? 'حفظ ومتابعة' : 'Enregistrer et continuer'}</span>
                          {isRtl ? (
                            <ArrowLeftIcon className="w-4 h-4 shrink-0" />
                          ) : (
                            <ArrowRightIcon className="w-4 h-4 shrink-0" />
                          )}
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={submitting}
                          className="scout-btn scout-btn-primary min-h-[40px] min-w-[250px]"
                        >
                          {submitting ? (
                            <SpinnerIcon className="w-4 h-4 animate-spin shrink-0" />
                          ) : (
                            <SendIcon className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            {submitting
                              ? t.submitting
                              : lang === 'ar'
                              ? 'تأكيد وإيداع الملف'
                              : 'Valider et déposer'}
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-row items-center justify-between gap-3">
                      <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--scout-text-muted)]">
                        <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          {lang === 'ar'
                            ? 'معطياتك محمية ومخصصة فقط للتسجيل الكشفي'
                            : 'Données protégées et réservées à l’inscription'}
                        </span>
                      </p>

                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="scout-btn scout-btn-navy min-w-[215px] min-h-[42px]"
                      >
                        <span>{lang === 'ar' ? 'حفظ ومتابعة' : 'Enregistrer et continuer'}</span>
                        {isRtl ? (
                          <ArrowLeftIcon className="w-4 h-4 shrink-0" />
                        ) : (
                          <ArrowRightIcon className="w-4 h-4 shrink-0" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Documents Downloads & Registration Procedures directly below the Electronic Form */}
        <RegistrationDocumentsSection
          lang={lang}
          seasonYear={seasonYear}
        />
      </div>

      {/* Inline Document Preview Modal */}
      {previewDoc &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewDoc(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-3xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl border border-[var(--scout-border)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 border-b border-[var(--scout-border-subtle)] bg-[#FAFBFD] flex items-center justify-between gap-2">
                <p className="font-[var(--font-display)] font-bold text-[15px] text-[#073B70] truncate">
                  {previewDoc.name}
                </p>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label={lang === 'ar' ? 'إغلاق المعاينة' : 'Fermer'}
                  className="w-8 h-8 rounded-full border border-[var(--scout-border)] flex items-center justify-center text-[#52657A] hover:text-red-700 cursor-pointer shrink-0"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-auto p-4 bg-[#F3F6FA] flex items-center justify-center">
                {previewDoc.mimeType.startsWith('image/') ? (
                  <img
                    src={previewDoc.dataUrl}
                    alt={previewDoc.name}
                    className="max-w-full max-h-[70dvh] rounded-lg shadow-sm object-contain"
                  />
                ) : (
                  <object
                    data={previewDoc.dataUrl}
                    type="application/pdf"
                    className="w-full h-[68dvh] rounded-lg border border-[var(--scout-border)] bg-white"
                  >
                    <p className="text-[13px] text-[#52657A] p-6 text-center">
                      {lang === 'ar'
                        ? 'معاينة PDF غير مدعومة في هذا المتصفح.'
                        : 'Aperçu PDF indisponible dans ce navigateur.'}
                    </p>
                  </object>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
      {showTutorial &&
        createPortal(
          <RegistrationVideoTutorial
            lang={lang}
            mode="modal"
            onClose={() => setShowTutorial(false)}
          />,
          document.body
        )}
    </section>
  );
}
