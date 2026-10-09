import { BookOpenText, CheckCircle2, Mic } from 'lucide-react'
import { Link } from 'react-router'
import type { DashboardSummary } from '@/api/types'
import { Button } from '@/components/ui/button'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { cn } from '@/lib/utils'
import { todayItems } from './today'

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

export function TodayHero({ summary }: { summary: DashboardSummary }) {
  const firstName = summary.name.split(' ')[0] || summary.name

  return (
    <section
      aria-labelledby="today-title"
      className="paper-grid overflow-hidden rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8"
    >
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-muted-foreground">Today</p>
            <h1 id="today-title" className="text-3xl font-semibold sm:text-4xl">
              {greeting()}, {firstName}
            </h1>
          </div>
          <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-5">
            {todayItems(summary).map(({ icon: Icon, text, done }) => (
              <li key={text} className="flex items-center gap-2 text-sm">
                {done ? (
                  <CheckCircle2 className="size-4 shrink-0 text-teal-strong" aria-hidden="true" />
                ) : (
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <span className={cn(done ? 'text-foreground' : 'text-muted-foreground')}>{text}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="coral" size="lg">
              <Link to="/app/conversation">
                <Mic aria-hidden="true" /> Start a 5-min conversation
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/app/daily-words">
                <BookOpenText aria-hidden="true" /> Practise today’s words
              </Link>
            </Button>
          </div>
        </div>
        <div className="hidden lg:block" aria-hidden="true">
          <VoiceOrb state="idle" size={150} label="" />
        </div>
      </div>
    </section>
  )
}
