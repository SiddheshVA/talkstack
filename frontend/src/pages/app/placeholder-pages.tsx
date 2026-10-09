import type { LucideIcon } from 'lucide-react'
import { BookOpenText, BriefcaseBusiness, MessagesSquare, NotebookPen } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/shared/empty-state'
import { PageHeader } from '@/components/shared/page-header'

interface PlaceholderProps {
  title: string
  description: string
  icon: LucideIcon
  emptyTitle: string
  emptyText: string
  /** What the user will be able to do here, as a short list. */
  preview: string[]
}

/** A section that is not built yet: says what is coming, without a dead button. */
function Placeholder({ title, description, icon, emptyTitle, emptyText, preview }: PlaceholderProps) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState
        icon={icon}
        title={emptyTitle}
        description={emptyText}
        action={
          <div className="flex flex-col items-center gap-5">
            <Badge variant="info">Coming soon</Badge>
            <ul className="flex flex-col gap-2 text-left text-sm text-muted-foreground">
              {preview.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <Button asChild variant="outline">
              <Link to="/app">Back to dashboard</Link>
            </Button>
          </div>
        }
      />
    </>
  )
}

export function DailyWordsPage() {
  return (
    <Placeholder
      title="Daily Words"
      description="Five words or phrases a day: three at your level and two a step above, from everyday, tech and interview English."
      icon={BookOpenText}
      emptyTitle="Today’s words will appear here"
      emptyText="Learn a word by using it in your own sentence. The coach checks that it sounds natural."
      preview={[
        'Five new words every day',
        'Meaning and a real example for each',
        'Use them in conversations for extra credit',
      ]}
    />
  )
}

export function ConversationPage() {
  return (
    <Placeholder
      title="Conversation"
      description="Talk through stand-ups, small talk and code reviews with a patient coach who corrects you gently."
      icon={MessagesSquare}
      emptyTitle="No conversations yet"
      emptyText="Your practice conversations, their corrections and scores will be listed here."
      preview={[
        'Pick a topic or let the coach choose',
        'Up to five gentle corrections per reply',
        'Fluency, grammar and vocabulary scores at the end',
      ]}
    />
  )
}

export function InterviewPage() {
  return (
    <Placeholder
      title="Interview"
      description="HR, technical and project rounds for fresher, junior and mid-level roles, in practice or mock mode."
      icon={BriefcaseBusiness}
      emptyTitle="No interviews yet"
      emptyText="Each answer gets a content score, language feedback and a better version to learn from."
      preview={[
        'Six software engineering roles',
        'Follow-up questions like a real interviewer',
        'Mock mode keeps the scores for the end',
      ]}
    />
  )
}

export function MistakesPage() {
  return (
    <Placeholder
      title="Mistake Book"
      description="Every correction from your sessions in one place, so the same mistake doesn’t come back."
      icon={NotebookPen}
      emptyTitle="Your mistake book is empty"
      emptyText="That’s a good thing for now. Corrections from your practice will collect here."
      preview={[
        'What you said next to a better version',
        'Grouped by grammar, vocabulary and more',
        'Your most common mistakes first',
      ]}
    />
  )
}
