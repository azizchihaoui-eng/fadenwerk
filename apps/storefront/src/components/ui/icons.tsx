import type { LucideIcon, LucideProps } from 'lucide-react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  CircleHelp,
  Heart,
  Menu,
  MessageCircle,
  Minus,
  Package,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  SendHorizontal,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';

/** Lucide icons at the 1.5px stroke from DESIGN.md. Decorative by default (aria-hidden). */
function make(Icon: LucideIcon) {
  function Wrapped({ size = 20, strokeWidth = 1.5, ...props }: LucideProps) {
    return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" focusable="false" {...props} />;
  }
  Wrapped.displayName = Icon.displayName;
  return Wrapped;
}

export const ArrowRightIcon = make(ArrowRight);
export const CheckIcon = make(Check);
export const ChevronDownIcon = make(ChevronDown);
export const ChevronLeftIcon = make(ChevronLeft);
export const ChevronRightIcon = make(ChevronRight);
export const CardIcon = make(CreditCard);
export const HelpIcon = make(CircleHelp);
export const HeartIcon = make(Heart);
export const MenuIcon = make(Menu);
export const ChatIcon = make(MessageCircle);
export const MinusIcon = make(Minus);
export const PackageIcon = make(Package);
export const PauseIcon = make(Pause);
export const PlayIcon = make(Play);
export const PlusIcon = make(Plus);
export const ReturnIcon = make(RotateCcw);
export const RulerIcon = make(Ruler);
export const SearchIcon = make(Search);
export const SendIcon = make(SendHorizontal);
export const BagIcon = make(ShoppingBag);
export const FilterIcon = make(SlidersHorizontal);
export const StarIcon = make(Star);
export const TrashIcon = make(Trash2);
export const TruckIcon = make(Truck);
export const UserIcon = make(User);
export const CloseIcon = make(X);
