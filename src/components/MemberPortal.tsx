import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  DEFAULT_ACTIVITIES,
  DEFAULT_PORTAL_NEWS,
  EDUCATION_LEVELS_AR,
  EDUCATION_LEVELS_FR,
  LOCAL_CITIES,
  SENSITIVE_PROFILE_FIELDS,
  type ActivityCategory,
  type ActivityEnrollmentRecord,
  type Language,
  type MemberContentRecord,
  type MemberDocumentRecord,
  type MemberNotificationRecord,
  type MemberPortalFeed,
  type PortalActivityRecord,
  type PortalNewsRecord,
  type ProfileChangeRequestRecord,
  type RegistrationRecord,
  type SensitiveProfileField,
} from '../types/scout';
import {
  fetchMemberActivityEnrollments,
  fetchMemberDocuments,
  fetchMemberFeed,
  fetchMemberNotifications,
  fetchMemberProfile,
  fetchMemberProfileChangeRequests,
  getCachedMemberInitialState,
  markAllMemberNotificationsAsRead,
  markMemberNotificationAsRead,
  memberChangePassword,
  memberLogoutSession,
  submitMemberActivityEnrollment,
  submitMemberProfileChangeRequest,
  updateMemberProfile,
} from '../services/scoutService';
import { stageDisplayName } from '../utils/adminAnalytics';
import { classifyAudioSource, formatAudioTime } from '../utils/audioSource';
import { compressImageToThumbnail } from '../utils/portalHelpers';
import { PWAInstallButton } from './PWAInstallButton';
import { ScoutAlert } from './ScoutAlert';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BuildingIcon,
  CalendarIcon,
  CameraIcon,
  CheckCircleIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  GraduationCapIcon,
  LandmarkIcon,
  LockIcon,
  LogOutIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  PlayIcon,
  PauseIcon,
  PrinterIcon,
  RotateCcwIcon,
  SaveIcon,
  SearchIcon,
  SendIcon,
  ShieldCheckIcon,
  SolidCalendarEventsIcon,
  SolidDocumentIcon,
  SolidHikerFlagIcon,
  SolidMegaphoneIcon,
  SolidScoutAnthemIcon,
  SolidScoutDecreeIcon,
  SolidScoutDispatchIcon,
  SolidScoutPassportIcon,
  SpinnerIcon,
  StarIcon,
  TentIcon,
  UploadIcon,
  UserCircleIcon,
  UsersIcon,
  Volume2Icon,
} from './ScoutIcons';

interface MemberPortalProps {
  lang: Language;
  memberInfo: { username: string; trackingCode: string; fullName: string };
  initialNews?: PortalNewsRecord[];
  initialActivities?: PortalActivityRecord[];
  onLoggedOut: () => void;
}

type MemberTabId =
  | 'profile'
  | 'news'
  | 'decisions'
  | 'anthems'
  | 'activities'
  | 'notices'
  | 'notifications'
  | 'documents';

function safeExternalUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function formatDateDMY(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '-';
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function buildFallbackProfile(info: { username: string; trackingCode: string; fullName: string }): RegistrationRecord {
  const now = Date.now();
  return {
    trackingCode: info.trackingCode,
    fullName: info.fullName || info.username,
    birthDate: '',
    stage: 'kashaf',
    troop: 'فوج جمعة سحيم',
    phone: '',
    email: '',
    city: 'جمعة سحيم',
    educationLevel: '',
    hasPhoto: false,
    status: 'approved',
    createdAtMs: now,
    updatedAtMs: now,
  };
}

const ACTIVITY_CATEGORY_LABELS: Record<ActivityCategory | 'all', { ar: string; fr: string }> = {
  all: { ar: 'الكل', fr: 'Tout' },
  camp: { ar: 'مخيمات ورحلات', fr: 'Camps & sorties' },
  community: { ar: 'خدمة مجتمعية', fr: 'Service communautaire' },
  training: { ar: 'تكوين وتدريب', fr: 'Formation' },
  cultural: { ar: 'ثقافي وفني', fr: 'Culturel & artistique' },
};

export function MemberPortal({
  lang,
  memberInfo,
  initialNews = [],
  initialActivities = [],
  onLoggedOut,
}: MemberPortalProps) {
  const isAr = lang === 'ar';
  const photoRef = useRef<HTMLInputElement | null>(null);
  const editCardRef = useRef<HTMLElement | null>(null);
  const cachedState = useMemo(() => getCachedMemberInitialState(), []);

  const [activeTab, setActiveTab] = useState<MemberTabId>('profile');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profile, setProfile] = useState<RegistrationRecord>(
    () => cachedState.profile ?? buildFallbackProfile(memberInfo)
  );
  const [feed, setFeed] = useState<MemberPortalFeed>(() => ({
    news: cachedState.feed?.news ?? initialNews.filter((n) => n.isPublished),
    activities: cachedState.feed?.activities ?? initialActivities,
    notices: cachedState.feed?.notices ?? [],
    decisions: cachedState.feed?.decisions ?? [],
    anthems: cachedState.feed?.anthems ?? [],
  }));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activityCatFilter, setActivityCatFilter] = useState<ActivityCategory | 'all'>('all');

  // Anthems interactive player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [selectedAnthemId, setSelectedAnthemId] = useState<number>(0);
  const [isPlayingAnthem, setIsPlayingAnthem] = useState(false);
  const [anthemAudioTime, setAnthemAudioTime] = useState(0);
  const [anthemDuration, setAnthemDuration] = useState(0);
  const [anthemLoading, setAnthemLoading] = useState(false);
  const [anthemError, setAnthemError] = useState<string | null>(null);
  const [anthemMuted, setAnthemMuted] = useState(false);

  // Real QR Code, Notifications, Enrollments, Documents & Sensitive Profile Change Requests
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [notifications, setNotifications] = useState<MemberNotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [enrollments, setEnrollments] = useState<ActivityEnrollmentRecord[]>([]);
  const [enrollingId, setEnrollingId] = useState<number | null>(null);
  const [memberDocs, setMemberDocs] = useState<MemberDocumentRecord[]>([]);
  const [previewMemberDoc, setPreviewMemberDoc] = useState<MemberDocumentRecord | null>(null);
  const [changeRequests, setChangeRequests] = useState<ProfileChangeRequestRecord[]>([]);
  const [changeField, setChangeField] = useState<SensitiveProfileField>('troop');
  const [changeNewValue, setChangeNewValue] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [changeBusy, setChangeBusy] = useState(false);

  // Editable profile form (shown strictly on clicking "تعديل المعلومات")
  const [savingProfile, setSavingProfile] = useState(false);
  const [form, setForm] = useState(() => {
    const rec = cachedState.profile;
    return {
      phone: rec?.phone || '',
      whatsapp: rec?.whatsapp || '',
      email: rec?.email || '',
      city: rec?.city || 'جمعة سحيم',
      address: rec?.address || '',
      educationLevel: rec?.educationLevel || '',
      schoolName: rec?.schoolName || '',
      guardianName: rec?.guardianName || '',
      guardianPhone: rec?.guardianPhone || '',
      emergencyContactName: rec?.emergencyContactName || '',
      emergencyContactPhone: rec?.emergencyContactPhone || '',
      talent: rec?.talent || '',
      photoDataUrl: rec?.photoDataUrl || '',
    };
  });

  // Password change standalone card state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurPw, setShowCurPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Content detail modal
  const [readingContent, setReadingContent] = useState<{
    title: string;
    subtitle: string;
    body: string;
    imageUrl?: string;
    audioUrl?: string;
    kindLabel: string;
  } | null>(null);

  // Opt into Mobile-First compact scaling exclusively while Member Portal is active
  useEffect(() => {
    document.documentElement.setAttribute('data-mobile-first', 'true');
    return () => {
      document.documentElement.removeAttribute('data-mobile-first');
    };
  }, []);

  const hydrateForm = (rec: RegistrationRecord) => {
    setForm({
      phone: rec.phone || '',
      whatsapp: rec.whatsapp || '',
      email: rec.email || '',
      city: rec.city || '',
      address: rec.address || '',
      educationLevel: rec.educationLevel || '',
      schoolName: rec.schoolName || '',
      guardianName: rec.guardianName || '',
      guardianPhone: rec.guardianPhone || '',
      emergencyContactName: rec.emergencyContactName || '',
      emergencyContactPhone: rec.emergencyContactPhone || '',
      talent: rec.talent || '',
      photoDataUrl: rec.photoDataUrl || '',
    });
  };

  // Generate real QR code for the digital membership card
  useEffect(() => {
    const code = profile.trackingCode || memberInfo.trackingCode;
    if (!code || typeof window === 'undefined') return;
    const url = `${window.location.origin}/?track=${encodeURIComponent(code)}`;
    QRCode.toDataURL(url, {
      width: 120,
      margin: 1,
      color: { dark: '#073B70', light: '#FFFFFF' },
    })
      .then((data) => setQrDataUrl(data))
      .catch(() => {});
  }, [profile.trackingCode, memberInfo.trackingCode]);

  // Silent background sync without blocking spinner
  useEffect(() => {
    let active = true;
    Promise.all([
      fetchMemberProfile(),
      fetchMemberFeed(),
      fetchMemberNotifications().catch(() => ({ notifications: [], unreadCount: 0 })),
      fetchMemberActivityEnrollments().catch(() => []),
      fetchMemberDocuments().catch(() => []),
      fetchMemberProfileChangeRequests().catch(() => []),
    ])
      .then(([profileRes, feedRes, notifRes, enrList, docsList, reqList]) => {
        if (!active) return;
        if (profileRes?.profile) {
          setProfile(profileRes.profile);
          hydrateForm(profileRes.profile);
        }
        if (feedRes) {
          setFeed(feedRes);
        }
        setNotifications(notifRes.notifications);
        setUnreadCount(notifRes.unreadCount);
        setEnrollments(enrList);
        setMemberDocs(docsList);
        setChangeRequests(reqList);
      })
      .catch(() => {
        // Keep immediate cached/initial data if background refresh fails
      });
    return () => {
      active = false;
    };
  }, [memberInfo.trackingCode]);

  const handleMarkNotificationRead = async (id: number) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    await markMemberNotificationAsRead(id).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await markAllMemberNotificationsAsRead().catch(() => {});
  };

  const handleEnrollActivity = async (activityId: number) => {
    setEnrollingId(activityId);
    setError(null);
    setNotice(null);
    try {
      const created = await submitMemberActivityEnrollment(activityId);
      setEnrollments((prev) => [created, ...prev.filter((e) => e.activityId !== activityId)]);
      setNotice(
        isAr
          ? 'تم إرسال طلب المشاركة في النشاط بنجاح وهو قيد مراجعة الإدارة.'
          : 'Demande de participation envoyée à l’administration.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر إرسال طلب المشاركة.'
          : 'Impossible d’envoyer la demande.'
      );
    } finally {
      setEnrollingId(null);
    }
  };

  const handleSubmitProfileChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!changeNewValue.trim()) return;
    setChangeBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await submitMemberProfileChangeRequest({
        fieldName: changeField,
        newValue: changeNewValue.trim(),
        reason: changeReason.trim(),
      });
      setChangeRequests((prev) => [created, ...prev]);
      setChangeNewValue('');
      setChangeReason('');
      setNotice(
        isAr
          ? 'تم إرسال طلب تعديل البيانات الحساسة للإدارة بنجاح.'
          : 'Demande de modification envoyée.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر إرسال طلب التعديل.'
          : 'Impossible d’envoyer la demande.'
      );
    } finally {
      setChangeBusy(false);
    }
  };

  const handleLogout = async () => {
    await memberLogoutSession();
    onLoggedOut();
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const compressed = await compressImageToThumbnail(file);
    if (!compressed) {
      setError(
        isAr
          ? 'تعذر ضغط الصورة الشخصية. جرب صورة أصغر حجماً.'
          : "Impossible de compresser l'image."
      );
      return;
    }
    setForm((prev) => ({ ...prev, photoDataUrl: compressed }));
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateMemberProfile({
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim() || undefined,
        email: form.email.trim(),
        city: form.city.trim(),
        address: form.address.trim() || undefined,
        educationLevel: form.educationLevel.trim(),
        schoolName: form.schoolName.trim() || undefined,
        guardianName: form.guardianName.trim() || undefined,
        guardianPhone: form.guardianPhone.trim() || undefined,
        emergencyContactName: form.emergencyContactName.trim() || undefined,
        emergencyContactPhone: form.emergencyContactPhone.trim() || undefined,
        talent: form.talent.trim() || undefined,
        photoDataUrl: form.photoDataUrl || '',
      });
      setProfile(updated);
      hydrateForm(updated);
      setIsEditingProfile(false);
      setNotice(isAr ? 'تم حفظ التعديلات وتحديث معلوماتك بنجاح.' : 'Profil mis à jour avec succès.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر حفظ التعديلات. تحقق من صحة المعطيات.'
          : 'Impossible de sauvegarder vos modifications.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (newPassword.length < 6) {
      setPwMessage({
        type: 'error',
        text: isAr ? 'كلمة المرور الجديدة يجب أن تتكون من 6 أحرف على الأقل.' : 'Minimum 6 caractères.',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwMessage({
        type: 'error',
        text: isAr ? 'كلمتا المرور غير متطابقتين.' : 'Les mots de passe ne correspondent pas.',
      });
      return;
    }
    setPwBusy(true);
    try {
      await memberChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwMessage({
        type: 'success',
        text: isAr ? 'تم تحديث كلمة المرور بنجاح.' : 'Mot de passe mis à jour avec succès.',
      });
    } catch {
      setPwMessage({
        type: 'error',
        text: isAr ? 'كلمة المرور الحالية غير صحيحة.' : 'Mot de passe actuel incorrect.',
      });
    } finally {
      setPwBusy(false);
    }
  };

  const copyText = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setNotice(isAr ? 'تم نسخ النص بنجاح.' : 'Texte copié.');
    window.setTimeout(() => setNotice(null), 2200);
  };

  const openEditProfileCard = () => {
    hydrateForm(profile);
    setActiveTab('profile');
    setIsEditingProfile(true);
    window.setTimeout(() => {
      editCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  // Linked platform News & Announcements
  const linkedNews = useMemo<PortalNewsRecord[]>(() => {
    const map = new Map<number, PortalNewsRecord>();
    for (const item of initialNews) {
      if (item.isPublished) map.set(item.id, item);
    }
    for (const item of feed.news) {
      if (item.isPublished) map.set(item.id, item);
    }
    const merged = Array.from(map.values());
    if (merged.length > 0) return merged;
    return DEFAULT_PORTAL_NEWS.map((d, idx) => ({
      id: -(idx + 1),
      tagAr: d.tagAr,
      tagFr: d.tagFr,
      titleAr: d.titleAr,
      titleFr: d.titleFr,
      summaryAr: d.summaryAr,
      summaryFr: d.summaryFr,
      dateLabel: d.dateLabel,
      imageUrl: d.imageUrl,
      isCta: d.isCta,
      isPublished: true,
      createdAtMs: 0,
      updatedAtMs: 0,
    }));
  }, [feed.news, initialNews]);

  // Linked platform Activities
  const linkedActivities = useMemo<PortalActivityRecord[]>(() => {
    const map = new Map<number, PortalActivityRecord>();
    for (const item of initialActivities) {
      map.set(item.id, item);
    }
    for (const item of feed.activities) {
      map.set(item.id, item);
    }
    const merged = Array.from(map.values());
    if (merged.length > 0) return merged;
    return DEFAULT_ACTIVITIES.map((d, idx) => ({
      id: -(idx + 1),
      titleAr: d.titleAr,
      titleFr: d.titleFr,
      descriptionAr: d.descriptionAr,
      descriptionFr: d.descriptionFr,
      category: d.category,
      date: d.date,
      locationAr: d.locationAr,
      locationFr: d.locationFr,
      imageUrl: d.imageUrl,
      participantsCount: d.participantsCount,
      createdAtMs: 0,
      updatedAtMs: 0,
    }));
  }, [feed.activities, initialActivities]);

  // Default Scout Anthems lyrics if feed.anthems is empty (honest lyrics-only until admin attaches MP3/YouTube/Drive)
  const defaultAnthems: MemberContentRecord[] = useMemo(
    () => [
      {
        id: -101,
        kind: 'anthem',
        refNumber: '01',
        title: isAr ? 'النشيد الكشفي: لقد مضينا الى المعالي' : 'Hymne Scout: Nous marchons vers les sommets',
        body: isAr
          ? 'لقد مضينا إلى المعالي نبتغي المجد الأثيلا\nونشرنا لواء الحق مبشرين بفضيلة\nنحن جند الله نحيا للوطن\nنحن للأوطان فداء لا تهون\n\nعشت يا وطني حراً أبية\nيا مهبط الأحرار والزكية\nرايتنا تخفق بالمجد العظيم\nفوق الهضاب وفي العلياء العظيم'
          : 'Nous marchons vers les sommets cherchant la gloire...\nNous brandissons l’étendard de la vérité...\nNous sommes les soldats de la patrie.',
        dateLabel: '2026',
        categoryLabel: isAr ? 'نشيد رسمي' : 'Hymne officiel',
        audioUrl: undefined,
        isPublished: true,
        createdAtMs: 0,
        updatedAtMs: 0,
      },
      {
        id: -102,
        kind: 'anthem',
        refNumber: '02',
        title: isAr ? 'موكب الكشاف سائر' : 'Marche du Scout en route',
        body: isAr
          ? 'سيروا يا كشافة للأمجاد\nوازرعوا الخير في كل البلاد\nهمتنا تعلو فوق السحاب\nبالأخلاق نبلغ المنى والمراد\n\nنحمل مشعل النور المبين\nنخدم المجتمع في كل حين\nكشاف الوطن للعهد وفي\nنبني الغد المشرق الحنين'
          : 'Marchez scouts vers les gloires...\nPortez le flambeau de la lumière.',
        dateLabel: '2026',
        categoryLabel: isAr ? 'نشيد مسير' : 'Chant de marche',
        audioUrl: undefined,
        isPublished: true,
        createdAtMs: 0,
        updatedAtMs: 0,
      },
      {
        id: -103,
        kind: 'anthem',
        refNumber: '03',
        title: isAr ? 'مجموعة براعم الرحمن — نشيد المغرب بلادي' : 'Groupe Baraem — Hymne Maroc mon pays',
        body: isAr
          ? 'المغرب بلادي يا أصل الجود\nفيك نشأنا نحب الحدود\nبالحب والخير نمضي سوياً\nنحمي حمى الوطن المفدى أبدياً\n\nأشبال وزهرات في الميدان\nنرفع علم بلادي في الأوطان'
          : 'Maroc mon pays source de générosité...\nLouveteaux et Jeannettes sur le terrain.',
        dateLabel: '2026',
        categoryLabel: isAr ? 'نشيد البراعم' : 'Chant des Baraem',
        audioUrl: undefined,
        isPublished: true,
        createdAtMs: 0,
        updatedAtMs: 0,
      },
      {
        id: -104,
        kind: 'anthem',
        refNumber: '04',
        title: isAr ? 'يا وردة الطفولة والأمل' : 'Ô fleur de l’enfance et de l’espoir',
        body: isAr
          ? 'يا وردة الطفولة في ربوعنا\nيا زهرة تفتحت في ضلوعنا\nنسقيها بالحب وبالوفاء\nلكي تعطي أزكى وأبهى عطاء\n\nكشافنا الأغلى في كل مكان\nرمز الإخاء وعز الأوطان'
          : 'Ô fleur de l’enfance dans nos contrées...',
        dateLabel: '2026',
        categoryLabel: isAr ? 'نشيد تربوي' : 'Chant éducatif',
        audioUrl: undefined,
        isPublished: true,
        createdAtMs: 0,
        updatedAtMs: 0,
      },
    ],
    [isAr]
  );

  const mergedAnthems = useMemo(() => {
    return feed.anthems.length > 0 ? feed.anthems : defaultAnthems;
  }, [feed.anthems, defaultAnthems]);

  const activeAnthem = useMemo(() => {
    return mergedAnthems.find((a) => a.id === selectedAnthemId) || mergedAnthems[0] || defaultAnthems[0];
  }, [mergedAnthems, selectedAnthemId, defaultAnthems]);

  const activeAudioSource = useMemo(
    () => classifyAudioSource(activeAnthem?.audioUrl),
    [activeAnthem?.audioUrl]
  );

  // Reset playback state when active track changes
  useEffect(() => {
    setAnthemAudioTime(0);
    setAnthemDuration(0);
    setAnthemError(null);
    setAnthemLoading(false);
    const el = audioRef.current;
    if (!el) return;
    if (activeAudioSource.kind === 'audio') {
      el.src = activeAudioSource.src;
      el.load();
      if (isPlayingAnthem) {
        setAnthemLoading(true);
        el.play().catch(() => {
          setIsPlayingAnthem(false);
          setAnthemLoading(false);
          setAnthemError(
            isAr
              ? 'تعذر تشغيل الصوت تلقائياً. اضغط على زر التشغيل أو تحقق من صلاحية الرابط.'
              : 'Lecture impossible automatiquement. Cliquez sur Lecture ou vérifiez le lien.'
          );
        });
      }
    } else {
      el.pause();
      el.removeAttribute('src');
      setIsPlayingAnthem(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAnthem?.id, activeAudioSource.kind, activeAudioSource.kind === 'audio' ? activeAudioSource.src : '']);

  // Keep mute synced cleanly
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = anthemMuted;
    }
  }, [anthemMuted]);

  // Stop audio when leaving anthems tab
  useEffect(() => {
    if (activeTab !== 'anthems' && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingAnthem(false);
    }
  }, [activeTab]);

  const handleTogglePlayAnthem = () => {
    if (activeAudioSource.kind !== 'audio') return;
    const el = audioRef.current;
    if (!el) return;
    if (isPlayingAnthem) {
      el.pause();
      setIsPlayingAnthem(false);
      return;
    }
    setAnthemError(null);
    setAnthemLoading(true);
    if (!el.src || el.src !== activeAudioSource.src) {
      el.src = activeAudioSource.src;
      el.load();
    }
    el.play()
      .then(() => {
        setIsPlayingAnthem(true);
        setAnthemLoading(false);
      })
      .catch(() => {
        setIsPlayingAnthem(false);
        setAnthemLoading(false);
        setAnthemError(
          isAr
            ? 'تعذر تشغيل هذا الملف الصوتي مباشرة داخل المتصفح. قد يكون الرابط غير مباشر أو محمياً.'
            : 'Impossible de lire ce fichier audio directement dans le navigateur.'
        );
      });
  };

  const handleSelectAnthem = (anthem: MemberContentRecord, autoPlay = true) => {
    setAnthemError(null);
    if (anthem.id === activeAnthem.id) {
      if (classifyAudioSource(anthem.audioUrl).kind === 'audio') {
        handleTogglePlayAnthem();
      }
      return;
    }
    setSelectedAnthemId(anthem.id);
    const src = classifyAudioSource(anthem.audioUrl);
    setIsPlayingAnthem(autoPlay && src.kind === 'audio');
  };

  const filterBySearch = <
    T extends { title?: string; body?: string; titleAr?: string; summaryAr?: string; descriptionAr?: string }
  >(
    list: T[]
  ): T[] => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => {
      const hay = [item.title, item.body, item.titleAr, item.summaryAr, item.descriptionAr]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  };

  const filteredNews = useMemo(() => filterBySearch(linkedNews), [linkedNews, searchQuery]);
  const filteredNotices = useMemo(() => filterBySearch(feed.notices), [feed.notices, searchQuery]);
  const filteredDecisions = useMemo(() => filterBySearch(feed.decisions), [feed.decisions, searchQuery]);
  const filteredAnthems = useMemo(() => filterBySearch(mergedAnthems), [mergedAnthems, searchQuery]);
  const filteredActivities = useMemo(() => {
    const searched = filterBySearch(linkedActivities);
    return activityCatFilter === 'all'
      ? searched
      : searched.filter((a) => a.category === activityCatFilter);
  }, [linkedActivities, searchQuery, activityCatFilter]);

  // Combined Latest Activities & Announcements for bottom 3-column table
  const latestItems = useMemo(() => {
    const items: Array<{
      key: string;
      title: string;
      date: string;
      body: string;
      subtitle: string;
      imageUrl?: string;
      kindLabel: string;
      icon: typeof TentIcon;
    }> = [];

    for (const act of linkedActivities.slice(0, 2)) {
      const title = isAr ? act.titleAr : act.titleFr || act.titleAr;
      const body = isAr ? act.descriptionAr : act.descriptionFr || act.descriptionAr;
      const loc = isAr ? act.locationAr : act.locationFr || act.locationAr;
      items.push({
        key: `act-${act.id}`,
        title,
        date: act.date || '-',
        body,
        subtitle: [act.date, loc].filter(Boolean).join(' · '),
        imageUrl: act.imageUrl,
        kindLabel: isAr ? 'نشاط كشفي' : 'Activité scoute',
        icon: act.category === 'camp' ? TentIcon : SolidHikerFlagIcon,
      });
    }

    for (const n of linkedNews.slice(0, 2)) {
      if (items.length >= 4) break;
      const title = isAr ? n.titleAr : n.titleFr || n.titleAr;
      const body = isAr ? n.summaryAr : n.summaryFr || n.summaryAr;
      const tag = isAr ? n.tagAr : n.tagFr || n.tagAr;
      items.push({
        key: `news-${n.id}`,
        title,
        date: n.dateLabel || '-',
        body,
        subtitle: [tag, n.dateLabel].filter(Boolean).join(' · '),
        imageUrl: n.imageUrl,
        kindLabel: tag,
        icon: SolidMegaphoneIcon,
      });
    }

    return items.slice(0, 4);
  }, [linkedActivities, linkedNews, isAr]);

  const educationLevels = isAr ? EDUCATION_LEVELS_AR : EDUCATION_LEVELS_FR;

  // Navigation Tabs matching exact sequence
  const navItems: Array<{
    id: MemberTabId;
    labelAr: string;
    labelFr: string;
    count?: number;
    icon: typeof SolidScoutPassportIcon;
  }> = [
    {
      id: 'profile',
      labelAr: 'الملف الشخصي',
      labelFr: 'Mon profil',
      icon: SolidScoutPassportIcon,
    },
    {
      id: 'news',
      labelAr: 'الأخبار والإعلانات',
      labelFr: 'Actualités',
      count: linkedNews.length,
      icon: SolidMegaphoneIcon,
    },
    {
      id: 'decisions',
      labelAr: 'قرارات المنظمة',
      labelFr: 'Décisions',
      count: feed.decisions.length,
      icon: SolidScoutDecreeIcon,
    },
    {
      id: 'anthems',
      labelAr: 'الأناشيد الكشفية',
      labelFr: 'Chants scouts',
      count: mergedAnthems.length,
      icon: SolidScoutAnthemIcon,
    },
    {
      id: 'activities',
      labelAr: 'الأنشطة والمشاركات',
      labelFr: 'Activités',
      count: linkedActivities.length,
      icon: SolidHikerFlagIcon,
    },
    {
      id: 'notices',
      labelAr: 'الإخبارات',
      labelFr: 'Avis officiels',
      count: feed.notices.length,
      icon: SolidScoutDispatchIcon,
    },
    {
      id: 'notifications',
      labelAr: 'الإشعارات',
      labelFr: 'Notifications',
      count: unreadCount > 0 ? unreadCount : undefined,
      icon: SolidScoutDispatchIcon,
    },
    {
      id: 'documents',
      labelAr: 'الوثائق والشهادات',
      labelFr: 'Documents',
      count: memberDocs.length > 0 ? memberDocs.length : undefined,
      icon: SolidDocumentIcon,
    },
  ];

  // 4 equal Stat Cards matching the clean centered anatomy of the reference screenshot
  const statCards = [
    {
      key: 'activities',
      label: isAr ? 'الأنشطة الكشفية' : 'Activités scoutes',
      value: String(linkedActivities.length),
      icon: SolidHikerFlagIcon,
      accent: 'navy' as const,
      onClick: () => {
        setActiveTab('activities');
        setSearchQuery('');
      },
    },
    {
      key: 'news',
      label: isAr ? 'الأخبار والإعلانات' : 'Actualités & annonces',
      value: String(linkedNews.length),
      icon: SolidMegaphoneIcon,
      accent: 'orange' as const,
      onClick: () => {
        setActiveTab('news');
        setSearchQuery('');
      },
    },
    {
      key: 'notices',
      label: isAr ? 'الإخبارات والقرارات' : 'Avis & décisions',
      value: String(feed.notices.length + feed.decisions.length),
      icon: SolidScoutDispatchIcon,
      accent: 'navy' as const,
      onClick: () => {
        setActiveTab('notices');
        setSearchQuery('');
      },
    },
    {
      key: 'status',
      label: isAr ? 'الحالة والانخراط' : 'Statut adhésion',
      value: isAr ? 'نشط' : 'Actif',
      icon: SolidScoutPassportIcon,
      accent: 'orange' as const,
      onClick: () => {
        setActiveTab('profile');
        setSearchQuery('');
      },
    },
  ];

  // Exact 2-column field pairs for the "المعلومات الشخصية" card
  const personalInfoFields = [
    {
      icon: UserCircleIcon,
      label: isAr ? 'الاسم الكامل' : 'Nom complet',
      value: profile.fullName || '-',
      ltr: false,
    },
    {
      icon: MailIcon,
      label: isAr ? 'البريد الإلكتروني' : 'Email',
      value: profile.email || '-',
      ltr: true,
    },
    {
      icon: CalendarIcon,
      label: isAr ? 'تاريخ الميلاد' : 'Date de naissance',
      value: profile.birthDate || '-',
      ltr: true,
    },
    {
      icon: PhoneIcon,
      label: isAr ? 'رقم الهاتف' : 'Téléphone',
      value: profile.phone || '-',
      ltr: true,
    },
    {
      icon: MapPinIcon,
      label: isAr ? 'المدينة والعنوان' : 'Ville & adresse',
      value: [profile.city, profile.address].filter(Boolean).join(' - ') || '-',
      ltr: false,
    },
    {
      icon: GraduationCapIcon,
      label: isAr ? 'المستوى الدراسي' : 'Niveau scolaire',
      value: profile.educationLevel || '-',
      ltr: false,
    },
    {
      icon: LandmarkIcon,
      label: isAr ? 'المؤسسة التعليمية' : 'Établissement',
      value: profile.schoolName || '-',
      ltr: false,
    },
    {
      icon: UsersIcon,
      label: isAr ? 'ولي الأمر' : 'Tuteur légal',
      value: profile.guardianName || '-',
      ltr: false,
    },
    {
      icon: PhoneIcon,
      label: isAr ? 'هاتف ولي الأمر / واتساب' : 'Tél. tuteur / WhatsApp',
      value: [profile.guardianPhone, profile.whatsapp].filter(Boolean).join(' / ') || '-',
      ltr: true,
    },
    {
      icon: ShieldCheckIcon,
      label: isAr ? 'جهة اتصال الطوارئ' : 'Contact d’urgence',
      value:
        [profile.emergencyContactName, profile.emergencyContactPhone].filter(Boolean).join(' · ') ||
        '-',
      ltr: false,
    },
    {
      icon: StarIcon,
      label: isAr ? 'الموهبة أو المجال' : 'Talent ou domaine',
      value: profile.talent || '-',
      ltr: false,
    },
  ];

  const renderContentCards = (
    items: MemberContentRecord[],
    kindLabel: string,
    emptyText: string,
    CardIcon: typeof SolidScoutDispatchIcon,
    showAudio = false
  ) => {
    if (items.length === 0) {
      return (
        <div className="bg-white border border-[#DCE4EE] rounded-2xl shadow-xs p-8 text-center space-y-2">
          <div className="w-11 h-11 rounded-full bg-[#EBF2FA] text-[#073B70] flex items-center justify-center mx-auto">
            <CardIcon className="w-5 h-5" />
          </div>
          <p className="font-[var(--font-display)] font-bold text-[14px] text-[#073B70]">
            {emptyText}
          </p>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[12px] font-bold text-[#C4550B] hover:underline cursor-pointer"
            >
              {isAr ? 'إعادة ضبط البحث' : 'Réinitialiser'}
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
        {items.map((item) => {
          const audioHref = safeExternalUrl(item.audioUrl);
          const subtitle = [item.refNumber, item.categoryLabel, item.dateLabel].filter(Boolean).join(' · ');
          return (
            <article
              key={item.id}
              className="scout-glass-card-dark scout-top-accent-hover flex flex-col justify-between overflow-hidden"
            >
              <div className="scout-accent-bar" />
              <div className="p-4 space-y-2 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2E8] border border-[#FCD9B8] px-2.5 py-0.5 text-[11px] font-[var(--font-display)] font-bold text-[#C4550B]">
                    <CardIcon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.categoryLabel || kindLabel}</span>
                  </span>
                  {item.refNumber && (
                    <span className="font-mono text-[10.5px] font-bold text-[#073B70]/70 tabular-nums shrink-0" dir="ltr">
                      {item.refNumber}
                    </span>
                  )}
                </div>
                {item.dateLabel && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52657A] tabular-nums">
                    <SolidCalendarEventsIcon className="w-3 h-3 text-[#F47721]" />
                    <span>{item.dateLabel}</span>
                  </p>
                )}
                <h3 className="font-[var(--font-display)] font-extrabold text-[14px] sm:text-[15px] text-[#073B70] leading-snug">
                  {item.title}
                </h3>
                <p className="text-[12.5px] text-[#475569] leading-relaxed line-clamp-4 whitespace-pre-line">
                  {item.body}
                </p>
              </div>

              <div className="no-print px-4 py-2.5 border-t border-[#E2E8F0]/80 bg-white/50 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setReadingContent({
                      title: item.title,
                      subtitle,
                      body: item.body,
                      audioUrl: audioHref ?? undefined,
                      kindLabel,
                    })
                  }
                  className="scout-btn scout-btn-navy min-h-[32px] px-3 text-[11.5px] rounded-full"
                >
                  <EyeIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'قراءة التفاصيل' : 'Lire'}</span>
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText(`${item.title}\n\n${item.body}`)}
                    title={isAr ? 'نسخ' : 'Copier'}
                    aria-label={isAr ? 'نسخ' : 'Copier'}
                    className="w-8 h-8 rounded-full border border-[#CBD5E1] bg-white/90 text-[#073B70] hover:border-[#F47721] hover:text-[#C4550B] inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <CopyIcon className="w-3.5 h-3.5" />
                  </button>
                  {showAudio && audioHref && (
                    <a
                      href={audioHref}
                      target="_blank"
                      rel="noreferrer"
                      title={isAr ? 'استماع' : 'Écouter'}
                      aria-label={isAr ? 'استماع' : 'Écouter'}
                      className="w-8 h-8 rounded-full border border-[#F47721]/35 bg-[#FEF2E8] text-[#C4550B] hover:bg-[#F47721] hover:text-white inline-flex items-center justify-center transition-colors"
                    >
                      <Volume2Icon className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-[calc(100dvh-60px)] scout-section-canvas relative overflow-x-hidden flex flex-col justify-between">
      <div className="absolute inset-0 zellij-pattern opacity-[0.03] pointer-events-none" aria-hidden="true" />
      <div className="scout-edge-accent scout-edge-accent-top" aria-hidden="true" />
      <div className="scout-edge-accent scout-edge-accent-bottom" aria-hidden="true" />
      {/* Main Centered Container */}
      <div className="relative z-10 w-full max-w-[980px] mx-auto px-3 py-4 sm:px-5 sm:py-6 space-y-3.5 sm:space-y-4">
        {/* ==================== TOP OFFICIAL PORTAL HEADER ==================== */}
        <header className="no-print flex items-center justify-between gap-2 pt-1">
          {/* Official Organization Logo + Name (Start) */}
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/assets/aistudio/emblem_osn_opt.webp"
              alt={isAr ? 'منظمة الكشاف الوطني' : 'OSN'}
              width={42}
              height={42}
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-cover border border-[#DCE4EE] bg-white shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <p className="font-[var(--font-display)] font-extrabold text-[11.5px] sm:text-[13px] text-[#073B70] leading-tight truncate">
                {isAr ? 'المنظمة الكشفية الوطنية' : 'Organisation Scout'}
              </p>
              <p className="text-[10px] sm:text-[11px] font-bold text-[#C4550B] leading-tight truncate">
                {isAr ? 'مندوبية جمعة سحيم' : 'Délégation Jemaat Shaim'}
              </p>
            </div>
          </div>

          {/* Center Main Title with Horizontal Lines */}
          <div className="hidden sm:flex flex-col items-center text-center shrink-0">
            <h1 className="font-[var(--font-display)] font-black text-[20px] md:text-[23px] text-[#073B70] leading-none">
              {isAr ? 'حساب المنخرط' : 'Compte adhérent'}
            </h1>
            <div className="flex items-center gap-2.5 mt-1.5">
              <span className="h-px w-10 bg-[#CBD5E1]" />
              <span className="text-[12px] font-bold text-[#243B53]">
                {isAr ? 'منظمة الكشاف الوطني' : 'Scout National'}
              </span>
              <span className="h-px w-10 bg-[#CBD5E1]" />
            </div>
          </div>

          {/* Compact Logout Button (End) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              title={isAr ? 'تسجيل الخروج' : 'Déconnexion'}
              aria-label={isAr ? 'تسجيل الخروج' : 'Déconnexion'}
              className="inline-flex items-center gap-1.5 min-h-[32px] sm:min-h-[34px] px-2.5 sm:px-3 rounded-full border border-[#DCE4EE] bg-white text-[#073B70] hover:border-[#F47721] hover:text-[#C4550B] text-[11.5px] font-bold shadow-xs transition-colors cursor-pointer"
            >
              <LogOutIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
              <span>{isAr ? 'خروج' : 'Quitter'}</span>
            </button>
          </div>
        </header>

        {/* Mobile Title Row (clean centered header on narrow phones) */}
        <div className="sm:hidden text-center space-y-1 -mt-1">
          <h1 className="font-[var(--font-display)] font-black text-[18px] text-[#073B70] leading-tight">
            {isAr ? 'حساب المنخرط' : 'Compte adhérent'}
          </h1>
          <div className="flex items-center justify-center gap-2">
            <span className="h-px w-8 bg-[#CBD5E1]" />
            <span className="text-[11px] font-bold text-[#C4550B]">
              {isAr ? 'منظمة الكشاف الوطني' : 'Scout National'}
            </span>
            <span className="h-px w-8 bg-[#CBD5E1]" />
          </div>
        </div>

        {/* Feedback Alerts */}
        {error && (
          <ScoutAlert variant="error" onDismiss={() => setError(null)} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
            {error}
          </ScoutAlert>
        )}
        {notice && (
          <ScoutAlert variant="success" onDismiss={() => setNotice(null)} dismissLabel={isAr ? 'إغلاق' : 'Fermer'}>
            {notice}
          </ScoutAlert>
        )}

        {/* ==================== 1. بطاقة المنخرط الرئيسية الفوق ==================== */}
        <section className="print-card scout-card overflow-hidden">
          <div className="scout-accent-bar" />
          <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-5">
            {/* Start Zone: Avatar + Name + Code + Core Scout Info */}
            <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#EEF2F7] border border-[#DCE4EE] overflow-hidden flex items-center justify-center shrink-0">
                {profile.photoDataUrl ? (
                  <img
                    src={profile.photoDataUrl}
                    alt={profile.fullName || memberInfo.fullName}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <img
                    src="/assets/aistudio/emblem_osn_opt.webp"
                    alt={isAr ? 'شعار منظمة الكشاف الوطني' : 'Logo OSN'}
                    className="w-11 h-11 sm:w-14 sm:h-14 rounded-full object-cover"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <h2 className="font-[var(--font-display)] font-black text-[16px] sm:text-[19px] text-[#073B70] leading-snug break-words">
                  {profile.fullName || memberInfo.fullName}
                </h2>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] sm:text-[12.5px] text-[#243B53]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#073B70]">
                    <SolidScoutPassportIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                    <span>{isAr ? 'رقم المنخرط :' : 'Code :'}</span>
                    <span dir="ltr" className="font-mono tabular-nums">
                      {profile.trackingCode || memberInfo.trackingCode}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(profile.trackingCode || memberInfo.trackingCode)}
                    title={isAr ? 'نسخ الرقم' : 'Copier'}
                    aria-label={isAr ? 'نسخ الرقم' : 'Copier'}
                    className="no-print text-[#52657A] hover:text-[#F47721] cursor-pointer"
                  >
                    <CopyIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] sm:text-[12px] text-[#52657A]">
                  <span className="inline-flex items-center gap-1">
                    <BuildingIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
                    <span>{stageDisplayName(profile.stage, lang)}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <UsersIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                    <span>{profile.troop || '-'}</span>
                  </span>
                  {profile.phone && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums" dir="ltr">
                        {profile.phone}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Vertical Divider on Desktop */}
            <div className="h-px w-full md:h-16 md:w-px bg-[#E2E8F0] shrink-0" />

            {/* End Zone: Real QR Code + Active Status Pill + Dates + 2 Action Buttons */}
            <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 md:w-[255px] shrink-0">
              <div className="flex items-center gap-3">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={isAr ? 'رمز QR للبطاقة الرقمية' : 'QR Code carte membre'}
                    width={64}
                    height={64}
                    className="w-16 h-16 rounded-lg border border-[#DCE4EE] bg-white p-1 shrink-0"
                  />
                )}
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#073B70] text-white px-2.5 py-1 text-[11.5px] font-extrabold shadow-xs">
                    <CheckIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                    <span>{isAr ? 'منخرط نشط' : 'Adhérent actif'}</span>
                  </div>
                  <div className="flex flex-col gap-0.5 text-[10.5px] sm:text-[11px] text-[#475569] tabular-nums">
                    <p className="inline-flex items-center gap-1 truncate">
                      <CalendarIcon className="w-3 h-3 text-[#073B70] shrink-0" />
                      <span>
                        {isAr ? 'الانخراط:' : 'Adhésion:'}{' '}
                        <strong className="text-[#073B70]">{formatDateDMY(profile.createdAtMs)}</strong>
                      </span>
                    </p>
                    <p className="inline-flex items-center gap-1 truncate">
                      <RotateCcwIcon className="w-3 h-3 text-[#F47721] shrink-0" />
                      <span>
                        {isAr ? 'التحديث:' : 'MAJ:'}{' '}
                        <strong className="text-[#073B70]">{formatDateDMY(profile.updatedAtMs)}</strong>
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="no-print grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={openEditProfileCard}
                  className="scout-btn scout-btn-primary min-h-[34px] px-2.5 text-[11.5px] rounded-lg w-full"
                >
                  <PencilIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'تعديل المعلومات' : 'Modifier'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="scout-btn scout-btn-outline min-h-[34px] px-2.5 text-[11.5px] rounded-lg w-full"
                >
                  <PrinterIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'طباعة البطاقة' : 'Imprimer'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 2. أربع بطاقات إحصائيات (2x2 فالهاتف، 4x1 فالحاسوب) ==================== */}
        <section
          aria-label={isAr ? 'إحصائيات المنخرط' : 'Statistiques'}
          className="no-print grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3"
        >
          {statCards.map((card) => {
            const Icon = card.icon;
            const isOrange = card.accent === 'orange';
            return (
              <button
                key={card.key}
                type="button"
                onClick={card.onClick}
                className="scout-card scout-top-accent-hover px-3 py-3.5 sm:py-4 min-h-[92px] sm:min-h-[108px] flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer"
              >
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center border shrink-0 ${
                    isOrange
                      ? 'bg-[#FEF2E8] border-[#FCD9B8] text-[#F47721]'
                      : 'bg-[#EBF2FA] border-[#C9D8EA] text-[#073B70]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="font-[var(--font-display)] font-black text-[18px] sm:text-[22px] text-[#073B70] leading-none tabular-nums mt-0.5">
                  {card.value}
                </span>
                <span className="text-[11px] sm:text-[12px] font-bold text-[#475569] leading-tight">
                  {card.label}
                </span>
              </button>
            );
          })}
        </section>

        {/* ==================== 3. شريط التبويبات الأفقي الموحد ==================== */}
        <div className="no-print scout-card p-1.5">
          <div
            role="tablist"
            aria-label={isAr ? 'أقسام البوابة' : 'Navigation'}
            className="flex flex-nowrap overflow-x-auto scout-tabs-scroll items-center divide-x divide-x-reverse divide-[#E2E8F0]"
          >
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`member-tab-${tab.id}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearchQuery('');
                  }}
                  className={`min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3 text-[11.5px] sm:text-[12px] font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#073B70] text-white rounded-lg shadow-xs'
                      : 'text-[#073B70] hover:bg-[#F3F6FA]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F47721]' : 'text-[#073B70]'}`} />
                  <span>{isAr ? tab.labelAr : tab.labelFr}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`text-[10.5px] tabular-nums ${
                        active ? 'text-white/80' : 'text-[#64748B]'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ==================== 4. محتوى القسم النشط ==================== */}
        {activeTab === 'profile' ? (
          <div className="space-y-3 sm:space-y-4">
            {/* بطاقة المعلومات الشخصية: رأس أزرق غامق + 2-column حقول بصناديق رمادية فاتحة */}
            <article className="print-card scout-card overflow-hidden">
              <div className="scout-accent-bar" />
              <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <UserCircleIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                  <h2 className="font-[var(--font-display)] font-extrabold text-[14px] sm:text-[15px] truncate">
                    {isAr ? 'المعلومات الشخصية' : 'Informations personnelles'}
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-white/80 tabular-nums shrink-0" dir="ltr">
                  @{memberInfo.username}
                </span>
              </div>

              <div className="p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {personalInfoFields.map((field) => {
                  const FieldIcon = field.icon;
                  return (
                    <div key={field.label} className="space-y-1">
                      <div className="flex items-center gap-1.5 px-0.5">
                        <FieldIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
                        <span className="text-[12px] sm:text-[12.5px] font-bold text-[#073B70]">
                          {field.label}
                        </span>
                      </div>
                      <div
                        className={`bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg px-3 py-2 text-[12px] sm:text-[13px] font-semibold text-[#1E293B] min-h-[36px] flex items-center justify-center sm:justify-start break-words ${
                          field.ltr ? 'font-mono tabular-nums' : ''
                        }`}
                        dir={field.ltr ? 'ltr' : undefined}
                      >
                        {field.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* بطاقة تعديل المعلومات (مخفية افتراضياً، تظهر عند الضغط على تعديل المعلومات) */}
            {isEditingProfile && (
              <article
                ref={editCardRef}
                className="no-print scout-card overflow-hidden scout-step-panel"
              >
                <div className="scout-accent-bar" />
                <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PencilIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                    <h2 className="font-[var(--font-display)] font-extrabold text-[14px] sm:text-[15px]">
                      {isAr ? 'تعديل المعلومات' : 'Modifier mes informations'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(false)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 text-white px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <CloseIcon className="w-3 h-3 shrink-0" />
                    <span>{isAr ? 'إلغاء' : 'Annuler'}</span>
                  </button>
                </div>

                <form onSubmit={handleSaveProfile} className="p-3.5 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="w-12 h-14 rounded-lg bg-white border border-[#DCE4EE] overflow-hidden flex items-center justify-center shrink-0">
                      {form.photoDataUrl ? (
                        <img src={form.photoDataUrl} alt="" className="w-full h-full object-cover object-top" />
                      ) : (
                        <img
                          src="/assets/aistudio/emblem_osn_opt.webp"
                          alt=""
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      )}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <p className="text-[12px] font-bold text-[#073B70]">
                        {isAr ? 'تغيير الصورة الشخصية' : 'Changer la photo de profil'}
                      </p>
                      <input ref={photoRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                      <button
                        type="button"
                        onClick={() => photoRef.current?.click()}
                        className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[11.5px]"
                      >
                        <UploadIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{isAr ? 'تغيير الصورة الشخصية' : 'Choisir une photo'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="scout-label">{isAr ? 'رقم الهاتف' : 'Téléphone'}</label>
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        className="scout-input text-left"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'رقم واتساب' : 'WhatsApp'}</label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={form.whatsapp}
                        onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
                        className="scout-input text-left"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'البريد الإلكتروني' : 'Email'}</label>
                      <input
                        type="email"
                        required
                        dir="ltr"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        className="scout-input text-left"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'المدينة / الجماعة' : 'Ville / Commune'}</label>
                      <input
                        type="text"
                        required
                        list="member-city-list"
                        value={form.city}
                        onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                        className="scout-input"
                      />
                      <datalist id="member-city-list">
                        {LOCAL_CITIES.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="scout-label">{isAr ? 'العنوان' : 'Adresse'}</label>
                      <input
                        type="text"
                        value={form.address}
                        onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                        className="scout-input"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'المستوى الدراسي' : 'Niveau scolaire'}</label>
                      <input
                        type="text"
                        required
                        list="member-edu-list"
                        value={form.educationLevel}
                        onChange={(e) => setForm((f) => ({ ...f, educationLevel: e.target.value }))}
                        className="scout-input"
                      />
                      <datalist id="member-edu-list">
                        {educationLevels.map((lv) => (
                          <option key={lv} value={lv} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'المؤسسة التعليمية' : 'Établissement'}</label>
                      <input
                        type="text"
                        value={form.schoolName}
                        onChange={(e) => setForm((f) => ({ ...f, schoolName: e.target.value }))}
                        className="scout-input"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'ولي الأمر' : 'Tuteur légal'}</label>
                      <input
                        type="text"
                        value={form.guardianName}
                        onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))}
                        className="scout-input"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'هاتف ولي الأمر' : 'Tél. tuteur'}</label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={form.guardianPhone}
                        onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))}
                        className="scout-input text-left"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'جهة اتصال للطوارئ' : 'Contact d’urgence'}</label>
                      <input
                        type="text"
                        value={form.emergencyContactName}
                        onChange={(e) => setForm((f) => ({ ...f, emergencyContactName: e.target.value }))}
                        className="scout-input"
                      />
                    </div>

                    <div>
                      <label className="scout-label">{isAr ? 'هاتف الطوارئ' : 'Tél. urgence'}</label>
                      <input
                        type="tel"
                        dir="ltr"
                        value={form.emergencyContactPhone}
                        onChange={(e) => setForm((f) => ({ ...f, emergencyContactPhone: e.target.value }))}
                        className="scout-input text-left"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="scout-label">{isAr ? 'الموهبة أو المجال' : 'Talent ou domaine'}</label>
                      <input
                        type="text"
                        value={form.talent}
                        onChange={(e) => setForm((f) => ({ ...f, talent: e.target.value }))}
                        className="scout-input"
                      />
                    </div>
                  </div>

                  <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="scout-btn scout-btn-outline min-h-[36px] px-4 w-full sm:w-auto text-[12px] rounded-lg"
                    >
                      {isAr ? 'إلغاء' : 'Annuler'}
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="scout-btn scout-btn-primary min-h-[36px] px-5 w-full sm:w-auto text-[12px] rounded-lg"
                    >
                      {savingProfile ? (
                        <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <SaveIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{isAr ? 'حفظ التعديلات' : 'Enregistrer'}</span>
                    </button>
                  </div>
                </form>
              </article>
            )}

            {/* بطاقة آخر الأنشطة والأخبار */}
            <section className="no-print scout-card overflow-hidden">
              <div className="scout-accent-bar" />
              <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <SolidMegaphoneIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                  <h2 className="font-[var(--font-display)] font-extrabold text-[14px] sm:text-[15px] truncate">
                    {isAr ? 'آخر الأنشطة والأخبار' : 'Dernières activités et actualités'}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('news')}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-[#F47721] text-white px-2.5 py-0.5 text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
                >
                  <span>{isAr ? 'عرض الكل' : 'Voir tout'}</span>
                  {isAr ? <ArrowLeftIcon className="w-3 h-3" /> : <ArrowRightIcon className="w-3 h-3" />}
                </button>
              </div>

              <div className="p-3.5 sm:p-4 space-y-2.5">
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg grid grid-cols-3 divide-x divide-x-reverse divide-[#E2E8F0] py-2 px-2 text-[11.5px] sm:text-[12.5px] font-bold text-[#073B70]">
                  <div className="flex items-center justify-center gap-1.5">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
                    <span>{isAr ? 'التاريخ' : 'Date'}</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5">
                    <StarIcon className="w-3.5 h-3.5 text-[#F47721] shrink-0" />
                    <span>{isAr ? 'نوع النشاط' : 'Type'}</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5">
                    <FileTextIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
                    <span>{isAr ? 'التفاصيل' : 'Détails'}</span>
                  </div>
                </div>

                {latestItems.length === 0 ? (
                  <div className="py-7 text-center space-y-1.5 text-[#52657A]">
                    <FileTextIcon className="w-8 h-8 text-[#073B70]/50 mx-auto" />
                    <p className="text-[12.5px] font-bold">
                      {isAr ? 'لا توجد أنشطة حاليا' : 'Aucune activité pour le moment'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5ECF4]">
                    {latestItems.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setReadingContent({
                            title: item.title,
                            subtitle: item.subtitle,
                            body: item.body,
                            imageUrl: item.imageUrl,
                            kindLabel: item.kindLabel,
                          })
                        }
                        className="w-full grid grid-cols-3 items-center gap-2 py-2.5 px-2 text-[11.5px] sm:text-[12.5px] hover:bg-[#F8FAFC] rounded-lg transition-colors cursor-pointer group"
                      >
                        <span className="font-mono font-semibold text-[#52657A] text-center tabular-nums truncate" dir="ltr">
                          {item.date}
                        </span>
                        <span className="font-bold text-[#C4550B] text-center truncate">
                          {item.kindLabel}
                        </span>
                        <span className="font-bold text-[#073B70] text-center truncate group-hover:text-[#F47721] transition-colors">
                          {item.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* بطاقة تغيير كلمة المرور */}
            <article className="no-print scout-card overflow-hidden">
              <div className="scout-accent-bar" />
              <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3 flex items-center gap-2">
                <LockIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                <h2 className="font-[var(--font-display)] font-extrabold text-[14px] sm:text-[15px]">
                  {isAr ? 'تغيير كلمة المرور' : 'Changer le mot de passe'}
                </h2>
              </div>

              <form onSubmit={handlePasswordChange} className="p-3.5 sm:p-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="scout-label">{isAr ? 'الحالية' : 'Actuel'}</label>
                    <div className="relative" dir="ltr">
                      <input
                        type={showCurPw ? 'text' : 'password'}
                        dir="ltr"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="scout-input pr-8 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurPw((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1.5 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                        aria-label={showCurPw ? 'Hide' : 'Show'}
                      >
                        {showCurPw ? <EyeOffIcon className="w-3.5 h-3.5" /> : <EyeIcon className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="scout-label">{isAr ? 'الجديدة' : 'Nouveau'}</label>
                    <div className="relative" dir="ltr">
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        dir="ltr"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="scout-input pr-8 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1.5 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                        aria-label={showNewPw ? 'Hide' : 'Show'}
                      >
                        {showNewPw ? <EyeOffIcon className="w-3.5 h-3.5" /> : <EyeIcon className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="scout-label">{isAr ? 'التأكيد' : 'Confirmer'}</label>
                    <div className="relative" dir="ltr">
                      <input
                        type={showConfirmPw ? 'text' : 'password'}
                        dir="ltr"
                        required
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="scout-input pr-8 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1.5 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                        aria-label={showConfirmPw ? 'Hide' : 'Show'}
                      >
                        {showConfirmPw ? <EyeOffIcon className="w-3.5 h-3.5" /> : <EyeIcon className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {pwMessage && (
                  <ScoutAlert variant={pwMessage.type === 'success' ? 'success' : 'error'}>
                    {pwMessage.text}
                  </ScoutAlert>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <PWAInstallButton lang={lang} />
                  <button
                    type="submit"
                    disabled={pwBusy}
                    className="scout-btn scout-btn-navy min-h-[36px] px-4 w-full sm:w-auto text-[12px] rounded-lg"
                  >
                    {pwBusy && <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />}
                    <span>{isAr ? 'تحديث كلمة المرور' : 'Mettre à jour le mot de passe'}</span>
                  </button>
                </div>
              </form>
            </article>

            {/* بطاقة طلب تعديل البيانات الحساسة (تخضع لموافقة الإدارة) */}
            <article className="no-print scout-card overflow-hidden">
              <div className="scout-accent-bar" />
              <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3 flex items-center gap-2">
                <ShieldCheckIcon className="w-4 h-4 text-[#F47721] shrink-0" />
                <h2 className="font-[var(--font-display)] font-extrabold text-[14px] sm:text-[15px]">
                  {isAr ? 'طلب تعديل بيانات حساسة' : 'Demande de modification sensible'}
                </h2>
              </div>
              <div className="p-3.5 sm:p-5 space-y-4">
                <form onSubmit={handleSubmitProfileChange} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <div>
                    <label className="scout-label">{isAr ? 'البيان المراد تعديله' : 'Champ à modifier'}</label>
                    <select
                      value={changeField}
                      onChange={(e) => setChangeField(e.target.value as SensitiveProfileField)}
                      className="scout-input"
                    >
                      {SENSITIVE_PROFILE_FIELDS.map((f) => (
                        <option key={f.key} value={f.key}>
                          {isAr ? f.ar : f.fr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'القيمة الجديدة المطلوبة *' : 'Nouvelle valeur *'}</label>
                    <input
                      type="text"
                      required
                      value={changeNewValue}
                      onChange={(e) => setChangeNewValue(e.target.value)}
                      placeholder={isAr ? 'أدخل القيمة الجديدة...' : 'Nouvelle valeur...'}
                      className="scout-input"
                    />
                  </div>
                  <div>
                    <label className="scout-label">{isAr ? 'سبب التعديل (اختياري)' : 'Motif (optionnel)'}</label>
                    <input
                      type="text"
                      value={changeReason}
                      onChange={(e) => setChangeReason(e.target.value)}
                      placeholder={isAr ? 'مثال: تصحيح خطأ إملائي' : 'Ex : correction'}
                      className="scout-input"
                    />
                  </div>
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={changeBusy}
                      className="scout-btn scout-btn-primary min-h-[36px] px-4 text-[12px] rounded-lg"
                    >
                      {changeBusy ? (
                        <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <SendIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{isAr ? 'إرسال الطلب للإدارة' : 'Envoyer la demande'}</span>
                    </button>
                  </div>
                </form>

                {changeRequests.length > 0 && (
                  <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                    <p className="text-[12px] font-bold text-[#073B70]">
                      {isAr ? 'سجل طلباتك السابقة:' : 'Historique de vos demandes :'}
                    </p>
                    <div className="space-y-1.5">
                      {changeRequests.map((req) => {
                        const meta = SENSITIVE_PROFILE_FIELDS.find((f) => f.key === req.fieldName);
                        return (
                          <div
                            key={req.id}
                            className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                          >
                            <div>
                              <strong className="text-[#073B70]">
                                {meta ? (isAr ? meta.ar : meta.fr) : req.fieldName}:
                              </strong>{' '}
                              <span className="text-slate-500">{req.oldValue || '—'}</span> →{' '}
                              <strong className="text-[#073B70]">{req.newValue}</strong>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                req.status === 'approved'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : req.status === 'rejected'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {req.status === 'approved'
                                ? isAr
                                  ? 'مقبول'
                                  : 'Approuvé'
                                : req.status === 'rejected'
                                ? isAr
                                  ? 'مرفوض'
                                  : 'Refusé'
                                : isAr
                                ? 'قيد المراجعة'
                                : 'En attente'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </article>
          </div>
        ) : activeTab === 'anthems' ? (
          /* ==================== ANTHEMS TAB (مشغّل الأناشيد المصلح) ==================== */
          <div className="space-y-4">
            <article className="scout-card overflow-hidden">
              <div className="scout-accent-bar" />
              {/* Header */}
              <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <SolidScoutAnthemIcon className="w-5 h-5 text-[#F47721] shrink-0" />
                  <h2 className="font-[var(--font-display)] font-black text-[16px] sm:text-[18px] truncate">
                    {isAr ? 'الأناشيد الكشفية' : 'Chants scouts'}
                  </h2>
                </div>
                <span className="text-[11px] font-mono bg-[#F47721] text-white px-2.5 py-0.5 rounded-full font-bold shrink-0">
                  {activeAudioSource.kind === 'youtube'
                    ? 'YOUTUBE'
                    : activeAudioSource.kind === 'gdrive'
                    ? 'DRIVE AUDIO'
                    : activeAudioSource.kind === 'audio'
                    ? 'MP3 AUDIO'
                    : isAr
                    ? 'كلمات'
                    : 'PAROLES'}
                </span>
              </div>

              {/* Active Audio / Video Player Box */}
              <div className="p-4 sm:p-5 bg-white/75 border-b border-[#E2E8F0] space-y-3.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <span className="inline-flex items-center rounded-full bg-[#FEF2E8] border border-[#FCD9B8] px-2.5 py-0.5 text-[11px] font-bold text-[#C4550B] mb-1">
                      {activeAnthem.categoryLabel || (isAr ? 'نشيد كشفي' : 'Chant scout')}
                    </span>
                    <p className="font-[var(--font-display)] font-extrabold text-[15px] sm:text-[17px] text-[#073B70] truncate">
                      {activeAnthem.refNumber ? `${activeAnthem.refNumber}. ` : ''}
                      {activeAnthem.title}
                    </p>
                  </div>
                  {activeAudioSource.kind === 'audio' && (
                    <div className="flex items-center gap-1.5 font-mono text-xs text-[#475569] tabular-nums shrink-0 bg-[#F1F5F9] px-2.5 py-1 rounded-full border border-[#DCE4EE]">
                      <span>{formatAudioTime(anthemAudioTime)}</span>
                      <span>/</span>
                      <span>{anthemDuration > 0 ? formatAudioTime(anthemDuration) : '--:--'}</span>
                    </div>
                  )}
                </div>

                {/* Embedded YouTube Player */}
                {activeAudioSource.kind === 'youtube' && (
                  <div className="space-y-2">
                    <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-950 border border-[#DCE4EE] shadow-sm">
                      <iframe
                        key={activeAudioSource.embedUrl}
                        src={activeAudioSource.embedUrl}
                        title={activeAnthem.title}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                    <div className="flex justify-end">
                      <a
                        href={activeAudioSource.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11.5px] font-bold text-[#C4550B] hover:underline"
                      >
                        {isAr ? 'فتح على YouTube ↗' : 'Ouvrir sur YouTube ↗'}
                      </a>
                    </div>
                  </div>
                )}

                {/* Embedded Google Drive Player */}
                {activeAudioSource.kind === 'gdrive' && (
                  <div className="space-y-2">
                    <div className="w-full rounded-xl overflow-hidden bg-white border border-[#DCE4EE] shadow-sm">
                      <iframe
                        key={activeAudioSource.embedUrl}
                        src={activeAudioSource.embedUrl}
                        title={activeAnthem.title}
                        className="w-full h-[140px] border-0"
                        allow="autoplay"
                      />
                    </div>
                    <div className="flex justify-end">
                      <a
                        href={activeAudioSource.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11.5px] font-bold text-[#C4550B] hover:underline"
                      >
                        {isAr ? 'فتح الملف في نافذة جديدة ↗' : 'Ouvrir dans un onglet ↗'}
                      </a>
                    </div>
                  </div>
                )}

                {/* Direct HTML5 Audio Player (MP3 / OGG / WAV / M4A / uploaded file) */}
                {activeAudioSource.kind === 'audio' && (
                  <div className="space-y-3">
                    {/* Interactive Seek Bar */}
                    <input
                      type="range"
                      min={0}
                      max={anthemDuration > 0 ? anthemDuration : 100}
                      step={0.5}
                      value={anthemDuration > 0 ? Math.min(anthemAudioTime, anthemDuration) : 0}
                      disabled={anthemDuration <= 0}
                      aria-label={isAr ? 'شريط التقديم الصوتي' : 'Progression audio'}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setAnthemAudioTime(next);
                        if (audioRef.current) {
                          audioRef.current.currentTime = next;
                        }
                      }}
                      className="w-full accent-[#F47721] cursor-pointer h-2 rounded-full"
                    />

                    {/* Player Controls Bar */}
                    <div className="bg-white border border-[#DCE4EE] rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xs">
                      <div className="flex items-center gap-2 text-[#073B70]">
                        <button
                          type="button"
                          onClick={() => {
                            const idx = mergedAnthems.findIndex((a) => a.id === activeAnthem.id);
                            const prev = mergedAnthems[(idx - 1 + mergedAnthems.length) % mergedAnthems.length];
                            handleSelectAnthem(prev, true);
                          }}
                          className="w-9 h-9 rounded-full hover:bg-[#F3F6FA] flex items-center justify-center text-[#073B70] cursor-pointer"
                          title={isAr ? 'النشيد السابق' : 'Précédent'}
                        >
                          <ArrowRightIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleTogglePlayAnthem}
                          disabled={anthemLoading}
                          className="w-11 h-11 rounded-full bg-[#F47721] text-white hover:bg-[#E06512] flex items-center justify-center shadow-[0_6px_16px_rgba(244,119,33,0.35)] cursor-pointer transition-transform active:scale-95"
                          aria-label={isPlayingAnthem ? 'Pause' : 'Play'}
                        >
                          {anthemLoading ? (
                            <SpinnerIcon className="w-5 h-5 animate-spin" />
                          ) : isPlayingAnthem ? (
                            <PauseIcon className="w-5 h-5" />
                          ) : (
                            <PlayIcon className="w-5 h-5 ms-0.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const idx = mergedAnthems.findIndex((a) => a.id === activeAnthem.id);
                            const next = mergedAnthems[(idx + 1) % mergedAnthems.length];
                            handleSelectAnthem(next, true);
                          }}
                          className="w-9 h-9 rounded-full hover:bg-[#F3F6FA] flex items-center justify-center text-[#073B70] cursor-pointer"
                          title={isAr ? 'النشيد الموالي' : 'Suivant'}
                        >
                          <ArrowLeftIcon className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAnthemMuted((m) => !m)}
                          className={`inline-flex items-center gap-1.5 text-[11.5px] font-bold px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                            anthemMuted
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          <Volume2Icon className="w-3.5 h-3.5" />
                          <span>
                            {anthemMuted
                              ? isAr
                                ? 'مكتوم'
                                : 'Muet'
                              : anthemLoading
                              ? isAr
                                ? 'جاري التحميل...'
                                : 'Chargement...'
                              : isPlayingAnthem
                              ? isAr
                                ? 'يشتغل الآن'
                                : 'Lecture'
                              : isAr
                              ? 'جاهز للتشغيل'
                              : 'Prêt'}
                          </span>
                        </button>
                        {!activeAudioSource.isDataUrl && (
                          <a
                            href={activeAudioSource.src}
                            target="_blank"
                            rel="noreferrer"
                            className="hidden sm:inline-flex items-center text-[11px] font-bold text-[#073B70] hover:text-[#C4550B]"
                          >
                            {isAr ? 'فتح ↗' : 'Ouvrir ↗'}
                          </a>
                        )}
                      </div>
                    </div>

                    {anthemError && (
                      <ScoutAlert variant="warning">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>{anthemError}</span>
                          {!activeAudioSource.isDataUrl && (
                            <a
                              href={activeAudioSource.src}
                              target="_blank"
                              rel="noreferrer"
                              className="scout-btn scout-btn-primary min-h-[28px] px-3 text-[11px]"
                            >
                              {isAr ? 'فتح الرابط مباشرة' : 'Ouvrir le lien'}
                            </a>
                          )}
                        </div>
                      </ScoutAlert>
                    )}
                  </div>
                )}

                {/* Lyrics-Only Honest Notice */}
                {activeAudioSource.kind === 'none' && (
                  <div className="rounded-xl bg-[#FFF8F2] border border-[#FCD9B8] px-4 py-3 flex items-center gap-2.5 text-[12.5px] font-semibold text-[#C4550B]">
                    <Volume2Icon className="w-4 h-4 shrink-0 opacity-75" />
                    <span>
                      {isAr
                        ? 'هذا النشيد متوفر حالياً بالكلمات فقط. يمكن للإدارة إرفاق ملف MP3 أو رابط YouTube / Google Drive من لوحة التحكم لتشغيله هنا.'
                        : 'Ce chant est actuellement disponible en paroles uniquement. L’administration peut joindre un MP3 ou lien YouTube / Drive.'}
                    </span>
                  </div>
                )}

                {/* Lyrics Section */}
                <div className="bg-white/95 border border-[#DCE4EE] rounded-xl p-4 sm:p-5 max-h-[260px] overflow-y-auto space-y-2 shadow-2xs">
                  <p className="text-[11.5px] font-bold text-[#C4550B]">
                    {isAr ? 'كلمات النشيد الكشفي' : 'Paroles de l’hymne'}
                  </p>
                  <p className="text-[14px] sm:text-[14.5px] leading-[2.0] text-[#1E293B] whitespace-pre-line font-[var(--font-display)]">
                    {activeAnthem.body}
                  </p>
                </div>
              </div>

              {/* Real HTML5 Audio Element controlled safely via audioRef */}
              <audio
                ref={audioRef}
                preload="metadata"
                onLoadedMetadata={(e) => {
                  const dur = (e.currentTarget as HTMLAudioElement).duration;
                  if (Number.isFinite(dur) && dur > 0) setAnthemDuration(dur);
                }}
                onCanPlay={() => setAnthemLoading(false)}
                onWaiting={() => {
                  if (isPlayingAnthem) setAnthemLoading(true);
                }}
                onPlaying={() => {
                  setAnthemLoading(false);
                  setIsPlayingAnthem(true);
                  setAnthemError(null);
                }}
                onPause={() => setIsPlayingAnthem(false)}
                onTimeUpdate={(e) => {
                  setAnthemAudioTime((e.currentTarget as HTMLAudioElement).currentTime);
                }}
                onEnded={() => {
                  const idx = mergedAnthems.findIndex((a) => a.id === activeAnthem.id);
                  const next = mergedAnthems[(idx + 1) % mergedAnthems.length];
                  if (next && next.id !== activeAnthem.id && classifyAudioSource(next.audioUrl).kind === 'audio') {
                    setSelectedAnthemId(next.id);
                    setIsPlayingAnthem(true);
                  } else {
                    setIsPlayingAnthem(false);
                  }
                }}
                onError={() => {
                  setAnthemLoading(false);
                  setIsPlayingAnthem(false);
                  if (activeAudioSource.kind === 'audio') {
                    setAnthemError(
                      isAr
                        ? 'تعذر تحميل الملف الصوتي. تأكد من أن الرابط مباشر وقابل للتشغيل (MP3 / OGG / M4A).'
                        : 'Erreur de chargement du fichier audio. Vérifiez que le lien est valide.'
                    );
                  }
                }}
              />

              {/* Playlist of Anthems */}
              <div className="divide-y divide-[#E2E8F0]/80 bg-white/70">
                {mergedAnthems.map((anthem) => {
                  const isSelected = anthem.id === activeAnthem.id;
                  const rowSource = classifyAudioSource(anthem.audioUrl);
                  return (
                    <button
                      key={anthem.id}
                      type="button"
                      onClick={() => handleSelectAnthem(anthem, true)}
                      className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EBF2FA]/90 text-[#073B70] border-s-4 border-[#F47721]'
                          : 'text-[#1E293B] hover:bg-white/90'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                            isSelected ? 'bg-[#F47721] text-white' : 'bg-[#E2E8F0] text-[#52657A]'
                          }`}
                        >
                          {anthem.refNumber || '♪'}
                        </span>
                        <div className="min-w-0">
                          <p className="font-[var(--font-display)] font-bold text-[13.5px] sm:text-[14px] truncate">
                            {anthem.title}
                          </p>
                          <p className="text-[11px] text-[#52657A] truncate">
                            {anthem.categoryLabel || (isAr ? 'نشيد كشفي' : 'Chant scout')}
                            {rowSource.kind !== 'none'
                              ? rowSource.kind === 'youtube'
                                ? ' · YouTube'
                                : rowSource.kind === 'gdrive'
                                ? ' · Google Drive'
                                : isAr
                                ? ' · صوت مرفق'
                                : ' · Audio'
                              : isAr
                              ? ' · كلمات فقط'
                              : ' · Paroles'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSelected && isPlayingAnthem ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                            <span>{isAr ? 'يشتغل الآن' : 'Lecture'}</span>
                          </span>
                        ) : rowSource.kind !== 'none' ? (
                          <span className="w-8 h-8 rounded-full bg-[#FEF2E8] border border-[#FCD9B8] text-[#C4550B] inline-flex items-center justify-center">
                            <PlayIcon className="w-3.5 h-3.5 ms-0.5" />
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#64748B]">
                            {isAr ? 'قراءة' : 'Lire'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </article>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Search Bar */}
            <div className="no-print scout-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-3.5 py-2.5">
              <div className="relative flex-1 w-full sm:max-w-md">
                <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'بحث سريع في هذا القسم...' : 'Rechercher...'}
                  className="scout-input ps-8 min-h-[34px] text-[12px]"
                />
              </div>
              {activeTab === 'activities' && (
                <div className="flex flex-nowrap overflow-x-auto scout-tabs-scroll items-center gap-1.5 pb-0.5 sm:pb-0">
                  {(['all', 'camp', 'community', 'training', 'cultural'] as const).map((cat) => {
                    const active = activityCatFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActivityCatFilter(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#073B70] border-[#073B70] text-white'
                            : 'bg-white border-[#DCE4EE] text-[#243B53] hover:border-[#F47721]'
                        }`}
                      >
                        {isAr ? ACTIVITY_CATEGORY_LABELS[cat].ar : ACTIVITY_CATEGORY_LABELS[cat].fr}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {activeTab === 'news' ? (
              filteredNews.length === 0 ? (
                <div className="bg-white border border-[#DCE4EE] rounded-2xl shadow-xs p-8 text-center text-[13px] text-[#52657A]">
                  {isAr ? 'لا توجد أخبار أو إعلانات مطابقة للبحث.' : 'Aucune actualité trouvée.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
                  {filteredNews.map((news) => {
                    const title = isAr ? news.titleAr : news.titleFr || news.titleAr;
                    const tag = isAr ? news.tagAr : news.tagFr || news.tagAr;
                    const summary = isAr ? news.summaryAr : news.summaryFr || news.summaryAr;
                    return (
                      <article
                        key={news.id}
                        className="scout-glass-card-dark scout-top-accent-hover overflow-hidden flex flex-col justify-between"
                      >
                        {news.imageUrl ? (
                          <div className="aspect-[16/9] bg-[#EDF3FA] overflow-hidden shrink-0">
                            <img
                              src={news.imageUrl}
                              alt={title}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="scout-accent-bar" />
                        )}

                        <div className="p-4 flex flex-col justify-between gap-3 flex-1">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[#475569] tabular-nums flex-wrap">
                              <span className="rounded-full bg-[#FEF2E8] border border-[#FCD9B8] px-2.5 py-0.5 font-[var(--font-display)] font-bold text-[#C4550B]">
                                {tag}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <SolidCalendarEventsIcon className="w-3 h-3 text-[#64748B]" />
                                {news.dateLabel}
                              </span>
                            </div>
                            <h3 className="font-[var(--font-display)] font-extrabold text-[14.5px] text-[#073B70] leading-snug">
                              {title}
                            </h3>
                            <p className="text-[12.5px] text-[#475569] leading-relaxed line-clamp-3">
                              {summary}
                            </p>
                          </div>

                          <div className="no-print pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setReadingContent({
                                  title,
                                  subtitle: [tag, news.dateLabel].filter(Boolean).join(' · '),
                                  body: summary,
                                  imageUrl: news.imageUrl,
                                  kindLabel: isAr ? 'خبر وإعلان' : 'Actualité',
                                })
                              }
                              className="scout-btn scout-btn-navy min-h-[32px] px-3.5 text-[11.5px] rounded-full"
                            >
                              <EyeIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'قراءة الإعلان' : 'Lire'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(`${title}\n\n${summary}`)}
                              title={isAr ? 'نسخ' : 'Copier'}
                              aria-label={isAr ? 'نسخ' : 'Copier'}
                              className="w-8 h-8 rounded-full border border-[#CBD5E1] bg-white/90 text-[#073B70] hover:border-[#F47721] hover:text-[#C4550B] inline-flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <CopyIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            ) : activeTab === 'notices' ? (
              renderContentCards(
                filteredNotices,
                isAr ? 'إخبار رسمي' : 'Avis officiel',
                isAr ? 'لا توجد إخبارات منشورة للمنخرطين حالياً.' : 'Aucun avis publié.',
                SolidScoutDispatchIcon
              )
            ) : activeTab === 'decisions' ? (
              renderContentCards(
                filteredDecisions,
                isAr ? 'قرار تنظيمي' : 'Décision officielle',
                isAr ? 'لا توجد قرارات منشورة حالياً.' : 'Aucune décision publiée.',
                SolidScoutDecreeIcon
              )
            ) : activeTab === 'notifications' ? (
              <div className="scout-card overflow-hidden">
                <div className="scout-accent-bar" />
                <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3 flex items-center justify-between gap-2">
                  <span className="font-[var(--font-display)] font-extrabold text-[14px]">
                    {isAr ? `الإشعارات (${unreadCount} غير مقروء)` : `Notifications (${unreadCount})`}
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-bold bg-white/15 hover:bg-[#F47721] px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                    >
                      {isAr ? 'تحديد الكل كمقروء' : 'Tout marquer lu'}
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="p-8 text-center text-[13px] text-[#52657A]">
                    {isAr ? 'لا توجد إشعارات حالياً.' : 'Aucune notification pour le moment.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-4 flex items-start justify-between gap-3 ${
                          n.isRead ? 'bg-white' : 'bg-[#FFF9F4]'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            {!n.isRead && (
                              <span className="w-2 h-2 rounded-full bg-[#F47721] shrink-0" />
                            )}
                            <p className="font-bold text-[13.5px] text-[#073B70]">
                              {isAr ? n.titleAr : n.titleFr || n.titleAr}
                            </p>
                          </div>
                          <p className="text-[12.5px] text-[#334E68] leading-relaxed">
                            {isAr ? n.bodyAr : n.bodyFr || n.bodyAr}
                          </p>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {new Date(n.createdAtMs).toLocaleString(isAr ? 'ar-MA' : 'fr-FR')}
                          </p>
                        </div>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkNotificationRead(n.id)}
                            className="scout-btn scout-btn-outline min-h-[30px] px-2.5 text-[11px] shrink-0"
                          >
                            {isAr ? 'مقروء' : 'Lu'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'documents' ? (
              <div className="scout-card overflow-hidden">
                <div className="scout-accent-bar" />
                <div className="bg-gradient-to-l from-[#073B70] to-[#0B4F94] text-white px-4 py-3">
                  <span className="font-[var(--font-display)] font-extrabold text-[14px]">
                    {isAr ? `الوثائق والشهادات الصادرة (${memberDocs.length})` : `Mes documents et certificats (${memberDocs.length})`}
                  </span>
                </div>
                {memberDocs.length === 0 ? (
                  <p className="p-8 text-center text-[13px] text-[#52657A]">
                    {isAr ? 'لا توجد شهادات أو وثائق صادرة لحسابك بعد.' : 'Aucun document émis pour le moment.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {memberDocs.map((doc) => (
                      <div key={doc.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-[#073B70]/10 text-[#073B70] flex items-center justify-center shrink-0">
                            <FileTextIcon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[13.5px] text-[#073B70] truncate">
                              {isAr ? doc.titleAr : doc.titleFr || doc.titleAr}
                            </p>
                            <p className="text-[11px] text-[#52657A]">
                              {doc.fileName} · {new Date(doc.createdAtMs).toLocaleDateString(isAr ? 'ar-MA' : 'fr-FR')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewMemberDoc(doc)}
                            className="scout-btn scout-btn-outline min-h-[32px] px-2.5 text-[11.5px]"
                          >
                            <EyeIcon className="w-3.5 h-3.5" />
                            <span>{isAr ? 'معاينة' : 'Voir'}</span>
                          </button>
                          <a
                            href={doc.fileDataUrl}
                            download={doc.fileName}
                            className="scout-btn scout-btn-primary min-h-[32px] px-2.5 text-[11.5px]"
                          >
                            <DownloadIcon className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تحميل' : 'Télécharger'}</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : filteredActivities.length === 0 ? (
              <div className="bg-white border border-[#DCE4EE] rounded-2xl shadow-xs p-8 text-center text-[13px] text-[#52657A]">
                {isAr ? 'لا توجد أنشطة منشورة ضمن هذا التصنيف.' : 'Aucune activité trouvée.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
                {filteredActivities.map((item) => {
                  const title = isAr ? item.titleAr : item.titleFr || item.titleAr;
                  const desc = isAr ? item.descriptionAr : item.descriptionFr || item.descriptionAr;
                  const location = isAr ? item.locationAr : item.locationFr || item.locationAr;
                  const catLabel = isAr
                    ? ACTIVITY_CATEGORY_LABELS[item.category]?.ar ?? item.category
                    : ACTIVITY_CATEGORY_LABELS[item.category]?.fr ?? item.category;

                  return (
                    <article
                      key={item.id}
                      onClick={() =>
                        setReadingContent({
                          title,
                          subtitle: [catLabel, item.date, location].filter(Boolean).join(' · '),
                          body: desc,
                          imageUrl: item.imageUrl,
                          kindLabel: isAr ? 'نشاط كشفي' : 'Activité scoute',
                        })
                      }
                      className="scout-card scout-top-accent-hover overflow-hidden flex flex-col w-full cursor-pointer group"
                    >
                      <div className="relative aspect-[16/10] bg-gradient-to-br from-[#073B70] to-[#0A4B8D] overflow-hidden shrink-0">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-white/75 gap-1">
                            <CameraIcon className="w-7 h-7 opacity-75" />
                            <span className="text-[11px] font-semibold">
                              {isAr ? 'نشاط كشفي' : 'Activité scoute'}
                            </span>
                          </div>
                        )}
                        <span className="absolute top-3 start-3 px-2.5 py-1 rounded-md text-[11px] font-bold border shadow-xs bg-white/95 text-[#073B70] border-white/80">
                          {catLabel}
                        </span>
                      </div>

                      <div className="p-4 flex flex-col flex-1 justify-between gap-2.5">
                        <div className="space-y-1">
                          <h3 className="font-[var(--font-display)] font-extrabold text-[14.5px] text-[#073B70] leading-snug line-clamp-2">
                            {title}
                          </h3>
                          <p className="text-[12px] text-[#52657A] leading-relaxed line-clamp-3">
                            {desc}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-[#E5ECF4] flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#52657A]">
                          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                            {item.date && (
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <CalendarIcon className="w-3 h-3 text-[#F47721] shrink-0" />
                                <span>{item.date}</span>
                              </span>
                            )}
                            {location && (
                              <span className="inline-flex items-center gap-1 truncate max-w-[150px]">
                                <MapPinIcon className="w-3 h-3 text-[#073B70] shrink-0" />
                                <span className="truncate">{location}</span>
                              </span>
                            )}
                          </div>
                          {item.participantsCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-[#073B70] font-bold tabular-nums shrink-0">
                              <UsersIcon className="w-3.5 h-3.5 text-[#0A4B8D] shrink-0" />
                              <span>{item.participantsCount}</span>
                            </span>
                          )}
                        </div>

                        {item.id > 0 && (() => {
                          const existing = enrollments.find((e) => e.activityId === item.id);
                          if (existing) {
                            return (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className={`mt-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold text-center border ${
                                  existing.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : existing.status === 'rejected'
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {existing.status === 'approved'
                                  ? isAr
                                    ? '✓ مشاركتك مقبولة'
                                    : '✓ Participation confirmée'
                                  : existing.status === 'rejected'
                                  ? isAr
                                    ? 'تم رفض طلب المشاركة'
                                    : 'Demande refusée'
                                  : isAr
                                  ? 'طلب المشاركة قيد المراجعة'
                                  : 'Demande en attente'}
                              </div>
                            );
                          }
                          return (
                            <button
                              type="button"
                              disabled={enrollingId === item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEnrollActivity(item.id);
                              }}
                              className="no-print mt-1 scout-btn scout-btn-primary min-h-[34px] w-full justify-center text-[11.5px] rounded-lg"
                            >
                              {enrollingId === item.id ? (
                                <SpinnerIcon className="w-3.5 h-3.5 animate-spin shrink-0" />
                              ) : (
                                <CheckCircleIcon className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{isAr ? 'طلب الانخراط في النشاط' : 'Demander à participer'}</span>
                            </button>
                          );
                        })()}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reading / Detail Modal */}
      {readingContent &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-[#052A52]/70 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setReadingContent(null)}
          >
            <div
              className="bg-white border border-[#DCE4EE] rounded-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="scout-accent-bar" />
              {readingContent.imageUrl && (
                <div className="aspect-[16/9] bg-[#073B70] overflow-hidden shrink-0">
                  <img
                    src={readingContent.imageUrl}
                    alt={readingContent.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5ECF4] bg-[#F8FAFC] flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11.5px] font-bold text-[#C4550B]">
                    {readingContent.kindLabel}
                    {readingContent.subtitle ? ` · ${readingContent.subtitle}` : ''}
                  </p>
                  <h3 className="font-[var(--font-display)] font-extrabold text-[17px] sm:text-[18.5px] text-[#073B70] mt-0.5">
                    {readingContent.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReadingContent(null)}
                  aria-label={isAr ? 'إغلاق' : 'Fermer'}
                  className="w-8 h-8 rounded-full border border-[#DCE4EE] flex items-center justify-center text-[#52657A] hover:text-[#073B70] hover:bg-white cursor-pointer shrink-0"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 sm:p-5 overflow-y-auto flex-1 text-[14px] sm:text-[14.5px] leading-[1.9] text-[#243B53] whitespace-pre-line">
                {readingContent.body}
              </div>
              <div className="px-4 sm:px-5 py-3 border-t border-[#E5ECF4] bg-[#F8FAFC] flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(`${readingContent.title}\n\n${readingContent.body}`)}
                    className="scout-btn scout-btn-outline min-h-[34px] px-3 text-[12px] rounded-lg"
                  >
                    <CopyIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'نسخ النص' : 'Copier'}</span>
                  </button>
                  {readingContent.audioUrl && (
                    <a
                      href={readingContent.audioUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="scout-btn scout-btn-primary min-h-[34px] px-3 text-[12px] rounded-lg"
                    >
                      <Volume2Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{isAr ? 'تشغيل الصوت / الفيديو' : 'Audio / Vidéo'}</span>
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setReadingContent(null)}
                  className="scout-btn scout-btn-navy min-h-[34px] px-4 text-[12px] rounded-lg"
                >
                  {isAr ? 'إغلاق' : 'Fermer'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      {/* Member Document Preview Modal */}
      {previewMemberDoc &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[105] bg-slate-950/80 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewMemberDoc(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <p className="font-bold text-[14px] text-[#073B70] truncate">
                  {isAr ? previewMemberDoc.titleAr : previewMemberDoc.titleFr || previewMemberDoc.titleAr}
                </p>
                <div className="flex items-center gap-2">
                  <a
                    href={previewMemberDoc.fileDataUrl}
                    download={previewMemberDoc.fileName}
                    className="scout-btn scout-btn-primary min-h-[32px] px-3 text-[12px]"
                  >
                    <DownloadIcon className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تحميل' : 'Télécharger'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewMemberDoc(null)}
                    className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                  >
                    <CloseIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 bg-slate-100 p-4 overflow-auto flex items-center justify-center min-h-[340px]">
                {previewMemberDoc.mimeType === 'application/pdf' ? (
                  <object
                    data={previewMemberDoc.fileDataUrl}
                    type="application/pdf"
                    className="w-full h-[65vh] rounded-lg bg-white"
                  >
                    <p className="text-sm text-slate-600 p-4 text-center">
                      {isAr ? 'يمكنك تحميل الملف لعرضه.' : 'Téléchargez le PDF.'}
                    </p>
                  </object>
                ) : (
                  <img
                    src={previewMemberDoc.fileDataUrl}
                    alt={previewMemberDoc.fileName}
                    className="max-w-full max-h-[70vh] rounded-lg shadow object-contain bg-white"
                  />
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
