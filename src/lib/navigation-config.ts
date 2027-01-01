import type { StaffRole } from './rbac';
import type { AppRoute } from '../types/navigation';

export type NavVisibility = 'all' | 'staff_or_admin' | 'admin_or_reviewer';

export type PrimaryHubId = 'home' | 'quran-hub' | 'learning-hub' | 'worship-hub' | 'more';

export type NavIconKey =
  | 'home'
  | 'book-open'
  | 'bookmark-check'
  | 'mic'
  | 'rotate-ccw'
  | 'calendar'
  | 'headphones'
  | 'users'
  | 'graduation-cap'
  | 'layers'
  | 'scroll-text'
  | 'shield-check'
  | 'compass'
  | 'message-question'
  | 'heart-handshake'
  | 'trophy'
  | 'baby'
  | 'user-check'
  | 'library'
  | 'search'
  | 'sparkles'
  | 'gift'
  | 'award'
  | 'bar-chart'
  | 'settings'
  | 'shield-alert'
  | 'file-check'
  | 'lock'
  | 'info'
  | 'download'
  | 'map'
  | 'user';

export interface NavItemSpec {
  id: string;
  route: AppRoute | '__search__';
  labelAr: string;
  shortLabelAr?: string;
  descriptionAr: string;
  icon: NavIconKey;
  visibility: NavVisibility;
  keywordsAr?: string;
}

export interface NavGroupSpec {
  id: string;
  labelAr: string;
  defaultOpen: boolean;
  visibility: NavVisibility;
  hubRoute?: AppRoute;
  items: NavItemSpec[];
}

export interface MoreDirectorySection {
  id: string;
  titleAr: string;
  descriptionAr: string;
  visibility: NavVisibility;
  items: readonly NavItemSpec[];
}

export interface RouteMeta {
  route: AppRoute;
  titleAr: string;
  subtitleAr: string;
  groupLabelAr: string;
  icon: NavIconKey;
  /** Whether to show the subtle unified breadcrumb bar above this page. */
  showPageHeader: boolean;
  /** Parent route for back navigation inside inner pages. */
  parentRoute?: AppRoute;
}

export interface AuthRoleView {
  isAdmin: boolean;
  staffRole: StaffRole | null;
}

export function canViewNavVisibility(visibility: NavVisibility, role: AuthRoleView): boolean {
  if (visibility === 'all') return true;
  if (visibility === 'staff_or_admin') {
    return (
      role.isAdmin ||
      role.staffRole === 'teacher' ||
      role.staffRole === 'scholar_reviewer' ||
      role.staffRole === 'researcher' ||
      role.staffRole === 'super_admin'
    );
  }
  if (visibility === 'admin_or_reviewer') {
    return (
      role.isAdmin ||
      role.staffRole === 'scholar_reviewer' ||
      role.staffRole === 'researcher' ||
      role.staffRole === 'super_admin'
    );
  }
  return false;
}

/**
 * Exact 5 primary tabs requested for the fixed mobile bottom navigation bar
 * and mirrored as the calm primary structure across desktop navigation.
 */
export const MOBILE_BOTTOM_TABS: ReadonlyArray<{
  id: PrimaryHubId;
  route: AppRoute;
  labelAr: string;
  icon: NavIconKey;
}> = [
  { id: 'home', route: 'home', labelAr: 'الرئيسية', icon: 'home' },
  { id: 'quran-hub', route: 'quran-hub', labelAr: 'القرآن', icon: 'book-open' },
  { id: 'learning-hub', route: 'learning-hub', labelAr: 'التعلم', icon: 'graduation-cap' },
  { id: 'worship-hub', route: 'worship-hub', labelAr: 'العبادة', icon: 'heart-handshake' },
  { id: 'more', route: 'more', labelAr: 'المزيد', icon: 'layers' },
];

/**
 * Maps every route to its primary top-level tab so active state stays clear
 * on both the mobile bottom bar and the desktop sidebar.
 */
export function getActivePrimaryTab(route: AppRoute): PrimaryHubId {
  switch (route) {
    case 'home':
      return 'home';
    case 'quran-hub':
    case 'mushaf':
    case 'memorize':
    case 'recite':
    case 'review':
    case 'planner':
    case 'reciters':
    case 'listen':
      return 'quran-hub';
    case 'learning-hub':
    case 'courses':
    case 'tajweed':
    case 'tafsir':
    case 'hadith':
    case 'seerah':
    case 'ask-religion':
    case 'verify-certificate':
      return 'learning-hub';
    case 'worship-hub':
    case 'dhikr':
    case 'challenges':
      return 'worship-hub';
    case 'more':
    case 'library':
    case 'kids':
    case 'teacher':
    case 'admin':
    case 'assistant':
    case 'dashboard':
    case 'settings':
    case 'auth':
    case 'install':
    case 'sources':
    case 'privacy':
    case 'about':
    case 'roadmap':
    default:
      return 'more';
  }
}

/**
 * Calm, unified 5-section desktop sidebar (+ role-gated الإدارة section) aligned
 * 1:1 with the mobile bottom navigation hubs. Every single AppRoute stays reachable.
 */
export const NAV_GROUPS: readonly NavGroupSpec[] = [
  {
    id: 'home',
    labelAr: 'الرئيسية',
    defaultOpen: true,
    visibility: 'all',
    hubRoute: 'home',
    items: [
      {
        id: 'home',
        route: 'home',
        labelAr: 'الصفحة الرئيسية',
        descriptionAr: 'ملخص هادئ ومتابعة آخر نشاط ونسبة التقدم اليومي.',
        icon: 'home',
        visibility: 'all',
      },
    ],
  },
  {
    id: 'quran',
    labelAr: 'القرآن',
    defaultOpen: true,
    visibility: 'all',
    hubRoute: 'quran-hub',
    items: [
      {
        id: 'quran-hub',
        route: 'quran-hub',
        labelAr: 'مركز القرآن',
        descriptionAr: 'المصحف، الحفظ، التسميع، المراجعة، الخطة والقراء.',
        icon: 'book-open',
        visibility: 'all',
      },
      {
        id: 'mushaf',
        route: 'mushaf',
        labelAr: 'المصحف الشريف',
        descriptionAr: 'مصحف المدينة (604 صفحة) والنص العثماني الموثق.',
        icon: 'book-open',
        visibility: 'all',
      },
      {
        id: 'memorize',
        route: 'memorize',
        labelAr: 'الحفظ',
        descriptionAr: 'تدرج الحفظ وإخفاء الآيات والربط بالتفسير.',
        icon: 'bookmark-check',
        visibility: 'all',
      },
      {
        id: 'recite',
        route: 'recite',
        labelAr: 'التسميع الذكي',
        descriptionAr: 'تتبع الكلمات وتلقين الصمت والتسجيل المحلي.',
        icon: 'mic',
        visibility: 'all',
      },
      {
        id: 'review',
        route: 'review',
        labelAr: 'المراجعة',
        descriptionAr: 'تثبيت المحفوظ وفق جدول المراجعة المتباعدة.',
        icon: 'rotate-ccw',
        visibility: 'all',
      },
      {
        id: 'planner',
        route: 'planner',
        labelAr: 'خطة الحفظ',
        descriptionAr: 'ضبط الهدف اليومي والأسبوعي والشهري.',
        icon: 'calendar',
        visibility: 'all',
      },
      {
        id: 'reciters',
        route: 'reciters',
        labelAr: 'القراء وإعدادات الصوت',
        descriptionAr: 'اختيار القارئ الافتراضي والتلاوات المرتلة.',
        icon: 'headphones',
        visibility: 'all',
      },
      {
        id: 'listen',
        route: 'listen',
        labelAr: 'الاستماع للتلاوة',
        descriptionAr: 'تشغيل السور مع التكرار والتحكم بالسرعة.',
        icon: 'headphones',
        visibility: 'all',
      },
    ],
  },
  {
    id: 'learning',
    labelAr: 'التعلم',
    defaultOpen: false,
    visibility: 'all',
    hubRoute: 'learning-hub',
    items: [
      {
        id: 'learning-hub',
        route: 'learning-hub',
        labelAr: 'مركز التعلم',
        descriptionAr: 'المسارات، المناهج، الدروس، الاختبارات والشهادات.',
        icon: 'graduation-cap',
        visibility: 'all',
      },
      {
        id: 'courses',
        route: 'courses',
        labelAr: 'المسارات والمناهج',
        descriptionAr: 'الأقسام العلمية والدروس والاختبارات المنظمة.',
        icon: 'graduation-cap',
        visibility: 'all',
      },
      {
        id: 'tajweed',
        route: 'tajweed',
        labelAr: 'التجويد',
        descriptionAr: '8 وحدات أساسية برواية حفص مع الاختبارات.',
        icon: 'shield-check',
        visibility: 'all',
      },
      {
        id: 'tafsir',
        route: 'tafsir',
        labelAr: 'التفسير الموثوق',
        descriptionAr: 'الميسر وابن كثير والسعدي والجلالين.',
        icon: 'scroll-text',
        visibility: 'all',
      },
      {
        id: 'hadith',
        route: 'hadith',
        labelAr: 'الأحاديث النبوية',
        descriptionAr: 'الأربعون النووية والقدسية والكتب الستة.',
        icon: 'layers',
        visibility: 'all',
      },
      {
        id: 'seerah',
        route: 'seerah',
        labelAr: 'السيرة النبوية',
        descriptionAr: '21 بابًا زمنيًا موثقًا مع اختبارات ومفضلة.',
        icon: 'compass',
        visibility: 'all',
      },
      {
        id: 'ask-religion',
        route: 'ask-religion',
        labelAr: 'اسأل عن دينك',
        descriptionAr: 'إرشاد من القرآن والسنة ومصادر أهل العلم.',
        icon: 'message-question',
        visibility: 'all',
      },
      {
        id: 'verify-certificate',
        route: 'verify-certificate',
        labelAr: 'الشهادات والتحقق',
        descriptionAr: 'التحقق من رمز شهادة إتمام مقرر تعليمي.',
        icon: 'award',
        visibility: 'all',
      },
    ],
  },
  {
    id: 'worship',
    labelAr: 'العبادة',
    defaultOpen: false,
    visibility: 'all',
    hubRoute: 'worship-hub',
    items: [
      {
        id: 'worship-hub',
        route: 'worship-hub',
        labelAr: 'مركز العبادة',
        descriptionAr: 'الأذكار، التسبيح، التحديات، والمتابعة اليومية.',
        icon: 'heart-handshake',
        visibility: 'all',
      },
      {
        id: 'dhikr',
        route: 'dhikr',
        labelAr: 'رحلة الذكر والأذكار',
        descriptionAr: 'التسبيح الذكي، الأهداف، خزانة الهدايا، والأذكار اليومية الموثقة.',
        icon: 'heart-handshake',
        visibility: 'all',
      },
      {
        id: 'challenges-worship',
        route: 'challenges',
        labelAr: 'التحديات والمكافآت',
        descriptionAr: 'تحديات هادئة، صناديق الهدايا، ورف «كنوزي».',
        icon: 'trophy',
        visibility: 'all',
      },
    ],
  },
  {
    id: 'more',
    labelAr: 'المزيد',
    defaultOpen: false,
    visibility: 'all',
    hubRoute: 'more',
    items: [
      {
        id: 'more-hub',
        route: 'more',
        labelAr: 'دليل كل المميزات',
        descriptionAr: 'بحث سريع في جميع أقسام وخدمات المنصة.',
        icon: 'layers',
        visibility: 'all',
      },
      {
        id: 'library',
        route: 'library',
        labelAr: 'المكتبة الإسلامية',
        descriptionAr: 'فهرس الكتب والمراجع الرسمية وقائمة القراءة.',
        icon: 'library',
        visibility: 'all',
      },
      {
        id: 'kids',
        route: 'kids',
        labelAr: 'براعم الإيمان وولي الأمر',
        descriptionAr: 'ركن الأطفال الآمن ولوحة متابعة ولي الأمر.',
        icon: 'baby',
        visibility: 'all',
      },
      {
        id: 'teacher',
        route: 'teacher',
        labelAr: 'المعلم والمراجعة',
        descriptionAr: 'بوابة المعلمين والباحثين والحلقات التعليمية.',
        icon: 'user-check',
        visibility: 'all',
      },
      {
        id: 'assistant',
        route: 'assistant',
        labelAr: 'المساعد الذكي',
        descriptionAr: 'تنظيم خطط الحفظ والمراجعة بعيدًا عن النص الشرعي.',
        icon: 'sparkles',
        visibility: 'all',
      },
      {
        id: 'dashboard',
        route: 'dashboard',
        labelAr: 'لوحة التقدم والإنجازات',
        descriptionAr: 'إحصاءات الحفظ والمراجعة والمزامنة السحابية.',
        icon: 'bar-chart',
        visibility: 'all',
      },
    ],
  },
  {
    id: 'admin',
    labelAr: 'الإدارة',
    defaultOpen: false,
    visibility: 'staff_or_admin',
    items: [
      {
        id: 'admin-portal',
        route: 'admin',
        labelAr: 'لوحة الإدارة والمراجعة',
        descriptionAr: 'اعتماد المحتوى البشري ومراقبة سلامة البيانات.',
        icon: 'shield-alert',
        visibility: 'admin_or_reviewer',
      },
      {
        id: 'admin-teacher',
        route: 'teacher',
        labelAr: 'إدارة المحتوى والصلاحيات',
        descriptionAr: 'متابعة المسودات والمجموعات والأدوار المعتمدة.',
        icon: 'file-check',
        visibility: 'staff_or_admin',
      },
    ],
  },
];

/** Utility & Transparency links (always accessible from Sidebar, More page & Footer). */
export const UTILITY_NAV_ITEMS: readonly NavItemSpec[] = [
  {
    id: 'settings',
    route: 'settings',
    labelAr: 'الإعدادات',
    descriptionAr: 'ضبط التسميع الصوتي والميكروفون والقارئ والعرض.',
    icon: 'settings',
    visibility: 'all',
    keywordsAr: 'صوت قارئ ميكروفون خط داكن فاتح اعدادات',
  },
  {
    id: 'auth',
    route: 'auth',
    labelAr: 'الحساب والمزامنة',
    descriptionAr: 'إدارة الدخول والملف الشخصي ومزامنة بياناتك.',
    icon: 'user',
    visibility: 'all',
    keywordsAr: 'تسجيل دخول حساب خروج بريد مزامنة',
  },
  {
    id: 'install',
    route: 'install',
    labelAr: 'تثبيت التطبيق',
    descriptionAr: 'تشغيل HIFZ كتطبيق مستقل على الهاتف والكمبيوتر.',
    icon: 'download',
    visibility: 'all',
    keywordsAr: 'تطبيق جوال ايفون اندرويد دون انترنت pwa',
  },
  {
    id: 'sources',
    route: 'sources',
    labelAr: 'المصادر والتحقق',
    descriptionAr: 'توثيق Tanzil v1.1 وبصمات SHA-256 ومراجع المنصة.',
    icon: 'file-check',
    visibility: 'all',
    keywordsAr: 'تنزيل مصحف بصمة توثيق مراجع',
  },
  {
    id: 'privacy',
    route: 'privacy',
    labelAr: 'سياسة الخصوصية',
    descriptionAr: 'حماية بيانات الكبار والأطفال والتسجيل المحلي.',
    icon: 'lock',
    visibility: 'all',
    keywordsAr: 'خصوصية امان بيانات اطفال حذف حساب',
  },
  {
    id: 'about',
    route: 'about',
    labelAr: 'من نحن',
    descriptionAr: 'رسالة HIFZ by AMIR والهوية البصرية.',
    icon: 'info',
    visibility: 'all',
    keywordsAr: 'امير صالح تعريف رسالة هوية',
  },
  {
    id: 'roadmap',
    route: 'roadmap',
    labelAr: 'خطة المراحل',
    descriptionAr: 'حالة تطوير مراحل المنصة بشفافية كاملة.',
    icon: 'map',
    visibility: 'all',
    keywordsAr: 'خارطة مراحل تطوير مستقبل',
  },
];

/**
 * Organized, searchable directory rendered inside the «المزيد» hub page.
 * Ensures every single platform feature is findable in seconds while enforcing RBAC.
 */
export const MORE_DIRECTORY_SECTIONS: readonly MoreDirectorySection[] = [
  {
    id: 'more-family-library',
    titleAr: 'المكتبة والأسرة والقصص',
    descriptionAr: 'القراءة الموثقة، ركن الأطفال، وقصص الأنبياء والسيرة.',
    visibility: 'all',
    items: [
      {
        id: 'dir-library',
        route: 'library',
        labelAr: 'المكتبة الإسلامية',
        descriptionAr: 'كتب ومراجع رسمية مصنفة مع قائمة القراءة والاقتباس.',
        icon: 'library',
        visibility: 'all',
        keywordsAr: 'كتب مراجع مكتبة قراءة اقتباس',
      },
      {
        id: 'dir-kids',
        route: 'kids',
        labelAr: 'براعم الإيمان',
        descriptionAr: 'ركن الأطفال الآمن بأنشطة محكومة بالمراجعة البشرية.',
        icon: 'baby',
        visibility: 'all',
        keywordsAr: 'اطفال براعم العاب تعليم صغار',
      },
      {
        id: 'dir-prophets-seerah',
        route: 'seerah',
        labelAr: 'قصص الأنبياء والسيرة النبوية',
        descriptionAr: '21 بابًا زمنيًا موثقًا من السيرة النبوية العطرة.',
        icon: 'compass',
        visibility: 'all',
        keywordsAr: 'سيرة انبياء قصص تاريخ نبوي غزوات',
      },
      {
        id: 'dir-parent',
        route: 'kids',
        labelAr: 'ولي الأمر',
        descriptionAr: 'لوحة متابعة الأسرة وتقدم الأطفال المحمية برمز PIN.',
        icon: 'shield-check',
        visibility: 'all',
        keywordsAr: 'اب ام اسرة متابعة رمز pin اطفال',
      },
    ],
  },
  {
    id: 'more-community-rewards',
    titleAr: 'المكافآت والمجموعات والمساعد',
    descriptionAr: 'التشجيع الهادئ وحلقات الدراسة والتخطيط الذكي.',
    visibility: 'all',
    items: [
      {
        id: 'dir-rewards',
        route: 'challenges',
        labelAr: 'المكافآت وكنوزي',
        descriptionAr: 'صناديق الهدايا كل 100 نقطة ورف «كنوزي» المجاني.',
        icon: 'gift',
        visibility: 'all',
        keywordsAr: 'هدايا صناديق كنوز نقاط مكافآت جوائز',
      },
      {
        id: 'dir-groups',
        route: 'challenges',
        labelAr: 'المجموعات والحلقات',
        descriptionAr: 'مجموعات الدراسة والواجبات والانضمام برمز الدعوة.',
        icon: 'users',
        visibility: 'all',
        keywordsAr: 'مجموعة حلقة طلاب واجب دعوة مجتمع',
      },
      {
        id: 'dir-assistant',
        route: 'assistant',
        labelAr: 'المساعد الذكي',
        descriptionAr: 'تنظيم جداول الحفظ والمراجعة بعيدًا عن الفتوى والنص الشرعي.',
        icon: 'sparkles',
        visibility: 'all',
        keywordsAr: 'مساعد ذكي خطة جدول تنظيم سؤال',
      },
      {
        id: 'dir-dashboard',
        route: 'dashboard',
        labelAr: 'لوحة التقدم والإنجازات',
        descriptionAr: 'تفاصيل الحفظ والمراجعة والاستماع والمزامنة السحابية.',
        icon: 'bar-chart',
        visibility: 'all',
        keywordsAr: 'احصائيات تقدم انجاز مزامنة تقارير',
      },
    ],
  },
  {
    id: 'more-education-staff',
    titleAr: 'المعلمون والأدوار',
    descriptionAr: 'بوابة المعلمين ومتابعة المجموعات ودورة المراجعة.',
    visibility: 'all',
    items: [
      {
        id: 'dir-teacher',
        route: 'teacher',
        labelAr: 'المعلم',
        descriptionAr: 'بوابة المعلمين وإدارة الحلقات ومتابعة الواجبات.',
        icon: 'user-check',
        visibility: 'all',
        keywordsAr: 'معلم استاذ شيخ حلقة واجبات طلاب',
      },
      {
        id: 'dir-certs',
        route: 'verify-certificate',
        labelAr: 'الشهادات والتحقق',
        descriptionAr: 'عرض شهادات المقررات المكتملة والتحقق من رموزها.',
        icon: 'award',
        visibility: 'all',
        keywordsAr: 'شهادة تحقق رمز طباعة مقرر',
      },
    ],
  },
  {
    id: 'more-admin-rbac',
    titleAr: 'الإدارة حسب الصلاحيات',
    descriptionAr: 'تظهر هذه الأدوات تلقائيًا للمشرفين والمراجعين والمعلمين المصرح لهم فقط.',
    visibility: 'staff_or_admin',
    items: [
      {
        id: 'dir-content-mgmt',
        route: 'teacher',
        labelAr: 'إدارة المحتوى والصلاحيات',
        descriptionAr: 'متابعة المسودات والمجموعات ومهام المراجعة البشرية.',
        icon: 'file-check',
        visibility: 'staff_or_admin',
        keywordsAr: 'ادارة محتوى مراجعة صلاحيات مسودات',
      },
      {
        id: 'dir-admin',
        route: 'admin',
        labelAr: 'لوحة الإدارة والمراجعة الشرعية',
        descriptionAr: 'اعتماد المحتوى البشري ومراقبة سلامة المنصة.',
        icon: 'shield-alert',
        visibility: 'admin_or_reviewer',
        keywordsAr: 'لوحة ادارة مشرف مراجعة اعتماد حوكمة',
      },
    ],
  },
  {
    id: 'more-quick-sections',
    titleAr: 'الأقسام الرئيسية للقرآن والتعلم والعبادة',
    descriptionAr: 'وصول مباشر إلى جميع صفحات المنصة الأساسية.',
    visibility: 'all',
    items: [
      { id: 'dir-q-mushaf', route: 'mushaf', labelAr: 'المصحف الشريف', descriptionAr: '604 صفحة نصي ومصوّر.', icon: 'book-open', visibility: 'all', keywordsAr: 'قران مصحف قراءة صفحات اجزاء' },
      { id: 'dir-q-memorize', route: 'memorize', labelAr: 'الحفظ المتدرج', descriptionAr: 'إخفاء الآيات وتكرارها.', icon: 'bookmark-check', visibility: 'all', keywordsAr: 'حفظ ايات تكرار تسميع' },
      { id: 'dir-q-recite', route: 'recite', labelAr: 'التسميع الذكي', descriptionAr: 'تسميع صوتي وتتبع الكلمات.', icon: 'mic', visibility: 'all', keywordsAr: 'تسميع ميكروفون صوت اختبار' },
      { id: 'dir-q-review', route: 'review', labelAr: 'المراجعة المتباعدة', descriptionAr: 'مراجعة المحفوظ يوميًا.', icon: 'rotate-ccw', visibility: 'all', keywordsAr: 'مراجعة تكرار متباعد تثبيت' },
      { id: 'dir-q-planner', route: 'planner', labelAr: 'خطة الحفظ', descriptionAr: 'حاسبة الورد والوتيرة اليومية.', icon: 'calendar', visibility: 'all', keywordsAr: 'خطة حفظ جدول يومي ورد' },
      { id: 'dir-q-reciters', route: 'reciters', labelAr: 'القراء الثمانية وإعدادات الصوت', descriptionAr: 'اختيار القارئ الافتراضي.', icon: 'headphones', visibility: 'all', keywordsAr: 'قارئ شيوخ تلاوة صوت عفاسي حصري' },
      { id: 'dir-q-listen', route: 'listen', labelAr: 'الاستماع للتلاوة', descriptionAr: 'تشغيل متواصل وتكرار آيات.', icon: 'headphones', visibility: 'all', keywordsAr: 'استماع سمع تلاوة صوتيات' },
      { id: 'dir-l-courses', route: 'courses', labelAr: 'المسارات والمناهج', descriptionAr: 'الدروس والاختبارات المنظمة.', icon: 'graduation-cap', visibility: 'all', keywordsAr: 'تعلم مناهج مسارات دروس اختبارات' },
      { id: 'dir-l-tajweed', route: 'tajweed', labelAr: 'أحكام التجويد', descriptionAr: '8 وحدات برواية حفص.', icon: 'shield-check', visibility: 'all', keywordsAr: 'تجويد احكام مخارج نون ميم' },
      { id: 'dir-l-tafsir', route: 'tafsir', labelAr: 'التفسير الموثوق', descriptionAr: 'الميسر وابن كثير والسعدي والجلالين.', icon: 'scroll-text', visibility: 'all', keywordsAr: 'تفسير معاني كلمات ايات' },
      { id: 'dir-l-hadith', route: 'hadith', labelAr: 'الأحاديث النبوية', descriptionAr: 'الأربعون النووية والقدسية والكتب الستة.', icon: 'layers', visibility: 'all', keywordsAr: 'حديث بخاري مسلم سنة اربعون' },
      { id: 'dir-l-ask', route: 'ask-religion', labelAr: 'اسأل عن دينك', descriptionAr: 'مراجع موثقة وإجابات مبسطة.', icon: 'message-question', visibility: 'all', keywordsAr: 'سؤال دين فقه عبادة عقيدة' },
      { id: 'dir-w-dhikr', route: 'dhikr', labelAr: 'الأذكار والتسبيح', descriptionAr: 'أذكار اليوم وعداد التسبيح.', icon: 'heart-handshake', visibility: 'all', keywordsAr: 'اذكار تسبيح صباح مساء ورد' },
      { id: 'dir-w-challenges', route: 'challenges', labelAr: 'التحديات والعبادات', descriptionAr: 'تحديات تشجيعية هادئة.', icon: 'trophy', visibility: 'all', keywordsAr: 'تحدي عبادة استمرارية هدف' },
    ],
  },
  {
    id: 'more-system',
    titleAr: 'الحساب والإعدادات والشفافية',
    descriptionAr: 'تخصيص التطبيق، التثبيت، المصادر، وحماية الخصوصية.',
    visibility: 'all',
    items: UTILITY_NAV_ITEMS,
  },
];

export const ROUTE_META: Record<AppRoute, RouteMeta> = {
  home: {
    route: 'home',
    titleAr: 'الرئيسية',
    subtitleAr: 'منصة HIFZ by AMIR للتعلم وحفظ القرآن الكريم.',
    groupLabelAr: 'الرئيسية',
    icon: 'home',
    showPageHeader: false,
  },
  'quran-hub': {
    route: 'quran-hub',
    titleAr: 'القرآن',
    subtitleAr: 'المصحف الشريف، الحفظ، التسميع الذكي، المراجعة، خطة الحفظ، والقراء.',
    groupLabelAr: 'القرآن',
    icon: 'book-open',
    showPageHeader: false,
    parentRoute: 'home',
  },
  'learning-hub': {
    route: 'learning-hub',
    titleAr: 'التعلم',
    subtitleAr: 'المسارات التعليمية، المناهج، الدروس، الاختبارات، والشهادات.',
    groupLabelAr: 'التعلم',
    icon: 'graduation-cap',
    showPageHeader: false,
    parentRoute: 'home',
  },
  'worship-hub': {
    route: 'worship-hub',
    titleAr: 'العبادة',
    subtitleAr: 'الأذكار، التسبيح، التحديات، متابعة العبادات، والمكافآت.',
    groupLabelAr: 'العبادة',
    icon: 'heart-handshake',
    showPageHeader: false,
    parentRoute: 'home',
  },
  more: {
    route: 'more',
    titleAr: 'المزيد',
    subtitleAr: 'دليل منظم وقابل للبحث لجميع مميزات وخدمات HIFZ by AMIR.',
    groupLabelAr: 'المزيد',
    icon: 'layers',
    showPageHeader: false,
    parentRoute: 'home',
  },
  mushaf: {
    route: 'mushaf',
    titleAr: 'المصحف الشريف',
    subtitleAr: 'قراءة المصحف النصي الموثق (Tanzil v1.1) والمصوّر (604 صفحة).',
    groupLabelAr: 'القرآن',
    icon: 'book-open',
    showPageHeader: false,
    parentRoute: 'quran-hub',
  },
  memorize: {
    route: 'memorize',
    titleAr: 'الحفظ المتدرج',
    subtitleAr: 'تقسيم الآيات والإخفاء التدريجي وربط التفسير والصوت.',
    groupLabelAr: 'القرآن',
    icon: 'bookmark-check',
    showPageHeader: true,
    parentRoute: 'quran-hub',
  },
  recite: {
    route: 'recite',
    titleAr: 'التسميع الصوتي الذكي',
    subtitleAr: 'تتبع الكلمات ومؤشر التلاوة والتسجيل المحلي الخاص.',
    groupLabelAr: 'القرآن',
    icon: 'mic',
    showPageHeader: true,
    parentRoute: 'quran-hub',
  },
  review: {
    route: 'review',
    titleAr: 'المراجعة المتباعدة',
    subtitleAr: 'جدول المراجعات المستحقة وتثبيت الآيات التي تحتاج عناية.',
    groupLabelAr: 'القرآن',
    icon: 'rotate-ccw',
    showPageHeader: true,
    parentRoute: 'quran-hub',
  },
  listen: {
    route: 'listen',
    titleAr: 'الاستماع للتلاوة',
    subtitleAr: 'تشغيل الآيات والسور مع التكرار والتحكم بالسرعة.',
    groupLabelAr: 'القرآن',
    icon: 'headphones',
    showPageHeader: true,
    parentRoute: 'quran-hub',
  },
  reciters: {
    route: 'reciters',
    titleAr: 'القراء الثمانية وإعدادات الصوت',
    subtitleAr: 'اختيار القارئ الافتراضي والتلاوات المرتلة برواية حفص.',
    groupLabelAr: 'القرآن',
    icon: 'headphones',
    showPageHeader: true,
    parentRoute: 'quran-hub',
  },
  planner: {
    route: 'planner',
    titleAr: 'خطة الحفظ',
    subtitleAr: 'اضبط هدفك اليومي والأسبوعي والشهري واحفظ خطتك.',
    groupLabelAr: 'القرآن',
    icon: 'calendar',
    showPageHeader: true,
    parentRoute: 'quran-hub',
  },
  courses: {
    route: 'courses',
    titleAr: 'المسارات والمناهج التعليمية',
    subtitleAr: 'تنظيم الدروس والاختبارات والمراحل العلمية في مكان واحد.',
    groupLabelAr: 'التعلم',
    icon: 'graduation-cap',
    showPageHeader: true,
    parentRoute: 'learning-hub',
  },
  tajweed: {
    route: 'tajweed',
    titleAr: 'أحكام التجويد',
    subtitleAr: 'ثماني وحدات تعليمية واختبارات فهم وفق رواية حفص.',
    groupLabelAr: 'التعلم',
    icon: 'shield-check',
    showPageHeader: true,
    parentRoute: 'learning-hub',
  },
  tafsir: {
    route: 'tafsir',
    titleAr: 'تفسير القرآن الكريم',
    subtitleAr: 'الميسر وابن كثير والسعدي والجلالين مرتبطة بكل آية.',
    groupLabelAr: 'التعلم',
    icon: 'scroll-text',
    showPageHeader: true,
    parentRoute: 'learning-hub',
  },
  hadith: {
    route: 'hadith',
    titleAr: 'الأحاديث النبوية الشريفة',
    subtitleAr: 'الأربعون النووية والقدسية والكتب الستة بمصادرها.',
    groupLabelAr: 'التعلم',
    icon: 'layers',
    showPageHeader: true,
    parentRoute: 'learning-hub',
  },
  seerah: {
    route: 'seerah',
    titleAr: 'السيرة النبوية',
    subtitleAr: 'رحلة زمنية موثقة من ٢١ بابًا مع اختبارات ومفضلة.',
    groupLabelAr: 'التعلم',
    icon: 'compass',
    showPageHeader: true,
    parentRoute: 'learning-hub',
  },
  'ask-religion': {
    route: 'ask-religion',
    titleAr: 'اسأل عن دينك',
    subtitleAr: 'الوصول إلى إجابات موثقة من القرآن والسنة ومصادر أهل العلم.',
    groupLabelAr: 'التعلم',
    icon: 'message-question',
    showPageHeader: true,
    parentRoute: 'learning-hub',
  },
  'verify-certificate': {
    route: 'verify-certificate',
    titleAr: 'الشهادات والتحقق',
    subtitleAr: 'افحص رمز شهادة إتمام مقرر تعليمي واطبعها محليًا.',
    groupLabelAr: 'التعلم',
    icon: 'award',
    showPageHeader: true,
    parentRoute: 'learning-hub',
  },
  dhikr: {
    route: 'dhikr',
    titleAr: 'رحلة الذكر والأذكار الموثقة',
    subtitleAr: 'التسبيح الذكي، الأهداف الشخصية، خزانة الهدايا، والأذكار اليومية الموثقة.',
    groupLabelAr: 'العبادة',
    icon: 'heart-handshake',
    showPageHeader: true,
    parentRoute: 'worship-hub',
  },
  challenges: {
    route: 'challenges',
    titleAr: 'التحديات والمكافآت والمجموعات',
    subtitleAr: 'صناديق الهدايا، رف «كنوزي»، التحديات الهادئة، ومجموعات الدراسة.',
    groupLabelAr: 'العبادة',
    icon: 'trophy',
    showPageHeader: true,
    parentRoute: 'worship-hub',
  },
  kids: {
    route: 'kids',
    titleAr: 'براعم الإيمان ولوحة ولي الأمر',
    subtitleAr: 'ركن الأطفال الآمن مع بوابة اعتماد بشري ومتابعة الأسرة.',
    groupLabelAr: 'المزيد',
    icon: 'baby',
    showPageHeader: true,
    parentRoute: 'more',
  },
  teacher: {
    route: 'teacher',
    titleAr: 'المعلمون والحوكمة والأدوار',
    subtitleAr: 'متابعة مجموعات الدراسة والواجبات ودورة المراجعة البشرية.',
    groupLabelAr: 'المزيد',
    icon: 'user-check',
    showPageHeader: true,
    parentRoute: 'more',
  },
  library: {
    route: 'library',
    titleAr: 'المكتبة الإسلامية الموثوقة',
    subtitleAr: 'كتب ومراجع رسمية مصنفة مع قائمة القراءة والاقتباس.',
    groupLabelAr: 'المزيد',
    icon: 'library',
    showPageHeader: true,
    parentRoute: 'more',
  },
  assistant: {
    route: 'assistant',
    titleAr: 'المساعد التعليمي الذكي',
    subtitleAr: 'مساعدة في تخطيط الجداول الدراسية بعيدًا عن النص الشرعي.',
    groupLabelAr: 'المزيد',
    icon: 'sparkles',
    showPageHeader: true,
    parentRoute: 'more',
  },
  dashboard: {
    route: 'dashboard',
    titleAr: 'لوحة التقدم والإنجازات',
    subtitleAr: 'ملخص الحفظ والمراجعة والاستماع والمزامنة السحابية.',
    groupLabelAr: 'المزيد',
    icon: 'bar-chart',
    showPageHeader: true,
    parentRoute: 'more',
  },
  admin: {
    route: 'admin',
    titleAr: 'لوحة الإدارة والمراجعة الشرعية',
    subtitleAr: 'مراجعة المحتوى المعلّق والتحقق من سلامة المنصة.',
    groupLabelAr: 'الإدارة',
    icon: 'shield-alert',
    showPageHeader: true,
    parentRoute: 'more',
  },
  settings: {
    route: 'settings',
    titleAr: 'الإعدادات',
    subtitleAr: 'تخصيص التسميع الصوتي والقارئ الافتراضي وتفضيلات العرض.',
    groupLabelAr: 'المزيد',
    icon: 'settings',
    showPageHeader: true,
    parentRoute: 'more',
  },
  auth: {
    route: 'auth',
    titleAr: 'الحساب والمزامنة',
    subtitleAr: 'إدارة حسابك أو المتابعة بوضع الزائر مع حفظ محلي.',
    groupLabelAr: 'المزيد',
    icon: 'user',
    showPageHeader: true,
    parentRoute: 'more',
  },
  install: {
    route: 'install',
    titleAr: 'تثبيت ومشاركة التطبيق',
    subtitleAr: 'دليل تثبيت HIFZ by AMIR على Android وiPhone والكمبيوتر.',
    groupLabelAr: 'المزيد',
    icon: 'download',
    showPageHeader: true,
    parentRoute: 'more',
  },
  sources: {
    route: 'sources',
    titleAr: 'المصادر والتحقق',
    subtitleAr: 'توثيق المصادر القرآنية والحديثية وبصمات SHA-256.',
    groupLabelAr: 'المزيد',
    icon: 'file-check',
    showPageHeader: true,
    parentRoute: 'more',
  },
  privacy: {
    route: 'privacy',
    titleAr: 'سياسة الخصوصية',
    subtitleAr: 'ضوابط حماية البيانات والتسجيل المحلي وحذف الحساب.',
    groupLabelAr: 'المزيد',
    icon: 'lock',
    showPageHeader: true,
    parentRoute: 'more',
  },
  about: {
    route: 'about',
    titleAr: 'من نحن',
    subtitleAr: 'التعريف بمنصة HIFZ by AMIR وهويتها البصرية.',
    groupLabelAr: 'المزيد',
    icon: 'info',
    showPageHeader: true,
    parentRoute: 'more',
  },
  roadmap: {
    route: 'roadmap',
    titleAr: 'خطة المراحل التنفيذية',
    subtitleAr: 'توثيق شفاف لمراحل بناء المنصة وما ينتظر المراجعة.',
    groupLabelAr: 'المزيد',
    icon: 'map',
    showPageHeader: true,
    parentRoute: 'more',
  },
};

export function getVisibleNavGroups(role: AuthRoleView): NavGroupSpec[] {
  return NAV_GROUPS.filter((g) => canViewNavVisibility(g.visibility, role))
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => canViewNavVisibility(i.visibility, role)),
    }))
    .filter((g) => g.items.length > 0);
}

export function getVisibleMoreDirectorySections(role: AuthRoleView): MoreDirectorySection[] {
  return MORE_DIRECTORY_SECTIONS.filter((s) => canViewNavVisibility(s.visibility, role))
    .map((s) => ({
      ...s,
      items: s.items.filter((i) => canViewNavVisibility(i.visibility, role)),
    }))
    .filter((s) => s.items.length > 0);
}

export function getAllReachableRoutes(role: AuthRoleView): Set<AppRoute> {
  const routes = new Set<AppRoute>();
  for (const group of getVisibleNavGroups(role)) {
    for (const item of group.items) {
      if (item.route !== '__search__') routes.add(item.route);
    }
  }
  for (const section of getVisibleMoreDirectorySections(role)) {
    for (const item of section.items) {
      if (item.route !== '__search__') routes.add(item.route);
    }
  }
  for (const util of UTILITY_NAV_ITEMS) {
    if (canViewNavVisibility(util.visibility, role) && util.route !== '__search__') {
      routes.add(util.route);
    }
  }
  return routes;
}
