import { useEffect, useState, type FormEvent } from 'react';
import { getTranslations } from '../i18n/translations';
import {
  adminLoginWithCredentials,
  completeMemberAccountActivation,
  fetchAdminSetupStatus,
  memberLoginWithCredentials,
  setupInitialAdminPassword,
  submitMemberPasswordResetRequest,
  submitMemberSignupRequest,
} from '../services/scoutService';
import type { Language } from '../types/scout';
import {
  normalizeActivationCodeInput,
  normalizeAdminUsername,
  stripInvisibleMarks,
  validateInitialPasswordSetup,
} from '../utils/adminSetup';
import { playLoginErrorSound, playLoginSuccessSound } from '../utils/soundEffects';
import { PWAInstallButton } from './PWAInstallButton';
import { ScoutAlert } from './ScoutAlert';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  LockIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  UserCircleIcon,
  UserIcon,
  UserPlusIcon,
} from './ScoutIcons';

interface AdminLoginScreenProps {
  lang: Language;
  initialNotice?: string | null;
  onLoginSuccess?: (username: string) => void;
  onMemberLoginSuccess?: (info: { username: string; trackingCode: string; fullName: string }) => void;
}

type PortalRoleTab = 'admin' | 'member';
type MemberMode = 'login' | 'activate' | 'signup' | 'reset';

export function AdminLoginScreen({
  lang,
  initialNotice = null,
  onLoginSuccess,
  onMemberLoginSuccess,
}: AdminLoginScreenProps) {
  const t = getTranslations(lang);
  const isRtl = lang === 'ar';
  const isAr = lang === 'ar';

  const [roleTab, setRoleTab] = useState<PortalRoleTab>('admin');
  const [memberMode, setMemberMode] = useState<MemberMode>('login');

  // Admin state
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [requiresInitialSetup, setRequiresInitialSetup] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Member state
  const [memberUsername, setMemberUsername] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberConfirmPassword, setMemberConfirmPassword] = useState('');
  const [memberTrackingCode, setMemberTrackingCode] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberActivationCode, setMemberActivationCode] = useState('');
  const [showMemberPassword, setShowMemberPassword] = useState(false);
  const [showMemberConfirm, setShowMemberConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(initialNotice);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialNotice) {
      setInfoMsg(initialNotice);
    }
  }, [initialNotice]);

  useEffect(() => {
    let active = true;
    fetchAdminSetupStatus().then(({ requiresInitialSetup: needed }) => {
      if (!active) return;
      setRequiresInitialSetup(needed);
      if (needed) {
        setUsername('admin');
      }
      setCheckingSetup(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const switchRoleTab = (next: PortalRoleTab) => {
    setRoleTab(next);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (next === 'member') {
      setInfoMsg(null);
    }
  };

  const switchMemberMode = (next: MemberMode) => {
    setMemberMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);
    setMemberPassword('');
    setMemberConfirmPassword('');
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);

    const validation = validateInitialPasswordSetup({
      username: username || 'admin',
      password,
      confirmPassword,
    });

    if (!validation.ok) {
      if (validation.errorCode === 'INVALID_USERNAME') {
        setErrorMsg(
          isAr
            ? 'يرجى إدخال اسم مستخدم صحيح بدون فراغات (حرفان على الأقل).'
            : "Veuillez saisir un nom d'utilisateur valide sans espaces."
        );
      } else if (validation.errorCode === 'PASSWORD_TOO_SHORT') {
        setErrorMsg(
          isAr
            ? 'كلمة المرور الجديدة يجب أن تتكون من 6 أحرف أو أرقام على الأقل.'
            : 'Le nouveau mot de passe doit contenir au moins 6 caractères.'
        );
      } else if (validation.errorCode === 'PASSWORD_TOO_LONG') {
        setErrorMsg(
          isAr
            ? 'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً).'
            : 'Le mot de passe est trop long (max 128 caractères).'
        );
      } else {
        setErrorMsg(
          isAr
            ? 'كلمتا المرور غير متطابقتين. يرجى التأكد والمحاولة مجدداً.'
            : 'Les deux mots de passe ne correspondent pas.'
        );
      }
      return;
    }

    setLoading(true);
    try {
      const admin = await setupInitialAdminPassword(
        validation.username,
        validation.password,
        validation.password
      );
      playLoginSuccessSound();
      onLoginSuccess?.(admin.username);
    } catch (err) {
      playLoginErrorSound();
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (status === 409) {
        setRequiresInitialSetup(false);
        setPassword('');
        setConfirmPassword('');
        setInfoMsg(
          isAr
            ? 'تم تعيين كلمة المرور مسبقاً وحفظها في قاعدة البيانات. يمكنك تسجيل الدخول الآن.'
            : 'Le mot de passe a déjà été configuré. Vous pouvez maintenant vous connecter.'
        );
      } else if (status === 429) {
        setErrorMsg(
          isAr
            ? 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. يرجى المحاولة لاحقاً.'
            : 'Trop de tentatives. Veuillez réessayer plus tard.'
        );
      } else {
        setErrorMsg(
          isAr
            ? 'تعذر حفظ كلمة المرور حالياً. يرجى المحاولة مجدداً.'
            : 'Impossible d’enregistrer le mot de passe pour le moment.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);
    const trimmedUser = stripInvisibleMarks(username).trim();
    const cleanPassword = stripInvisibleMarks(password);
    if (!trimmedUser || !cleanPassword) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال اسم المستخدم وكلمة المرور.'
          : "Veuillez saisir votre nom d'utilisateur et votre mot de passe."
      );
      return;
    }

    setLoading(true);
    try {
      const admin = await adminLoginWithCredentials(trimmedUser, cleanPassword);
      playLoginSuccessSound();
      onLoginSuccess?.(admin.username);
    } catch (err) {
      playLoginErrorSound();
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (status === 429) {
        setErrorMsg(
          isAr
            ? 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. يرجى المحاولة لاحقاً.'
            : 'Trop de tentatives. Veuillez réessayer plus tard.'
        );
      } else if (status === 503) {
        setRequiresInitialSetup(true);
        setUsername(trimmedUser || 'admin');
        setPassword('');
        setConfirmPassword('');
        setInfoMsg(
          isAr
            ? 'لم يتم تعيين كلمة مرور الإدارة بعد. قم بتعيينها الآن لمرة واحدة ليتم حفظها في قاعدة البيانات.'
            : 'Aucun mot de passe administrateur n’est encore défini. Définissez-le une seule fois ci-dessous.'
        );
      } else if (status === 401) {
        setErrorMsg(
          isAr
            ? 'اسم المستخدم أو كلمة المرور غير صحيحة.'
            : "Nom d'utilisateur ou mot de passe incorrect."
        );
      } else {
        setErrorMsg(
          isAr
            ? 'تعذر تسجيل الدخول حالياً. تحقق من الاتصال وحاول مجدداً.'
            : 'Connexion impossible pour le moment. Réessayez.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMemberLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);

    const trimmedUser = stripInvisibleMarks(memberUsername).trim();
    const cleanPass = stripInvisibleMarks(memberPassword);
    if (!trimmedUser || !cleanPass) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال اسم المستخدم وكلمة المرور الخاصة بالمنخرط.'
          : "Veuillez saisir votre nom d'utilisateur et votre mot de passe."
      );
      return;
    }

    setLoading(true);
    try {
      const info = await memberLoginWithCredentials(trimmedUser, cleanPass);
      playLoginSuccessSound();
      onMemberLoginSuccess?.(info);
    } catch (err) {
      playLoginErrorSound();
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';

      if (status === 429) {
        setErrorMsg(
          isAr
            ? 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. يرجى المحاولة لاحقاً.'
            : 'Trop de tentatives. Veuillez réessayer plus tard.'
        );
      } else if (status === 403 && code === 'MUST_SET_PASSWORD') {
        setMemberMode('activate');
        setMemberPassword('');
        setMemberConfirmPassword('');
        setInfoMsg(
          isAr
            ? 'تم قبول حسابك! أدخل رمز التفعيل المكوّن من 6 أرقام الذي استلمته من الإدارة واختر كلمة المرور الخاصة بك.'
            : 'Votre compte est approuvé ! Saisissez le code d’activation à 6 chiffres fourni par l’administration.'
        );
      } else if (status === 403 && code === 'ACCOUNT_PENDING') {
        setInfoMsg(
          isAr
            ? 'حسابك مسجل بنجاح ولكنه ما زال قيد المراجعة لدى الإدارة. سيتم تفعيله فور موافقة المسؤول.'
            : "Votre compte est en attente d'approbation par l'administration."
        );
      } else if (status === 403 && code === 'ACCOUNT_REJECTED') {
        setErrorMsg(
          isAr
            ? 'هذا الحساب معلق أو غير مفعل حالياً من طرف الإدارة. يرجى التواصل مع المندوبية.'
            : "Ce compte a été suspendu ou refusé par l'administration."
        );
      } else if (status === 401) {
        setErrorMsg(
          isAr
            ? 'اسم المستخدم أو كلمة المرور غير صحيحة.'
            : "Nom d'utilisateur ou mot de passe incorrect."
        );
      } else {
        setErrorMsg(
          isAr
            ? 'تعذر تسجيل الدخول لبوابة المنخرط حالياً.'
            : 'Connexion impossible pour le moment.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMemberSignupRequest = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);

    const validation = validateInitialPasswordSetup({
      username: memberUsername,
      password: memberPassword,
      confirmPassword: memberConfirmPassword,
    });

    if (!memberTrackingCode.trim() || !memberPhone.trim()) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال رمز التتبع ورقم الهاتف المسجل في استمارة الانخراط.'
          : 'Veuillez saisir votre code de suivi et numéro de téléphone.'
      );
      return;
    }

    if (!validation.ok) {
      if (validation.errorCode === 'INVALID_USERNAME') {
        setErrorMsg(
          isAr
            ? 'اسم المستخدم يجب أن يحتوي على حرفين على الأقل بدون فراغات.'
            : "Nom d'utilisateur invalide (min 2 caractères sans espaces)."
        );
      } else if (validation.errorCode === 'PASSWORD_TOO_SHORT') {
        setErrorMsg(
          isAr
            ? 'كلمة المرور يجب أن تتكون من 6 أحرف أو أرقام على الأقل.'
            : 'Le mot de passe doit contenir au moins 6 caractères.'
        );
      } else if (validation.errorCode === 'PASSWORD_TOO_LONG') {
        setErrorMsg(isAr ? 'كلمة المرور طويلة جداً.' : 'Le mot de passe est trop long.');
      } else {
        setErrorMsg(
          isAr ? 'كلمتا المرور غير متطابقتين.' : 'Les mots de passe ne correspondent pas.'
        );
      }
      return;
    }

    setLoading(true);
    try {
      await submitMemberSignupRequest({
        trackingCode: memberTrackingCode.trim(),
        phone: memberPhone.trim(),
        username: validation.username,
        password: validation.password,
        confirmPassword: validation.password,
      });
      setMemberPassword('');
      setMemberConfirmPassword('');
      setSuccessMsg(
        isAr
          ? 'تم إرسال طلب إنشاء الحساب إلى الإدارة بنجاح! عند موافقة الإدارة وتفعيله يمكنك تسجيل الدخول مباشرة.'
          : "Votre demande de création de compte a été envoyée à l'administration. Une fois approuvée, vous pourrez vous connecter."
      );
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';

      if (status === 429) {
        setErrorMsg(isAr ? 'تم تجاوز عدد المحاولات مؤقتاً. حاول لاحقاً.' : 'Trop de tentatives.');
      } else if (status === 404 || code === 'TRACKING_NOT_FOUND') {
        setErrorMsg(
          isAr
            ? 'لم يتم العثور على طلب انخراط بهذا الرمز. يرجى التأكد من رمز التتبع.'
            : 'Aucun dossier trouvé avec ce code de suivi.'
        );
      } else if (code === 'PHONE_MISMATCH') {
        setErrorMsg(
          isAr
            ? 'رقم الهاتف لا يطابق الرقم المسجل في ملف المنخرط.'
            : 'Le numéro de téléphone ne correspond pas au dossier.'
        );
      } else if (status === 409 && code === 'USERNAME_EXISTS') {
        setErrorMsg(
          isAr
            ? 'اسم المستخدم هذا مستعمل بالفعل. يرجى اختيار اسم آخر.'
            : "Ce nom d'utilisateur est déjà utilisé."
        );
      } else if (status === 409) {
        setErrorMsg(
          isAr
            ? 'يوجد حساب مرتبط بهذا المنخرط مسبقاً. يمكنك تسجيل الدخول أو طلب تعيين كلمة مرور جديدة.'
            : 'Un compte existe déjà pour cet adhérent.'
        );
      } else {
        setErrorMsg(
          isAr
            ? 'تعذر إرسال الطلب. تأكد من المعطيات وحاول مجدداً.'
            : 'Impossible d’envoyer la demande.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMemberPasswordResetRequest = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);

    const validation = validateInitialPasswordSetup({
      username: memberUsername,
      password: memberPassword,
      confirmPassword: memberConfirmPassword,
    });

    if (!memberTrackingCode.trim() || !memberPhone.trim()) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال رمز التتبع ورقم الهاتف المسجل للتحقق من ملكية الحساب.'
          : 'Veuillez saisir votre code de suivi et numéro de téléphone.'
      );
      return;
    }

    if (!validation.ok) {
      setErrorMsg(
        validation.errorCode === 'INVALID_USERNAME'
          ? isAr
            ? 'يرجى إدخال اسم المستخدم الخاص بحسابك.'
            : "Veuillez saisir votre nom d'utilisateur."
          : validation.errorCode === 'PASSWORD_TOO_SHORT'
          ? isAr
            ? 'كلمة المرور الجديدة يجب أن تتكون من 6 أحرف على الأقل.'
            : 'Le nouveau mot de passe doit contenir au moins 6 caractères.'
          : isAr
          ? 'كلمتا المرور غير متطابقتين.'
          : 'Les mots de passe ne correspondent pas.'
      );
      return;
    }

    setLoading(true);
    try {
      await submitMemberPasswordResetRequest({
        trackingCode: memberTrackingCode.trim(),
        phone: memberPhone.trim(),
        username: validation.username,
        newPassword: validation.password,
        confirmPassword: validation.password,
      });
      setMemberPassword('');
      setMemberConfirmPassword('');
      setSuccessMsg(
        isAr
          ? 'تم إرسال طلب تعيين كلمة المرور الجديدة إلى الإدارة بنجاح. ستصبح سارية فور موافقة الإدارة.'
          : "Demande de nouveau mot de passe envoyée à l'administration."
      );
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (status === 429) {
        setErrorMsg(isAr ? 'محاولات كثيرة مؤقتاً. حاول لاحقاً.' : 'Trop de tentatives.');
      } else if (status === 404) {
        setErrorMsg(
          isAr
            ? 'لم يتم العثور على حساب نشط يطابق اسم المستخدم ورمز التتبع ورقم الهاتف.'
            : 'Aucun compte correspondant trouvé avec ces informations.'
        );
      } else if (code === 'PHONE_MISMATCH') {
        setErrorMsg(
          isAr ? 'رقم الهاتف غير مطابق للملف المسجل.' : 'Numéro de téléphone non conforme.'
        );
      } else {
        setErrorMsg(
          isAr ? 'تعذر إرسال طلب تعيين كلمة المرور.' : 'Erreur lors de la demande.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMemberActivate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);

    const trimmedUser = normalizeAdminUsername(memberUsername);
    const cleanedCode = normalizeActivationCodeInput(memberActivationCode);
    const cleanPass = stripInvisibleMarks(memberPassword);
    const cleanConfirm = stripInvisibleMarks(memberConfirmPassword);

    if (!trimmedUser) {
      setErrorMsg(
        isAr ? 'يرجى إدخال اسم المستخدم الخاص بك.' : "Veuillez saisir votre nom d'utilisateur."
      );
      return;
    }
    if (cleanedCode.length < 6) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال رمز التفعيل المكوّن من 6 أرقام.'
          : 'Veuillez saisir le code d’activation à 6 chiffres.'
      );
      return;
    }
    if (cleanPass.length < 6) {
      setErrorMsg(
        isAr
          ? 'كلمة المرور يجب أن تتكون من 6 أحرف أو أرقام على الأقل.'
          : 'Le mot de passe doit contenir au moins 6 caractères.'
      );
      return;
    }
    if (cleanPass !== cleanConfirm) {
      setErrorMsg(
        isAr
          ? 'كلمتا المرور غير متطابقتين.'
          : 'Les deux mots de passe ne correspondent pas.'
      );
      return;
    }

    setLoading(true);
    try {
      await completeMemberAccountActivation({
        username: trimmedUser,
        token: cleanedCode,
        password: cleanPass,
        confirmPassword: cleanConfirm,
      });
      playLoginSuccessSound();
      setMemberMode('login');
      setMemberUsername(trimmedUser);
      setMemberPassword('');
      setMemberConfirmPassword('');
      setMemberActivationCode('');
      setSuccessMsg(
        isAr
          ? 'تم تفعيل حسابك بنجاح! يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.'
          : 'Votre compte est activé ! Connectez-vous avec votre nouveau mot de passe.'
      );
    } catch (err) {
      playLoginErrorSound();
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (errCode === 'ALREADY_ACTIVATED') {
        setMemberMode('login');
        setMemberUsername(trimmedUser);
        setMemberPassword('');
        setMemberConfirmPassword('');
        setMemberActivationCode('');
        setInfoMsg(
          isAr
            ? 'حسابك مفعّل مسبقاً! أدخل كلمة المرور التي اخترتها لتسجيل الدخول.'
            : 'Votre compte est déjà activé ! Saisissez votre mot de passe pour vous connecter.'
        );
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : isAr
            ? 'تعذر تفعيل الحساب. تأكد من اسم المستخدم ورمز التفعيل.'
            : 'Impossible d’activer le compte. Vérifiez vos informations.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const renderCardTitle = () => {
    if (roleTab === 'member') {
      if (memberMode === 'activate') {
        return isAr ? 'تفعيل حساب المنخرط' : 'Activer mon compte';
      }
      if (memberMode === 'signup') {
        return isAr ? 'طلب إنشاء حساب منخرط' : 'Créer un compte adhérent';
      }
      if (memberMode === 'reset') {
        return isAr ? 'تعيين كلمة مرور المنخرط' : 'Définir un mot de passe';
      }
      return isAr ? 'دخول المنخرط' : 'Espace adhérent';
    }
    return requiresInitialSetup
      ? isAr
        ? 'إنشاء حساب إدارة جديد'
        : 'Créer le compte administrateur'
      : t.adminTitle;
  };

  const isMemberAction = roleTab === 'member';

  return (
    <section className="scout-section-canvas flex-1 w-full py-8 sm:py-12 min-h-[calc(100dvh-76px)] flex items-center justify-center px-4 sm:px-6">
      <div className="absolute inset-0 zellij-pattern opacity-[0.03] pointer-events-none" />
      <div className="scout-edge-accent scout-edge-accent-top" aria-hidden="true" />
      <div className="scout-edge-accent scout-edge-accent-bottom" aria-hidden="true" />

      <div className="relative z-10 scout-card w-full max-w-[540px] sm:max-w-[580px] mx-auto rounded-2xl shadow-[0_18px_48px_rgba(7,59,112,0.13)] border-[#C9D8EA]">
        <div className="h-1.5 w-full bg-gradient-to-l from-[#073B70] via-[#0B539A] to-[#F47721]" />

        {/* Prominent Centered Animated Official Scout Crest Header */}
        <div className="px-6 sm:px-9 pt-7 pb-6 bg-gradient-to-b from-[#EEF4FB] via-[#F7FAFE] to-white border-b border-[var(--scout-border-subtle)] text-center">
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 mx-auto mb-4 flex items-center justify-center">
            {/* Soft brand aura */}
            <div
              aria-hidden="true"
              className="absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(244,119,33,0.18)_0%,rgba(7,59,112,0.08)_55%,transparent_75%)]"
            />
            {/* Outer navy orbital compass ring */}
            <svg
              aria-hidden="true"
              viewBox="0 0 144 144"
              className="scout-emblem-orbit absolute inset-0 w-full h-full pointer-events-none"
            >
              <circle
                cx="72"
                cy="72"
                r="68"
                fill="none"
                stroke="#073B70"
                strokeOpacity="0.32"
                strokeWidth="1.6"
                strokeDasharray="6 6"
              />
              <circle cx="72" cy="4" r="3.2" fill="#F47721" />
              <circle cx="72" cy="140" r="2.6" fill="#073B70" />
            </svg>
            {/* Inner orange counter-orbital ring */}
            <svg
              aria-hidden="true"
              viewBox="0 0 124 124"
              className="scout-emblem-orbit-rev absolute inset-2.5 w-[calc(100%-1.25rem)] h-[calc(100%-1.25rem)] pointer-events-none"
            >
              <circle
                cx="62"
                cy="62"
                r="58"
                fill="none"
                stroke="#F47721"
                strokeOpacity="0.45"
                strokeWidth="1.4"
                strokeDasharray="10 7"
              />
            </svg>
            {/* Official Transparent Scout Emblem with gentle float & gleam */}
            <div className="scout-emblem-float scout-logo-shine relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center">
              <img
                src="/emblem-osn-transparent.png"
                alt={t.brandTitle}
                width={112}
                height={112}
                referrerPolicy="no-referrer"
                decoding="async"
                className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(7,59,112,0.18)]"
              />
            </div>
          </div>

          <h1 className="font-[var(--font-display)] font-extrabold text-[1.4rem] sm:text-[1.65rem] text-[#073B70] leading-tight">
            {renderCardTitle()}
          </h1>
          <p className="text-[13.5px] sm:text-[14.5px] font-semibold text-[#52657A] mt-1.5">
            {t.brandTitle} — {t.brandSubtitle}
          </p>
        </div>

        {/* Enlarged Dual Portal Role Switcher (Admin & Member) */}
        <div className="px-6 sm:px-9 pt-5">
          <div
            role="tablist"
            aria-label={isAr ? 'نوع تسجيل الدخول' : 'Type de connexion'}
            className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#EDF3FA] border border-[#D4E1F0]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'admin'}
              data-testid="role-tab-admin"
              onClick={() => switchRoleTab('admin')}
              className={`min-h-[48px] rounded-xl text-[14px] sm:text-[15px] font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                roleTab === 'admin'
                  ? 'bg-[#073B70] text-white shadow-sm'
                  : 'text-[#334E68] hover:text-[#073B70] hover:bg-white/60'
              }`}
            >
              <LockIcon className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'بوابة الإدارة' : 'Administration'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'member'}
              data-testid="role-tab-member"
              onClick={() => switchRoleTab('member')}
              className={`min-h-[48px] rounded-xl text-[14px] sm:text-[15px] font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                roleTab === 'member'
                  ? 'bg-[#C4550B] text-white shadow-sm'
                  : 'text-[#334E68] hover:text-[#073B70] hover:bg-white/60'
              }`}
            >
              <UserCircleIcon className="w-4.5 h-4.5 shrink-0" />
              <span>{isAr ? 'بوابة المنخرط' : 'Espace Adhérent'}</span>
            </button>
          </div>
        </div>

        {/* ===================== TAB 1: ADMIN LOGIN / SETUP ===================== */}
        {roleTab === 'admin' && (
          <>
            {checkingSetup ? (
              <div className="p-10 flex items-center justify-center gap-2.5 text-[14.5px] font-bold text-[#073B70]">
                <SpinnerIcon className="w-5 h-5 animate-spin text-[#F47721]" />
                <span>
                  {isAr ? 'جاري تجهيز بوابة الإدارة...' : 'Préparation du portail admin...'}
                </span>
              </div>
            ) : requiresInitialSetup ? (
              <form onSubmit={handleSetupSubmit} className="p-6 sm:p-9 pt-5 space-y-4" noValidate>
                <div className="rounded-xl bg-[#F3F7FC] border border-[#D4E2F4] px-4 py-3 text-[13.5px] leading-relaxed text-[#073B70] font-medium">
                  {isAr
                    ? 'مرحباً بك: قم بإنشاء حساب إدارة جديد الآن (اسم المستخدم وكلمة المرور) ليُحفظ مباشرة في قاعدة البيانات.'
                    : 'Bienvenue : créez maintenant votre nouveau compte administrateur pour le sauvegarder dans la base de données.'}
                </div>

                <div>
                  <label htmlFor="setup-username" className="scout-label text-[13.5px] sm:text-[14px] mb-1.5">
                    {isAr ? 'اسم المستخدم الإداري' : "Nom d'utilisateur"}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <UserIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="setup-username"
                      name="username"
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin"
                      className="scout-input min-h-[48px] sm:min-h-[50px] text-[15px] rounded-xl pl-11 pr-4 text-left font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="setup-password" className="scout-label text-[13.5px] sm:text-[14px] mb-1.5">
                    {isAr ? 'كلمة المرور الجديدة' : 'Nouveau mot de passe'}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <LockIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="setup-password"
                      name="new-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="scout-input min-h-[48px] sm:min-h-[50px] text-[15px] rounded-xl pl-11 pr-12 text-left font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide' : 'Show'}
                      className="absolute top-1/2 -translate-y-1/2 right-1.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#073B70] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOffIcon className="w-4.5 h-4.5" /> : <EyeIcon className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="setup-confirm-password" className="scout-label text-[13.5px] sm:text-[14px] mb-1.5">
                    {isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirmer le mot de passe'}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <LockIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="setup-confirm-password"
                      name="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••"
                      className="scout-input min-h-[48px] sm:min-h-[50px] text-[15px] rounded-xl pl-11 pr-12 text-left font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide' : 'Show'}
                      className="absolute top-1/2 -translate-y-1/2 right-1.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#073B70] transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOffIcon className="w-4.5 h-4.5" /> : <EyeIcon className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                {infoMsg && (
                  <ScoutAlert variant="info" onDismiss={() => setInfoMsg(null)}>
                    {infoMsg}
                  </ScoutAlert>
                )}

                {errorMsg && (
                  <ScoutAlert variant="error" onDismiss={() => setErrorMsg(null)}>
                    {errorMsg}
                  </ScoutAlert>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="scout-btn scout-btn-primary w-full min-h-[50px] sm:min-h-[52px] text-[15.5px] font-extrabold rounded-xl mt-2"
                >
                  {loading && <SpinnerIcon className="w-4.5 h-4.5 animate-spin shrink-0" />}
                  <span>
                    {loading
                      ? isAr
                        ? 'جاري الحفظ والدخول...'
                        : 'Enregistrement...'
                      : isAr
                      ? 'إنشاء الحساب والدخول للإدارة'
                      : 'Créer le compte et accéder'}
                  </span>
                  {!loading &&
                    (isRtl ? (
                      <ArrowLeftIcon className="w-4.5 h-4.5 shrink-0" />
                    ) : (
                      <ArrowRightIcon className="w-4.5 h-4.5 shrink-0" />
                    ))}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="p-6 sm:p-9 pt-5 space-y-4" noValidate>
                <div>
                  <label htmlFor="admin-username" className="scout-label text-[13.5px] sm:text-[14px] mb-1.5">
                    {isAr ? 'اسم مستخدم الإدارة' : "Nom d'utilisateur"}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <UserIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="admin-username"
                      name="username"
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin"
                      className="scout-input min-h-[48px] sm:min-h-[50px] text-[15px] rounded-xl pl-11 pr-4 text-left font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-password" className="scout-label text-[13.5px] sm:text-[14px] mb-1.5">
                    {isAr ? 'كلمة مرور الإدارة' : 'Mot de passe'}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <LockIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="scout-input min-h-[48px] sm:min-h-[50px] text-[15px] rounded-xl pl-11 pr-12 text-left font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide' : 'Show'}
                      className="absolute top-1/2 -translate-y-1/2 right-1.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#073B70] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOffIcon className="w-4.5 h-4.5" /> : <EyeIcon className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                {infoMsg && (
                  <ScoutAlert variant="info" onDismiss={() => setInfoMsg(null)}>
                    {infoMsg}
                  </ScoutAlert>
                )}

                {errorMsg && (
                  <ScoutAlert variant="error" onDismiss={() => setErrorMsg(null)}>
                    {errorMsg}
                  </ScoutAlert>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="scout-btn scout-btn-navy w-full min-h-[50px] sm:min-h-[52px] text-[15.5px] font-extrabold rounded-xl mt-2"
                >
                  {loading && <SpinnerIcon className="w-4.5 h-4.5 animate-spin shrink-0" />}
                  <span>
                    {loading ? (isAr ? 'جاري الدخول...' : 'Connexion...') : t.adminSignIn}
                  </span>
                  {!loading &&
                    (isRtl ? (
                      <ArrowLeftIcon className="w-4.5 h-4.5 shrink-0" />
                    ) : (
                      <ArrowRightIcon className="w-4.5 h-4.5 shrink-0" />
                    ))}
                </button>
              </form>
            )}
          </>
        )}

        {/* ===================== TAB 2: MEMBER LOGIN / SIGNUP / PASSWORD RESET ===================== */}
        {roleTab === 'member' && (
          <div className="p-6 sm:p-9 pt-5 space-y-4.5">
            {/* Large Member Sub-Mode Switcher */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#FFF6EE] border border-[#F47721]/25">
              <button
                type="button"
                data-testid="member-mode-login"
                onClick={() => switchMemberMode('login')}
                className={`min-h-[40px] px-2 rounded-lg text-[12px] font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  memberMode === 'login'
                    ? 'bg-[#C4550B] text-white shadow-xs'
                    : 'text-[#073B70] hover:bg-white/80'
                }`}
              >
                <UserCircleIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? 'دخول' : 'Connexion'}</span>
              </button>
              <button
                type="button"
                data-testid="member-mode-activate"
                onClick={() => switchMemberMode('activate')}
                className={`min-h-[40px] px-2 rounded-lg text-[12px] font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  memberMode === 'activate'
                    ? 'bg-[#C4550B] text-white shadow-xs'
                    : 'text-[#073B70] hover:bg-white/80'
                }`}
              >
                <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? 'تفعيل الحساب' : 'Activer'}</span>
              </button>
              <button
                type="button"
                data-testid="member-mode-signup"
                onClick={() => switchMemberMode('signup')}
                className={`min-h-[40px] px-2 rounded-lg text-[12px] font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  memberMode === 'signup'
                    ? 'bg-[#C4550B] text-white shadow-xs'
                    : 'text-[#073B70] hover:bg-white/80'
                }`}
              >
                <UserPlusIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? 'إنشاء حساب' : 'Créer'}</span>
              </button>
              <button
                type="button"
                data-testid="member-mode-reset"
                onClick={() => switchMemberMode('reset')}
                className={`min-h-[40px] px-2 rounded-lg text-[12px] font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  memberMode === 'reset'
                    ? 'bg-[#C4550B] text-white shadow-xs'
                    : 'text-[#073B70] hover:bg-white/80'
                }`}
              >
                <RotateCcwIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{isAr ? 'كلمة السر' : 'MDP'}</span>
              </button>
            </div>

            {memberMode === 'activate' && (
              <form onSubmit={handleMemberActivate} className="space-y-3.5" noValidate>
                <div className="rounded-xl bg-[#EEF7F1] border border-emerald-200 px-4 py-2.5 text-[13px] text-emerald-900 font-medium leading-relaxed">
                  {isAr
                    ? 'أدخل اسم المستخدم ورمز التفعيل المكوّن من 6 أرقام الذي استلمته من إدارة المندوبية، ثم اختر كلمة المرور الخاصة بك.'
                    : 'Saisissez votre identifiant et le code d’activation à 6 chiffres fourni par l’administration, puis choisissez votre mot de passe.'}
                </div>

                <div>
                  <label htmlFor="member-act-user" className="scout-label text-[13.5px] mb-1.5">
                    {isAr ? 'اسم المستخدم *' : "Nom d'utilisateur *"}
                  </label>
                  <input
                    id="member-act-user"
                    type="text"
                    dir="ltr"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={memberUsername}
                    onChange={(e) => setMemberUsername(e.target.value)}
                    placeholder="osn_member"
                    className="scout-input min-h-[48px] text-[15px] rounded-xl px-4 text-left font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="member-act-code" className="scout-label text-[13.5px] mb-1.5">
                    {isAr ? 'رمز التفعيل (6 أرقام) *' : 'Code d’activation (6 chiffres) *'}
                  </label>
                  <input
                    id="member-act-code"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    required
                    maxLength={16}
                    value={memberActivationCode}
                    onChange={(e) => setMemberActivationCode(e.target.value)}
                    placeholder="123 456"
                    className="scout-input min-h-[52px] text-[22px] tracking-[0.25em] rounded-xl px-4 text-center font-mono font-black text-[#073B70]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="member-act-pass" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'كلمة المرور الجديدة *' : 'Nouveau mot de passe *'}
                    </label>
                    <div className="relative" dir="ltr">
                      <input
                        id="member-act-pass"
                        type={showMemberPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        required
                        value={memberPassword}
                        onChange={(e) => setMemberPassword(e.target.value)}
                        placeholder="••••••"
                        className="scout-input min-h-[48px] text-[15px] rounded-xl px-4 pr-11 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberPassword((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                      >
                        {showMemberPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="member-act-confirm" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'تأكيد كلمة المرور *' : 'Confirmation *'}
                    </label>
                    <div className="relative" dir="ltr">
                      <input
                        id="member-act-confirm"
                        type={showMemberConfirm ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        required
                        value={memberConfirmPassword}
                        onChange={(e) => setMemberConfirmPassword(e.target.value)}
                        placeholder="••••••"
                        className="scout-input min-h-[48px] text-[15px] rounded-xl px-4 pr-11 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberConfirm((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                      >
                        {showMemberConfirm ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {infoMsg && (
                  <ScoutAlert variant="info" onDismiss={() => setInfoMsg(null)}>
                    {infoMsg}
                  </ScoutAlert>
                )}
                {successMsg && (
                  <ScoutAlert variant="success" onDismiss={() => setSuccessMsg(null)}>
                    {successMsg}
                  </ScoutAlert>
                )}
                {errorMsg && (
                  <ScoutAlert variant="error" onDismiss={() => setErrorMsg(null)}>
                    {errorMsg}
                  </ScoutAlert>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="scout-btn bg-emerald-600 hover:bg-emerald-700 text-white w-full min-h-[50px] sm:min-h-[52px] text-[15.5px] font-extrabold rounded-xl mt-2"
                >
                  {loading ? (
                    <SpinnerIcon className="w-4.5 h-4.5 animate-spin shrink-0" />
                  ) : (
                    <ShieldCheckIcon className="w-4.5 h-4.5 shrink-0" />
                  )}
                  <span>
                    {loading
                      ? isAr
                        ? 'جاري التفعيل...'
                        : 'Activation...'
                      : isAr
                      ? 'تفعيل الحساب وحفظ كلمة المرور'
                      : 'Activer mon compte'}
                  </span>
                </button>
              </form>
            )}

            {memberMode === 'login' && (
              <form onSubmit={handleMemberLogin} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="member-login-username" className="scout-label text-[13.5px] sm:text-[14px] mb-1.5">
                    {isAr ? 'اسم المنخرط (المستخدم)' : "Nom d'utilisateur"}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <UserIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="member-login-username"
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={memberUsername}
                      onChange={(e) => setMemberUsername(e.target.value)}
                      placeholder="scout_name"
                      className="scout-input min-h-[48px] sm:min-h-[50px] text-[15px] rounded-xl pl-11 pr-4 text-left font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="member-login-password" className="scout-label text-[13.5px] sm:text-[14px] mb-1.5">
                    {isAr ? 'كلمة السر' : 'Mot de passe'}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <LockIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="member-login-password"
                      type={showMemberPassword ? 'text' : 'password'}
                      dir="ltr"
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={memberPassword}
                      onChange={(e) => setMemberPassword(e.target.value)}
                      placeholder="••••••••"
                      className="scout-input min-h-[48px] sm:min-h-[50px] text-[15px] rounded-xl pl-11 pr-12 text-left font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMemberPassword((v) => !v)}
                      aria-label={showMemberPassword ? 'Hide' : 'Show'}
                      className="absolute top-1/2 -translate-y-1/2 right-1.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#073B70] cursor-pointer"
                    >
                      {showMemberPassword ? <EyeOffIcon className="w-4.5 h-4.5" /> : <EyeIcon className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                {infoMsg && (
                  <ScoutAlert variant="info" onDismiss={() => setInfoMsg(null)}>
                    {infoMsg}
                  </ScoutAlert>
                )}
                {successMsg && (
                  <ScoutAlert variant="success" onDismiss={() => setSuccessMsg(null)}>
                    {successMsg}
                  </ScoutAlert>
                )}
                {errorMsg && (
                  <ScoutAlert variant="error" onDismiss={() => setErrorMsg(null)}>
                    {errorMsg}
                  </ScoutAlert>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white w-full min-h-[50px] sm:min-h-[52px] text-[15.5px] font-extrabold rounded-xl mt-2"
                >
                  {loading && <SpinnerIcon className="w-4.5 h-4.5 animate-spin shrink-0" />}
                  <span>
                    {loading
                      ? isAr
                        ? 'جاري تسجيل الدخول...'
                        : 'Connexion...'
                      : isAr
                      ? 'دخول لفضاء المنخرط'
                      : 'Accéder à mon espace'}
                  </span>
                  {!loading &&
                    (isRtl ? (
                      <ArrowLeftIcon className="w-4.5 h-4.5 shrink-0" />
                    ) : (
                      <ArrowRightIcon className="w-4.5 h-4.5 shrink-0" />
                    ))}
                </button>
              </form>
            )}

            {memberMode === 'signup' && (
              <form onSubmit={handleMemberSignupRequest} className="space-y-3.5" noValidate>
                <div className="rounded-xl bg-[#F3F7FC] border border-[#D4E2F4] px-4 py-2.5 text-[13px] text-[#073B70] font-medium leading-relaxed">
                  {isAr
                    ? 'يُرسل طلب إنشاء الحساب إلى الإدارة للموافقة وتفعيله مباشرة.'
                    : "La demande sera activée après approbation par l'administration."}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="member-signup-code" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'رمز التتبع *' : 'Code de suivi *'}
                    </label>
                    <div className="relative" dir="ltr">
                      <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                        <FileTextIcon className="w-4.5 h-4.5" />
                      </span>
                      <input
                        id="member-signup-code"
                        type="text"
                        dir="ltr"
                        required
                        value={memberTrackingCode}
                        onChange={(e) => setMemberTrackingCode(e.target.value.toUpperCase())}
                        placeholder="OSN-JS-2026-0001"
                        className="scout-input min-h-[48px] text-[14px] rounded-xl pl-11 pr-3 text-left font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="member-signup-phone" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'رقم الهاتف المسجل *' : 'Téléphone *'}
                    </label>
                    <input
                      id="member-signup-phone"
                      type="tel"
                      dir="ltr"
                      required
                      value={memberPhone}
                      onChange={(e) => setMemberPhone(e.target.value)}
                      placeholder="06XXXXXXXX"
                      className="scout-input min-h-[48px] text-[14px] rounded-xl px-4 text-left font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="member-signup-user" className="scout-label text-[13.5px] mb-1.5">
                    {isAr ? 'اسم المستخدم المطلوب *' : "Nom d'utilisateur souhaité *"}
                  </label>
                  <div className="relative" dir="ltr">
                    <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                      <UserIcon className="w-4.5 h-4.5" />
                    </span>
                    <input
                      id="member-signup-user"
                      type="text"
                      dir="ltr"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={memberUsername}
                      onChange={(e) => setMemberUsername(e.target.value)}
                      placeholder="ahmed_scout"
                      className="scout-input min-h-[48px] text-[15px] rounded-xl pl-11 pr-4 text-left font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="member-signup-pass" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'كلمة المرور *' : 'Mot de passe *'}
                    </label>
                    <div className="relative" dir="ltr">
                      <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                        <LockIcon className="w-4.5 h-4.5" />
                      </span>
                      <input
                        id="member-signup-pass"
                        type={showMemberPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        required
                        value={memberPassword}
                        onChange={(e) => setMemberPassword(e.target.value)}
                        placeholder="••••••"
                        className="scout-input min-h-[48px] text-[15px] rounded-xl pl-11 pr-11 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberPassword((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                      >
                        {showMemberPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="member-signup-confirm" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'تأكيد كلمة المرور *' : 'Confirmation *'}
                    </label>
                    <div className="relative" dir="ltr">
                      <span className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-400 pointer-events-none">
                        <LockIcon className="w-4.5 h-4.5" />
                      </span>
                      <input
                        id="member-signup-confirm"
                        type={showMemberConfirm ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        required
                        value={memberConfirmPassword}
                        onChange={(e) => setMemberConfirmPassword(e.target.value)}
                        placeholder="••••••"
                        className="scout-input min-h-[48px] text-[15px] rounded-xl pl-11 pr-11 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberConfirm((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                      >
                        {showMemberConfirm ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {successMsg && (
                  <ScoutAlert variant="success" onDismiss={() => setSuccessMsg(null)}>
                    {successMsg}
                  </ScoutAlert>
                )}
                {errorMsg && (
                  <ScoutAlert variant="error" onDismiss={() => setErrorMsg(null)}>
                    {errorMsg}
                  </ScoutAlert>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="scout-btn bg-[#C4550B] hover:bg-[#A64608] text-white w-full min-h-[50px] sm:min-h-[52px] text-[15.5px] font-extrabold rounded-xl mt-2"
                >
                  {loading && <SpinnerIcon className="w-4.5 h-4.5 animate-spin shrink-0" />}
                  <span>
                    {loading
                      ? isAr
                        ? 'جاري إرسال الطلب...'
                        : 'Envoi en cours...'
                      : isAr
                      ? 'إرسال الطلب للإدارة'
                      : "Envoyer à l'administration"}
                  </span>
                </button>
              </form>
            )}

            {memberMode === 'reset' && (
              <form onSubmit={handleMemberPasswordResetRequest} className="space-y-3.5" noValidate>
                <div className="rounded-xl bg-[#F3F7FC] border border-[#D4E2F4] px-4 py-2.5 text-[13px] text-[#073B70] font-medium leading-relaxed">
                  {isAr
                    ? 'يُرسل طلب تعيين كلمة المرور الجديدة إلى الإدارة لتفعيله.'
                    : "La demande sera activée après validation par l'administration."}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="member-reset-code" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'رمز التتبع *' : 'Code de suivi *'}
                    </label>
                    <input
                      id="member-reset-code"
                      type="text"
                      dir="ltr"
                      required
                      value={memberTrackingCode}
                      onChange={(e) => setMemberTrackingCode(e.target.value.toUpperCase())}
                      placeholder="OSN-JS-2026-0001"
                      className="scout-input min-h-[48px] text-[14px] rounded-xl px-4 text-left font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="member-reset-phone" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'رقم الهاتف المسجل *' : 'Téléphone *'}
                    </label>
                    <input
                      id="member-reset-phone"
                      type="tel"
                      dir="ltr"
                      required
                      value={memberPhone}
                      onChange={(e) => setMemberPhone(e.target.value)}
                      placeholder="06XXXXXXXX"
                      className="scout-input min-h-[48px] text-[14px] rounded-xl px-4 text-left font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="member-reset-user" className="scout-label text-[13.5px] mb-1.5">
                    {isAr ? 'اسم المستخدم *' : "Nom d'utilisateur *"}
                  </label>
                  <input
                    id="member-reset-user"
                    type="text"
                    dir="ltr"
                    required
                    value={memberUsername}
                    onChange={(e) => setMemberUsername(e.target.value)}
                    placeholder="ahmed_scout"
                    className="scout-input min-h-[48px] text-[15px] rounded-xl px-4 text-left font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="member-reset-pass" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'كلمة المرور الجديدة *' : 'Nouveau mot de passe *'}
                    </label>
                    <div className="relative" dir="ltr">
                      <input
                        id="member-reset-pass"
                        type={showMemberPassword ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        required
                        value={memberPassword}
                        onChange={(e) => setMemberPassword(e.target.value)}
                        placeholder="••••••"
                        className="scout-input min-h-[48px] text-[15px] rounded-xl px-4 pr-11 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberPassword((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                      >
                        {showMemberPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="member-reset-confirm" className="scout-label text-[13.5px] mb-1.5">
                      {isAr ? 'تأكيد كلمة المرور *' : 'Confirmation *'}
                    </label>
                    <div className="relative" dir="ltr">
                      <input
                        id="member-reset-confirm"
                        type={showMemberConfirm ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="new-password"
                        required
                        value={memberConfirmPassword}
                        onChange={(e) => setMemberConfirmPassword(e.target.value)}
                        placeholder="••••••"
                        className="scout-input min-h-[48px] text-[15px] rounded-xl px-4 pr-11 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberConfirm((v) => !v)}
                        className="absolute top-1/2 -translate-y-1/2 right-1 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-[#073B70] cursor-pointer"
                      >
                        {showMemberConfirm ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {successMsg && (
                  <ScoutAlert variant="success" onDismiss={() => setSuccessMsg(null)}>
                    {successMsg}
                  </ScoutAlert>
                )}
                {errorMsg && (
                  <ScoutAlert variant="error" onDismiss={() => setErrorMsg(null)}>
                    {errorMsg}
                  </ScoutAlert>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="scout-btn scout-btn-navy w-full min-h-[50px] sm:min-h-[52px] text-[15.5px] font-extrabold rounded-xl mt-2"
                >
                  {loading && <SpinnerIcon className="w-4.5 h-4.5 animate-spin shrink-0" />}
                  <span>
                    {loading
                      ? isAr
                        ? 'جاري الإرسال...'
                        : 'Envoi...'
                      : isAr
                      ? 'إرسال طلب تعيين كلمة المرور'
                      : 'Envoyer la demande'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* Footer notice & App install */}
        <div className="px-6 sm:px-9 py-3.5 bg-[#F7F9FC] border-t border-[var(--scout-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[var(--scout-text-muted)]">
          <div className="flex items-center gap-1.5 min-w-0">
            <LockIcon className="w-3.5 h-3.5 text-[#073B70] shrink-0" />
            <span className="truncate font-semibold">
              {isMemberAction
                ? isAr
                  ? 'بوابة المنخرطين المؤمنة — منظمة الكشاف الوطني'
                  : 'Portail adhérents sécurisé'
                : isAr
                ? 'بوابة الإدارة والمنخرطين — منظمة الكشاف الوطني'
                : 'Portail Administration & Adhérents'}
            </span>
          </div>
          <PWAInstallButton lang={lang} variant="compact" className="shrink-0" />
        </div>
      </div>
    </section>
  );
}
