import {
  Award,
  Backpack,
  BookOpen,
  Crown,
  CupSoda,
  FileText,
  Glasses,
  Gem,
  KeyRound,
  Package,
  Radar,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sparkles,
  Trophy,
  Wallet,
} from 'lucide-react'

export function CategoryIcon({ category, className = 'w-4 h-4' }: { category: string; className?: string }) {
  switch (category.toLowerCase()) {
    case 'electronics':
      return <Smartphone className={className} />
    case 'wallets':
      return <Wallet className={className} />
    case 'keys':
      return <KeyRound className={className} />
    case 'documents':
      return <FileText className={className} />
    case 'bags':
      return <Backpack className={className} />
    case 'bottles':
      return <CupSoda className={className} />
    case 'eyewear':
      return <Glasses className={className} />
    case 'jewelry':
      return <Gem className={className} />
    case 'books':
      return <BookOpen className={className} />
    case 'clothing':
      return <Shirt className={className} />
    default:
      return <Package className={className} />
  }
}

export function BadgeIcon({ icon, className = 'w-4 h-4' }: { icon: string; className?: string }) {
  switch (icon) {
    case 'sparkles':
      return <Sparkles className={className} />
    case 'radar':
      return <Radar className={className} />
    case 'shield-check':
      return <ShieldCheck className={className} />
    case 'award':
      return <Award className={className} />
    case 'trophy':
      return <Trophy className={className} />
    case 'crown':
      return <Crown className={className} />
    default:
      return <Award className={className} />
  }
}

export function categoryGradient(category: string, reportType: 'lost' | 'found'): string {
  if (reportType === 'lost') {
    switch (category.toLowerCase()) {
      case 'electronics':
        return 'from-orange-50 via-amber-50 to-rose-50 text-orange-700'
      case 'wallets':
      case 'documents':
        return 'from-rose-50 via-orange-50 to-amber-50 text-rose-700'
      default:
        return 'from-amber-50 via-orange-50 to-yellow-50 text-amber-700'
    }
  }
  switch (category.toLowerCase()) {
    case 'electronics':
      return 'from-teal-50 via-cyan-50 to-emerald-50 text-teal-700'
    case 'wallets':
    case 'documents':
    case 'keys':
      return 'from-emerald-50 via-teal-50 to-cyan-50 text-emerald-700'
    default:
      return 'from-sky-50 via-teal-50 to-emerald-50 text-teal-700'
  }
}

export function FindlyLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#0F766E" />
      <circle cx="20" cy="20" r="11" stroke="#99F6E4" strokeOpacity="0.45" strokeWidth="1.75" />
      <circle cx="20" cy="20" r="6.5" stroke="#5EEAD4" strokeOpacity="0.7" strokeWidth="1.75" />
      <path
        d="M20 10C15.58 10 12 13.58 12 18C12 23.25 20 30 20 30C20 30 28 23.25 28 18C28 13.58 24.42 10 20 10Z"
        fill="#FFFFFF"
      />
      <circle cx="20" cy="18" r="3" fill="#0F766E" />
    </svg>
  )
}
