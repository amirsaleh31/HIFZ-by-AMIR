import {
  Award,
  Baby,
  BarChart3,
  BookOpen,
  BookmarkCheck,
  Calendar,
  Compass,
  Download,
  FileCheck2,
  Gift,
  GraduationCap,
  Headphones,
  HeartHandshake,
  Home,
  Info,
  Layers,
  Library,
  Lock,
  Map,
  MessageCircleQuestion,
  Mic,
  RotateCcw,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import type { NavIconKey } from '../../lib/navigation-config';

interface NavIconProps {
  name: NavIconKey;
  className?: string;
}

export function NavIcon({ name, className = 'h-4 w-4' }: NavIconProps) {
  const props = { className, 'aria-hidden': true as const };
  switch (name) {
    case 'home':
      return <Home {...props} />;
    case 'book-open':
      return <BookOpen {...props} />;
    case 'bookmark-check':
      return <BookmarkCheck {...props} />;
    case 'mic':
      return <Mic {...props} />;
    case 'rotate-ccw':
      return <RotateCcw {...props} />;
    case 'calendar':
      return <Calendar {...props} />;
    case 'headphones':
      return <Headphones {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'graduation-cap':
      return <GraduationCap {...props} />;
    case 'layers':
      return <Layers {...props} />;
    case 'scroll-text':
      return <ScrollText {...props} />;
    case 'shield-check':
      return <ShieldCheck {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'message-question':
      return <MessageCircleQuestion {...props} />;
    case 'heart-handshake':
      return <HeartHandshake {...props} />;
    case 'trophy':
      return <Trophy {...props} />;
    case 'baby':
      return <Baby {...props} />;
    case 'user-check':
      return <UserCheck {...props} />;
    case 'library':
      return <Library {...props} />;
    case 'search':
      return <Search {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'gift':
      return <Gift {...props} />;
    case 'award':
      return <Award {...props} />;
    case 'bar-chart':
      return <BarChart3 {...props} />;
    case 'settings':
      return <Settings {...props} />;
    case 'shield-alert':
      return <ShieldAlert {...props} />;
    case 'file-check':
      return <FileCheck2 {...props} />;
    case 'lock':
      return <Lock {...props} />;
    case 'info':
      return <Info {...props} />;
    case 'download':
      return <Download {...props} />;
    case 'map':
      return <Map {...props} />;
    case 'user':
    default:
      return <User {...props} />;
  }
}
