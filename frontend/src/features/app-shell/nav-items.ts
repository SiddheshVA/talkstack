import {
  BookOpenText,
  BriefcaseBusiness,
  Gauge,
  LayoutDashboard,
  MessagesSquare,
  NotebookPen,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  /** Bottom navigation has about 60px per item on a phone. */
  shortLabel: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/app', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { to: '/app/daily-words', label: 'Daily Words', shortLabel: 'Words', icon: BookOpenText },
  { to: '/app/conversation', label: 'Conversation', shortLabel: 'Talk', icon: MessagesSquare },
  { to: '/app/interview', label: 'Interview', shortLabel: 'Interview', icon: BriefcaseBusiness },
  { to: '/app/mistakes', label: 'Mistake Book', shortLabel: 'Mistakes', icon: NotebookPen },
  { to: '/app/level-test', label: 'Level Test', shortLabel: 'Level', icon: Gauge },
]
