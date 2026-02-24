'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import {
  FiHome,
  FiSearch,
  FiMessageCircle,
  FiFileText,
  FiBookOpen,
  FiBookmark,
  FiSend,
  FiExternalLink,
  FiDownload,
  FiTrash2,
  FiChevronLeft,
  FiChevronRight,
  FiGrid,
  FiList,
  FiMenu,
  FiX,
  FiArrowRight,
  FiCheck,
  FiAlertCircle,
  FiRefreshCw,
  FiZap,
  FiLayers,
  FiTarget,
  FiAward,
} from 'react-icons/fi'

// =============================================
// AGENT IDS
// =============================================
const RESEARCH_AGENT_ID = '699d9f198ad1298add4e5449'
const TUTOR_AGENT_ID = '699d9efb4d9b8b973a73e2b2'
const LITERATURE_AGENT_ID = '699d9efb8ad1298add4e5444'
const STUDY_MATERIAL_AGENT_ID = '699d9efc811b7d800ed5f025'

// =============================================
// TYPESCRIPT INTERFACES
// =============================================
interface Paper {
  title?: string
  authors?: string[]
  abstract?: string
  published_date?: string
  categories?: string[]
  arxiv_id?: string
  pdf_link?: string
}

interface ResearchResponse {
  papers?: Paper[]
  total_results?: number
  query_summary?: string
}

interface Explanation {
  definition?: string
  detailed_explanation?: string
  example?: string
  analogy?: string
  key_takeaways?: string[]
}

interface TutorResponse {
  explanation?: Explanation
  citations?: string[]
  follow_up_questions?: string[]
  complexity_level?: string
}

interface ReviewSection {
  heading?: string
  content?: string
}

interface LiteratureReviewResponse {
  title?: string
  structure_type?: string
  introduction?: string
  sections?: ReviewSection[]
  research_gaps?: string
  conclusion?: string
  references?: string[]
}

interface QuizQuestion {
  question_number?: number
  question_text?: string
  question_type?: string
  options?: string[]
  correct_answer?: string
  explanation?: string
}

interface FlashCard {
  front?: string
  back?: string
}

interface KeyConcept {
  concept?: string
  explanation?: string
}

interface StudySection {
  title?: string
  content?: string
  practice_problems?: string[]
}

interface StudyMaterialResponse {
  topic?: string
  material_type?: string
  academic_level?: string
  content?: {
    quiz?: {
      questions?: QuizQuestion[]
    }
    flashcards?: {
      cards?: FlashCard[]
    }
    summary?: {
      overview?: string
      key_concepts?: KeyConcept[]
      key_points?: string[]
      conclusion?: string
    }
    study_guide?: {
      learning_objectives?: string[]
      sections?: StudySection[]
      review_questions?: string[]
      study_tips?: string[]
    }
  }
}

interface LibraryItem {
  id: string
  type: 'paper' | 'review' | 'material' | 'tutor_response'
  title: string
  data: any
  savedAt: string
  tags: string[]
}

interface TutorMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  data?: TutorResponse
  timestamp: string
}

type Screen = 'dashboard' | 'research' | 'tutor' | 'literature' | 'materials' | 'library'

// =============================================
// LIBRARY HELPERS
// =============================================
const LIBRARY_KEY = 'academihub_library'

function getLibrary(): LibraryItem[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LIBRARY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveToLibrary(item: LibraryItem): LibraryItem[] {
  const lib = getLibrary()
  const exists = lib.find((i) => i.id === item.id)
  if (exists) return lib
  const updated = [item, ...lib]
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(updated))
  return updated
}

function removeFromLibrary(id: string): LibraryItem[] {
  const lib = getLibrary().filter((i) => i.id !== id)
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib))
  return lib
}

function searchLibrary(query: string): LibraryItem[] {
  const lib = getLibrary()
  if (!query.trim()) return lib
  const q = query.toLowerCase()
  return lib.filter(
    (i) =>
      i.title.toLowerCase().includes(q) ||
      i.tags.some((t) => t.toLowerCase().includes(q)) ||
      i.type.toLowerCase().includes(q)
  )
}

// =============================================
// MARKDOWN RENDERER
// =============================================
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// =============================================
// SAMPLE DATA
// =============================================
const SAMPLE_PAPERS: Paper[] = [
  {
    title: 'Attention Is All You Need',
    authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit'],
    abstract: 'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.',
    published_date: '2017-06-12',
    categories: ['cs.CL', 'cs.LG'],
    arxiv_id: '1706.03762',
    pdf_link: 'https://arxiv.org/pdf/1706.03762',
  },
  {
    title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    authors: ['Jacob Devlin', 'Ming-Wei Chang', 'Kenton Lee', 'Kristina Toutanova'],
    abstract: 'We introduce a new language representation model called BERT, which stands for Bidirectional Encoder Representations from Transformers. Unlike recent language representation models, BERT is designed to pre-train deep bidirectional representations from unlabeled text by jointly conditioning on both left and right context in all layers.',
    published_date: '2018-10-11',
    categories: ['cs.CL'],
    arxiv_id: '1810.04805',
    pdf_link: 'https://arxiv.org/pdf/1810.04805',
  },
  {
    title: 'Deep Residual Learning for Image Recognition',
    authors: ['Kaiming He', 'Xiangyu Zhang', 'Shaoqing Ren', 'Jian Sun'],
    abstract: 'Deeper neural networks are more difficult to train. We present a residual learning framework to ease the training of networks that are substantially deeper than those used previously. We reformulate the layers as learning residual functions with reference to the layer inputs.',
    published_date: '2015-12-10',
    categories: ['cs.CV'],
    arxiv_id: '1512.03385',
    pdf_link: 'https://arxiv.org/pdf/1512.03385',
  },
]

const SAMPLE_TUTOR_RESPONSE: TutorResponse = {
  explanation: {
    definition: 'Quantum entanglement is a quantum mechanical phenomenon in which two or more particles become interconnected such that the quantum state of each particle cannot be described independently.',
    detailed_explanation: 'When particles become entangled, measuring a property of one particle instantaneously determines the corresponding property of the other, regardless of the distance separating them. This occurs because the entangled particles share a single quantum state. The phenomenon was famously called "spooky action at a distance" by Einstein.',
    example: 'Consider two entangled photons sent in opposite directions. If you measure the polarization of one photon and find it vertical, you instantly know the other photon has horizontal polarization, even if it is light-years away.',
    analogy: 'Imagine a pair of magical coins. When you flip them, no matter how far apart they are, if one lands on heads, the other always lands on tails. They are connected in a way that transcends physical distance.',
    key_takeaways: [
      'Entangled particles share a quantum state that cannot be described independently',
      'Measurement of one particle instantly affects the other regardless of distance',
      'Entanglement does not allow faster-than-light communication',
      'It is fundamental to quantum computing and quantum cryptography',
    ],
  },
  citations: [
    'Einstein, A., Podolsky, B., & Rosen, N. (1935). Physical Review, 47(10), 777.',
    'Bell, J. S. (1964). Physics Physique Fizika, 1(3), 195-200.',
  ],
  follow_up_questions: [
    'How is quantum entanglement used in quantum computing?',
    'What is the Bell inequality and why is it important?',
    'Can entanglement be used for faster-than-light communication?',
  ],
  complexity_level: 'Beginner',
}

const SAMPLE_LIBRARY_ITEMS: LibraryItem[] = [
  {
    id: 'sample-1',
    type: 'paper',
    title: 'Attention Is All You Need',
    data: SAMPLE_PAPERS[0],
    savedAt: '2025-01-15T10:30:00Z',
    tags: ['transformer', 'nlp', 'deep-learning'],
  },
  {
    id: 'sample-2',
    type: 'tutor_response',
    title: 'Quantum Entanglement Explanation',
    data: SAMPLE_TUTOR_RESPONSE,
    savedAt: '2025-01-14T14:20:00Z',
    tags: ['physics', 'quantum'],
  },
  {
    id: 'sample-3',
    type: 'material',
    title: 'Machine Learning Fundamentals - Quiz',
    data: { topic: 'Machine Learning', material_type: 'quiz', academic_level: 'Undergraduate' },
    savedAt: '2025-01-13T09:00:00Z',
    tags: ['ml', 'quiz'],
  },
]

// =============================================
// ERROR BOUNDARY
// =============================================
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// =============================================
// SIDEBAR COMPONENT
// =============================================
function Sidebar({
  activeScreen,
  onNavigate,
  libraryCount,
  mobileOpen,
  onCloseMobile,
}: {
  activeScreen: Screen
  onNavigate: (s: Screen) => void
  libraryCount: number
  mobileOpen: boolean
  onCloseMobile: () => void
}) {
  const navItems: { id: Screen; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <FiHome className="w-5 h-5" /> },
    { id: 'research', label: 'Research Discovery', icon: <FiSearch className="w-5 h-5" /> },
    { id: 'tutor', label: 'AI Tutor', icon: <FiMessageCircle className="w-5 h-5" /> },
    { id: 'literature', label: 'Literature Review', icon: <FiFileText className="w-5 h-5" /> },
    { id: 'materials', label: 'Study Materials', icon: <FiBookOpen className="w-5 h-5" /> },
    { id: 'library', label: 'My Library', icon: <FiBookmark className="w-5 h-5" /> },
  ]

  const sidebarClasses = mobileOpen
    ? 'fixed inset-0 z-50 w-64 translate-x-0'
    : 'fixed inset-y-0 left-0 z-50 w-64 -translate-x-full lg:translate-x-0'

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onCloseMobile} />
      )}
      <aside
        className={`${sidebarClasses} flex flex-col border-r bg-[hsl(35,25%,90%)] text-[hsl(30,22%,14%)] transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen`}
      >
        <div className="flex items-center justify-between p-6 pb-4">
          <h1 className="font-serif text-2xl font-bold tracking-wide text-[hsl(27,61%,26%)]">
            AcademiHub
          </h1>
          <button onClick={onCloseMobile} className="lg:hidden p-1 rounded hover:bg-[hsl(35,20%,85%)]">
            <FiX className="w-5 h-5" />
          </button>
        </div>
        <Separator className="mx-4 bg-[hsl(35,20%,85%)]" />
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = activeScreen === item.id
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id)
                  onCloseMobile()
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${isActive ? 'bg-[hsl(27,61%,26%)] text-[hsl(35,29%,98%)] shadow-sm' : 'hover:bg-[hsl(35,20%,85%)] text-[hsl(30,22%,14%)]'}`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.id === 'library' && libraryCount > 0 && (
                  <span className="ml-auto text-xs bg-[hsl(43,75%,38%)] text-[hsl(35,29%,98%)] px-2 py-0.5 rounded-full">
                    {libraryCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
        <div className="p-4 border-t border-[hsl(35,20%,85%)]">
          <AgentStatusPanel />
        </div>
      </aside>
    </>
  )
}

// =============================================
// AGENT STATUS PANEL
// =============================================
function AgentStatusPanel() {
  const agents = [
    { name: 'Research Discovery', id: RESEARCH_AGENT_ID },
    { name: 'AI Tutor', id: TUTOR_AGENT_ID },
    { name: 'Literature Review', id: LITERATURE_AGENT_ID },
    { name: 'Study Materials', id: STUDY_MATERIAL_AGENT_ID },
  ]

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">AI Agents</p>
      {agents.map((a) => (
        <div key={a.id} className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
          <span className="truncate">{a.name}</span>
        </div>
      ))}
    </div>
  )
}

// =============================================
// DASHBOARD SCREEN
// =============================================
function DashboardScreen({
  onNavigate,
  library,
  sampleMode,
}: {
  onNavigate: (s: Screen) => void
  library: LibraryItem[]
  sampleMode: boolean
}) {
  const displayLibrary = sampleMode && library.length === 0 ? SAMPLE_LIBRARY_ITEMS : library
  const paperCount = displayLibrary.filter((i) => i.type === 'paper').length
  const reviewCount = displayLibrary.filter((i) => i.type === 'review').length
  const materialCount = displayLibrary.filter((i) => i.type === 'material').length

  const quickActions = [
    {
      title: 'Search Papers',
      desc: 'Discover academic papers on ArXiv with AI-powered search',
      icon: <FiSearch className="w-6 h-6" />,
      target: 'research' as Screen,
    },
    {
      title: 'Ask Tutor',
      desc: 'Get explanations for complex concepts at any level',
      icon: <FiMessageCircle className="w-6 h-6" />,
      target: 'tutor' as Screen,
    },
    {
      title: 'Write Review',
      desc: 'Generate structured literature reviews automatically',
      icon: <FiFileText className="w-6 h-6" />,
      target: 'literature' as Screen,
    },
    {
      title: 'Create Materials',
      desc: 'Build quizzes, flashcards, summaries, and study guides',
      icon: <FiBookOpen className="w-6 h-6" />,
      target: 'materials' as Screen,
    },
  ]

  return (
    <div className="space-y-8">
      <Card className="bg-gradient-to-r from-[hsl(27,61%,26%)] to-[hsl(30,55%,25%)] text-[hsl(35,29%,98%)] border-none shadow-lg">
        <CardContent className="p-8">
          <h2 className="font-serif text-3xl font-bold tracking-wide mb-2">
            Welcome to AcademiHub
          </h2>
          <p className="text-[hsl(35,29%,90%)] text-base leading-relaxed max-w-2xl">
            Your AI-powered academic research and learning platform. Discover papers, learn concepts,
            write literature reviews, and create study materials -- all in one place.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quickActions.map((action) => (
          <Card
            key={action.title}
            className="bg-card shadow-sm hover:shadow-md transition-shadow cursor-pointer group border-border/30"
            onClick={() => onNavigate(action.target)}
          >
            <CardContent className="p-6 flex items-start gap-4">
              <div className="p-3 rounded-lg bg-[hsl(27,61%,26%)]/10 text-[hsl(27,61%,26%)] group-hover:bg-[hsl(27,61%,26%)] group-hover:text-[hsl(35,29%,98%)] transition-colors">
                {action.icon}
              </div>
              <div className="flex-1">
                <h3 className="font-serif text-lg font-semibold mb-1">{action.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{action.desc}</p>
                <div className="mt-3 flex items-center gap-1 text-sm font-medium text-[hsl(27,61%,26%)] group-hover:gap-2 transition-all">
                  Get started <FiArrowRight className="w-4 h-4" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="bg-card shadow-sm border-border/30">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {displayLibrary.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FiBookmark className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No activity yet. Start by searching for papers or asking the tutor.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayLibrary.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary/50 transition-colors"
                    >
                      <div className="p-2 rounded bg-secondary">
                        {item.type === 'paper' && <FiSearch className="w-4 h-4 text-muted-foreground" />}
                        {item.type === 'tutor_response' && <FiMessageCircle className="w-4 h-4 text-muted-foreground" />}
                        {item.type === 'review' && <FiFileText className="w-4 h-4 text-muted-foreground" />}
                        {item.type === 'material' && <FiBookOpen className="w-4 h-4 text-muted-foreground" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(item.savedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant="secondary" className="text-xs capitalize bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                        {item.type.replace('_', ' ')}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="bg-card shadow-sm border-border/30">
            <CardHeader>
              <CardTitle className="font-serif text-xl">Library Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div className="flex items-center gap-2">
                  <FiSearch className="w-4 h-4 text-[hsl(27,61%,26%)]" />
                  <span className="text-sm">Saved Papers</span>
                </div>
                <span className="text-lg font-semibold">{paperCount}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div className="flex items-center gap-2">
                  <FiFileText className="w-4 h-4 text-[hsl(43,75%,38%)]" />
                  <span className="text-sm">Reviews Generated</span>
                </div>
                <span className="text-lg font-semibold">{reviewCount}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div className="flex items-center gap-2">
                  <FiBookOpen className="w-4 h-4 text-[hsl(30,55%,25%)]" />
                  <span className="text-sm">Materials Created</span>
                </div>
                <span className="text-lg font-semibold">{materialCount}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// =============================================
// RESEARCH DISCOVERY SCREEN
// =============================================
function ResearchScreen({
  library,
  setLibrary,
  sampleMode,
}: {
  library: LibraryItem[]
  setLibrary: (lib: LibraryItem[]) => void
  sampleMode: boolean
}) {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<ResearchResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const displayPapers = sampleMode && !results ? SAMPLE_PAPERS : (results?.papers ?? [])
  const displaySummary = sampleMode && !results ? 'Showing sample results for transformer architectures' : (results?.query_summary ?? '')

  const handleSearch = async () => {
    if (!query.trim()) return
    setLoading(true)
    setError(null)
    try {
      const result = await callAIAgent(query, RESEARCH_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result as ResearchResponse | undefined
        setResults(data ?? { papers: [], total_results: 0, query_summary: '' })
      } else {
        setError(result?.error ?? 'Search failed. Please try again.')
      }
    } catch (e) {
      setError('An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  const handleSavePaper = (paper: Paper) => {
    const item: LibraryItem = {
      id: `paper-${paper?.arxiv_id ?? Date.now()}`,
      type: 'paper',
      title: paper?.title ?? 'Untitled Paper',
      data: paper,
      savedAt: new Date().toISOString(),
      tags: Array.isArray(paper?.categories) ? paper.categories : [],
    }
    const updated = saveToLibrary(item)
    setLibrary(updated)
  }

  const isPaperSaved = (paper: Paper) => {
    return library.some((i) => i.id === `paper-${paper?.arxiv_id}`)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold tracking-wide mb-2">Research Discovery</h2>
        <p className="text-sm text-muted-foreground">Search for academic papers across ArXiv using AI-powered discovery.</p>
      </div>

      <Card className="bg-card shadow-sm border-border/30">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <Input
              placeholder="Search topics, authors, keywords..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="flex-1 bg-background border-input focus:ring-2 focus:ring-ring"
            />
            <Button
              onClick={handleSearch}
              disabled={loading || !query.trim()}
              className="bg-primary text-primary-foreground hover:opacity-90 px-6"
            >
              {loading ? (
                <FiRefreshCw className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <FiSearch className="w-4 h-4 mr-2" />
              )}
              Search Papers
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="bg-destructive/10 border-destructive/30">
          <CardContent className="p-4 flex items-center gap-3">
            <FiAlertCircle className="w-5 h-5 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
          </CardContent>
        </Card>
      )}

      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="bg-card shadow-sm border-border/30">
              <CardContent className="p-6 space-y-3">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!loading && displayPapers.length === 0 && !error && (
        <div className="text-center py-16">
          <FiSearch className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
          <h3 className="font-serif text-lg font-semibold mb-2">Start exploring academic research</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Enter a topic, author name, or keyword above to discover relevant papers from ArXiv.
          </p>
        </div>
      )}

      {!loading && displaySummary && displayPapers.length > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <FiTarget className="w-4 h-4" />
          <span>{displaySummary}</span>
          {results?.total_results != null && (
            <Badge variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
              {results.total_results} results
            </Badge>
          )}
        </div>
      )}

      {!loading && Array.isArray(displayPapers) && displayPapers.length > 0 && (
        <div className="space-y-4">
          {displayPapers.map((paper, idx) => {
            const isExpanded = expandedId === (paper?.arxiv_id ?? String(idx))
            const saved = isPaperSaved(paper)
            return (
              <Card key={paper?.arxiv_id ?? idx} className="bg-card shadow-sm hover:shadow-md transition-shadow border-border/30">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : (paper?.arxiv_id ?? String(idx)))}
                        className="text-left w-full"
                      >
                        <h3 className="font-serif text-lg font-semibold leading-tight hover:text-[hsl(27,61%,26%)] transition-colors">
                          {paper?.title ?? 'Untitled'}
                        </h3>
                      </button>
                      <p className="text-sm text-muted-foreground mt-1">
                        {Array.isArray(paper?.authors) ? paper.authors.join(', ') : 'Unknown authors'}
                      </p>
                      {paper?.published_date && (
                        <p className="text-xs text-muted-foreground mt-1">{paper.published_date}</p>
                      )}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {Array.isArray(paper?.categories) &&
                          paper.categories.map((cat, ci) => (
                            <Badge key={ci} variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                              {cat}
                            </Badge>
                          ))}
                      </div>
                      {!isExpanded && paper?.abstract && (
                        <p className="text-sm text-muted-foreground mt-3 line-clamp-2 leading-relaxed">
                          {paper.abstract}
                        </p>
                      )}
                      {isExpanded && (
                        <div className="mt-4 space-y-3">
                          <div>
                            <h4 className="text-sm font-semibold mb-1">Abstract</h4>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {paper?.abstract ?? 'No abstract available.'}
                            </p>
                          </div>
                          {paper?.arxiv_id && (
                            <p className="text-xs text-muted-foreground">
                              ArXiv ID: {paper.arxiv_id}
                            </p>
                          )}
                          {paper?.pdf_link && (
                            <a
                              href={paper.pdf_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm font-medium text-[hsl(27,61%,26%)] hover:underline"
                            >
                              <FiExternalLink className="w-4 h-4" />
                              View PDF on ArXiv
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                    <Button
                      variant={saved ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => !saved && handleSavePaper(paper)}
                      disabled={saved}
                      className="flex-shrink-0"
                    >
                      {saved ? (
                        <>
                          <FiCheck className="w-4 h-4 mr-1" /> Saved
                        </>
                      ) : (
                        <>
                          <FiBookmark className="w-4 h-4 mr-1" /> Save
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

// =============================================
// AI TUTOR SCREEN
// =============================================
function TutorScreen({
  library,
  setLibrary,
  sampleMode,
}: {
  library: LibraryItem[]
  setLibrary: (lib: LibraryItem[]) => void
  sampleMode: boolean
}) {
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [complexity, setComplexity] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (sampleMode && messages.length === 0) {
      setMessages([
        {
          id: 'sample-user-1',
          role: 'user',
          content: 'What is quantum entanglement?',
          timestamp: new Date().toISOString(),
        },
        {
          id: 'sample-bot-1',
          role: 'assistant',
          content: '',
          data: SAMPLE_TUTOR_RESPONSE,
          timestamp: new Date().toISOString(),
        },
      ])
    }
  }, [sampleMode, messages.length])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = async (text?: string) => {
    const msg = text ?? input
    if (!msg.trim()) return

    const userMsg: TutorMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: msg,
      timestamp: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const fullMessage = `[Complexity: ${complexity}] ${msg}`
      const result = await callAIAgent(fullMessage, TUTOR_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result as TutorResponse | undefined
        const botMsg: TutorMessage = {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          content: '',
          data: data ?? {},
          timestamp: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, botMsg])
      } else {
        const errorMsg: TutorMessage = {
          id: `bot-err-${Date.now()}`,
          role: 'assistant',
          content: result?.error ?? 'Failed to get a response. Please try again.',
          timestamp: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, errorMsg])
      }
    } catch {
      const errorMsg: TutorMessage = {
        id: `bot-err-${Date.now()}`,
        role: 'assistant',
        content: 'An unexpected error occurred.',
        timestamp: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, errorMsg])
    } finally {
      setLoading(false)
    }
  }

  const handleSaveResponse = (msg: TutorMessage) => {
    const item: LibraryItem = {
      id: `tutor-${msg.id}`,
      type: 'tutor_response',
      title: msg.data?.explanation?.definition?.slice(0, 80) ?? 'Tutor Response',
      data: msg.data,
      savedAt: new Date().toISOString(),
      tags: ['tutor', msg.data?.complexity_level ?? 'general'].filter(Boolean),
    }
    const updated = saveToLibrary(item)
    setLibrary(updated)
  }

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)]">
      <div className="mb-4">
        <h2 className="font-serif text-2xl font-semibold tracking-wide mb-2">AI Tutor</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Ask questions about any academic topic. Select your complexity level for tailored explanations.
        </p>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground mr-2">Complexity:</span>
          {(['Beginner', 'Intermediate', 'Advanced'] as const).map((level) => (
            <button
              key={level}
              onClick={() => setComplexity(level)}
              className={`px-4 py-1.5 text-sm rounded-full transition-all ${complexity === level ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <Card className="flex-1 flex flex-col bg-card shadow-sm border-border/30 overflow-hidden">
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          <div className="space-y-4 pb-4">
            {messages.length === 0 && !sampleMode && (
              <div className="text-center py-16">
                <FiMessageCircle className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
                <h3 className="font-serif text-lg font-semibold mb-2">Ask me anything</h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Type a question about any academic concept. I will provide structured explanations with examples, analogies, and key takeaways.
                </p>
              </div>
            )}

            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-lg bg-primary text-primary-foreground px-4 py-3 rounded-2xl rounded-br-md shadow-sm">
                      <p className="text-sm">{msg.content}</p>
                    </div>
                  </div>
                )
              }
              if (msg.content && !msg.data) {
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-2xl bg-secondary px-4 py-3 rounded-2xl rounded-bl-md">
                      <p className="text-sm">{msg.content}</p>
                    </div>
                  </div>
                )
              }
              const d = msg.data
              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-2xl w-full space-y-3">
                    <Card className="bg-secondary/50 border-border/30 shadow-sm">
                      <CardContent className="p-4 space-y-4">
                        {d?.explanation?.definition && (
                          <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                              Definition
                            </h4>
                            <p className="text-sm leading-relaxed">{d.explanation.definition}</p>
                          </div>
                        )}
                        {d?.explanation?.detailed_explanation && (
                          <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                              Detailed Explanation
                            </h4>
                            <div className="text-sm leading-relaxed">
                              {renderMarkdown(d.explanation.detailed_explanation)}
                            </div>
                          </div>
                        )}
                        {d?.explanation?.example && (
                          <div className="bg-background/50 rounded-lg p-3">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                              Example
                            </h4>
                            <p className="text-sm leading-relaxed">{d.explanation.example}</p>
                          </div>
                        )}
                        {d?.explanation?.analogy && (
                          <div className="bg-[hsl(43,75%,38%)]/10 rounded-lg p-3">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-[hsl(43,75%,38%)] mb-1">
                              Analogy
                            </h4>
                            <p className="text-sm leading-relaxed">{d.explanation.analogy}</p>
                          </div>
                        )}
                        {Array.isArray(d?.explanation?.key_takeaways) &&
                          d.explanation.key_takeaways.length > 0 && (
                            <div>
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                                Key Takeaways
                              </h4>
                              <ul className="space-y-1.5">
                                {d.explanation.key_takeaways.map((t, i) => (
                                  <li key={i} className="flex items-start gap-2 text-sm">
                                    <FiCheck className="w-4 h-4 text-[hsl(43,75%,38%)] flex-shrink-0 mt-0.5" />
                                    <span className="leading-relaxed">{t}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        {d?.complexity_level && (
                          <Badge variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                            {d.complexity_level}
                          </Badge>
                        )}
                      </CardContent>
                    </Card>

                    {Array.isArray(d?.citations) && d.citations.length > 0 && (
                      <div className="px-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                          Citations
                        </p>
                        <ul className="space-y-1">
                          {d.citations.map((c, i) => (
                            <li key={i} className="text-xs text-muted-foreground leading-relaxed">
                              [{i + 1}] {c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {Array.isArray(d?.follow_up_questions) && d.follow_up_questions.length > 0 && (
                      <div className="flex flex-wrap gap-2 px-2">
                        {d.follow_up_questions.map((q, i) => (
                          <button
                            key={i}
                            onClick={() => handleSend(q)}
                            className="text-xs bg-secondary hover:bg-secondary/80 text-secondary-foreground px-3 py-1.5 rounded-full transition-colors"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2 px-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSaveResponse(msg)}
                        className="text-xs"
                      >
                        <FiBookmark className="w-3.5 h-3.5 mr-1" /> Save to Library
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-secondary px-4 py-3 rounded-2xl rounded-bl-md">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" />
                    <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border/30">
          <div className="flex gap-3">
            <Input
              placeholder="Ask a question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
              disabled={loading}
              className="flex-1 bg-background border-input focus:ring-2 focus:ring-ring"
            />
            <Button
              onClick={() => handleSend()}
              disabled={loading || !input.trim()}
              className="bg-primary text-primary-foreground hover:opacity-90"
            >
              <FiSend className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

// =============================================
// LITERATURE REVIEW SCREEN
// =============================================
function LiteratureScreen({
  library,
  setLibrary,
}: {
  library: LibraryItem[]
  setLibrary: (lib: LibraryItem[]) => void
}) {
  const [topic, setTopic] = useState('')
  const [structureType, setStructureType] = useState('Thematic')
  const [selectedPapers, setSelectedPapers] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [progressLabel, setProgressLabel] = useState('')
  const [review, setReview] = useState<LiteratureReviewResponse | null>(null)
  const [artifactFiles, setArtifactFiles] = useState<Array<{ file_url?: string; name?: string; format_type?: string }>>([])
  const [error, setError] = useState<string | null>(null)

  const savedPapers = library.filter((i) => i.type === 'paper')

  const togglePaper = (id: string) => {
    setSelectedPapers((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    )
  }

  const handleGenerate = async () => {
    if (!topic.trim()) return
    setLoading(true)
    setError(null)
    setReview(null)
    setArtifactFiles([])
    setProgress(10)
    setProgressLabel('Researching...')

    const progressTimer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev
        if (prev < 30) { setProgressLabel('Researching...'); return prev + 5 }
        if (prev < 60) { setProgressLabel('Synthesizing...'); return prev + 3 }
        setProgressLabel('Formatting...')
        return prev + 2
      })
    }, 2000)

    try {
      const selectedTitles = selectedPapers
        .map((id) => library.find((i) => i.id === id)?.title)
        .filter(Boolean)
      const papersContext = selectedTitles.length > 0
        ? ` Consider these papers: ${selectedTitles.join(', ')}.`
        : ''
      const message = `Generate a ${structureType.toLowerCase()} literature review on the topic: "${topic}".${papersContext}`

      const result = await callAIAgent(message, LITERATURE_AGENT_ID)
      clearInterval(progressTimer)
      setProgress(100)
      setProgressLabel('Complete')

      if (result.success) {
        const data = result?.response?.result as LiteratureReviewResponse | undefined
        setReview(data ?? null)
        const files = result?.module_outputs?.artifact_files
        if (Array.isArray(files)) {
          setArtifactFiles(files)
        }
        if (data?.title) {
          const item: LibraryItem = {
            id: `review-${Date.now()}`,
            type: 'review',
            title: data.title,
            data: data,
            savedAt: new Date().toISOString(),
            tags: ['literature-review', structureType.toLowerCase()],
          }
          const updated = saveToLibrary(item)
          setLibrary(updated)
        }
      } else {
        setError(result?.error ?? 'Failed to generate review.')
      }
    } catch {
      clearInterval(progressTimer)
      setError('An unexpected error occurred.')
    } finally {
      setTimeout(() => {
        setLoading(false)
        setProgress(0)
      }, 500)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold tracking-wide mb-2">Literature Review</h2>
        <p className="text-sm text-muted-foreground">
          Generate structured, citation-backed literature reviews on any research topic.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Card className="bg-card shadow-sm border-border/30">
            <CardHeader>
              <CardTitle className="font-serif text-lg">Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-sm font-medium mb-1.5 block">Research Topic</Label>
                <Input
                  placeholder="e.g., Machine learning in healthcare"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="bg-background border-input focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <Label className="text-sm font-medium mb-1.5 block">Review Structure</Label>
                <Select value={structureType} onValueChange={setStructureType}>
                  <SelectTrigger className="bg-background border-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Thematic">Thematic</SelectItem>
                    <SelectItem value="Chronological">Chronological</SelectItem>
                    <SelectItem value="Methodological">Methodological</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {savedPapers.length > 0 && (
                <div>
                  <Label className="text-sm font-medium mb-1.5 block">Select from Library</Label>
                  <ScrollArea className="h-40 border rounded-lg p-2 bg-background">
                    <div className="space-y-2">
                      {savedPapers.map((paper) => (
                        <div key={paper.id} className="flex items-center gap-2">
                          <Checkbox
                            id={paper.id}
                            checked={selectedPapers.includes(paper.id)}
                            onCheckedChange={() => togglePaper(paper.id)}
                          />
                          <label htmlFor={paper.id} className="text-sm truncate cursor-pointer">
                            {paper.title}
                          </label>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}

              <Button
                onClick={handleGenerate}
                disabled={loading || !topic.trim()}
                className="w-full bg-primary text-primary-foreground hover:opacity-90"
              >
                {loading ? (
                  <>
                    <FiRefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <FiFileText className="w-4 h-4 mr-2" />
                    Generate Review
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card className="bg-card shadow-sm border-border/30 min-h-[500px]">
            <CardContent className="p-6">
              {loading && (
                <div className="space-y-4">
                  <div className="text-center">
                    <FiRefreshCw className="w-8 h-8 mx-auto mb-3 text-primary animate-spin" />
                    <p className="text-sm font-medium mb-2">{progressLabel}</p>
                    <Progress value={progress} className="w-full max-w-xs mx-auto" />
                  </div>
                </div>
              )}

              {error && !loading && (
                <div className="flex items-center gap-3 p-4 bg-destructive/10 rounded-lg">
                  <FiAlertCircle className="w-5 h-5 text-destructive flex-shrink-0" />
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              {!loading && !review && !error && (
                <div className="text-center py-16">
                  <FiFileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
                  <h3 className="font-serif text-lg font-semibold mb-2">
                    Configure your review parameters
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Enter a research topic and select your preferred structure to generate a comprehensive literature review.
                  </p>
                </div>
              )}

              {!loading && review && (
                <ScrollArea className="h-[600px]">
                  <article className="prose prose-sm max-w-none space-y-6">
                    {review?.title && (
                      <h2 className="font-serif text-2xl font-bold tracking-wide">{review.title}</h2>
                    )}
                    {review?.structure_type && (
                      <Badge variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                        {review.structure_type}
                      </Badge>
                    )}
                    {review?.introduction && (
                      <section>
                        <h3 className="font-serif text-lg font-semibold mb-2">Introduction</h3>
                        <div className="text-sm leading-relaxed text-foreground">
                          {renderMarkdown(review.introduction)}
                        </div>
                      </section>
                    )}
                    {Array.isArray(review?.sections) &&
                      review.sections.map((sec, i) => (
                        <section key={i}>
                          <h3 className="font-serif text-lg font-semibold mb-2">
                            {sec?.heading ?? `Section ${i + 1}`}
                          </h3>
                          <div className="text-sm leading-relaxed text-foreground">
                            {renderMarkdown(sec?.content ?? '')}
                          </div>
                        </section>
                      ))}
                    {review?.research_gaps && (
                      <section>
                        <h3 className="font-serif text-lg font-semibold mb-2">Research Gaps</h3>
                        <div className="text-sm leading-relaxed text-foreground bg-[hsl(43,75%,38%)]/10 p-4 rounded-lg">
                          {renderMarkdown(review.research_gaps)}
                        </div>
                      </section>
                    )}
                    {review?.conclusion && (
                      <section>
                        <h3 className="font-serif text-lg font-semibold mb-2">Conclusion</h3>
                        <div className="text-sm leading-relaxed text-foreground">
                          {renderMarkdown(review.conclusion)}
                        </div>
                      </section>
                    )}
                    {Array.isArray(review?.references) && review.references.length > 0 && (
                      <section>
                        <h3 className="font-serif text-lg font-semibold mb-2">References</h3>
                        <ol className="list-decimal list-inside space-y-1">
                          {review.references.map((ref, i) => (
                            <li key={i} className="text-xs text-muted-foreground leading-relaxed">
                              {ref}
                            </li>
                          ))}
                        </ol>
                      </section>
                    )}
                  </article>
                  {artifactFiles.length > 0 && (
                    <div className="mt-6 flex flex-wrap gap-3">
                      {artifactFiles.map((file, i) => (
                        <a
                          key={i}
                          href={file?.file_url ?? '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:opacity-90 transition-opacity"
                        >
                          <FiDownload className="w-4 h-4" />
                          {file?.name ?? `Download File ${i + 1}`}
                        </a>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// =============================================
// STUDY MATERIALS SCREEN
// =============================================
function StudyMaterialsScreen({
  library,
  setLibrary,
}: {
  library: LibraryItem[]
  setLibrary: (lib: LibraryItem[]) => void
}) {
  const [topic, setTopic] = useState('')
  const [materialType, setMaterialType] = useState('quiz')
  const [academicLevel, setAcademicLevel] = useState('Undergraduate')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [materialData, setMaterialData] = useState<StudyMaterialResponse | null>(null)
  const [artifactFiles, setArtifactFiles] = useState<Array<{ file_url?: string; name?: string; format_type?: string }>>([])

  const handleGenerate = async () => {
    if (!topic.trim()) return
    setLoading(true)
    setError(null)
    setMaterialData(null)
    setArtifactFiles([])

    try {
      const message = `Generate ${materialType} on "${topic}" at ${academicLevel} level`
      const result = await callAIAgent(message, STUDY_MATERIAL_AGENT_ID)

      if (result.success) {
        const data = result?.response?.result as StudyMaterialResponse | undefined
        setMaterialData(data ?? null)
        const files = result?.module_outputs?.artifact_files
        if (Array.isArray(files)) {
          setArtifactFiles(files)
        }
        if (data?.topic) {
          const item: LibraryItem = {
            id: `material-${Date.now()}`,
            type: 'material',
            title: `${data.topic} - ${data?.material_type ?? materialType}`,
            data: data,
            savedAt: new Date().toISOString(),
            tags: [materialType, academicLevel.toLowerCase()],
          }
          const updated = saveToLibrary(item)
          setLibrary(updated)
        }
      } else {
        setError(result?.error ?? 'Failed to generate materials.')
      }
    } catch {
      setError('An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold tracking-wide mb-2">Study Materials</h2>
        <p className="text-sm text-muted-foreground">
          Create quizzes, flashcards, summaries, and study guides tailored to your academic level.
        </p>
      </div>

      <Card className="bg-card shadow-sm border-border/30">
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div className="md:col-span-2">
              <Label className="text-sm font-medium mb-1.5 block">Topic</Label>
              <Input
                placeholder="e.g., Organic Chemistry, World War II, Linear Algebra"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="bg-background border-input focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Academic Level</Label>
              <Select value={academicLevel} onValueChange={setAcademicLevel}>
                <SelectTrigger className="bg-background border-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="High School">High School</SelectItem>
                  <SelectItem value="Undergraduate">Undergraduate</SelectItem>
                  <SelectItem value="Graduate">Graduate</SelectItem>
                  <SelectItem value="Professional">Professional</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleGenerate}
              disabled={loading || !topic.trim()}
              className="bg-primary text-primary-foreground hover:opacity-90"
            >
              {loading ? (
                <>
                  <FiRefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <FiZap className="w-4 h-4 mr-2" />
                  Generate
                </>
              )}
            </Button>
          </div>

          <div className="mt-4">
            <Label className="text-sm font-medium mb-2 block">Material Type</Label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'quiz', label: 'Quiz', icon: <FiTarget className="w-4 h-4" /> },
                { id: 'flashcards', label: 'Flashcards', icon: <FiLayers className="w-4 h-4" /> },
                { id: 'summary', label: 'Summary', icon: <FiFileText className="w-4 h-4" /> },
                { id: 'study_guide', label: 'Study Guide', icon: <FiBookOpen className="w-4 h-4" /> },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setMaterialType(t.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all ${materialType === t.id ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="bg-destructive/10 border-destructive/30">
          <CardContent className="p-4 flex items-center gap-3">
            <FiAlertCircle className="w-5 h-5 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
          </CardContent>
        </Card>
      )}

      {loading && (
        <Card className="bg-card shadow-sm border-border/30">
          <CardContent className="p-8 text-center">
            <FiRefreshCw className="w-8 h-8 mx-auto mb-3 text-primary animate-spin" />
            <p className="text-sm font-medium">Generating {materialType.replace('_', ' ')}...</p>
            <div className="mt-4 space-y-2">
              <Skeleton className="h-4 w-3/4 mx-auto" />
              <Skeleton className="h-4 w-1/2 mx-auto" />
              <Skeleton className="h-4 w-2/3 mx-auto" />
            </div>
          </CardContent>
        </Card>
      )}

      {!loading && materialData && (
        <MaterialOutput data={materialData} artifactFiles={artifactFiles} />
      )}

      {!loading && !materialData && !error && (
        <div className="text-center py-16">
          <FiBookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
          <h3 className="font-serif text-lg font-semibold mb-2">Create your study materials</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Select a topic, material type, and academic level, then generate customized study materials.
          </p>
        </div>
      )}
    </div>
  )
}

// =============================================
// MATERIAL OUTPUT SUB-COMPONENTS
// =============================================
function MaterialOutput({
  data,
  artifactFiles,
}: {
  data: StudyMaterialResponse
  artifactFiles: Array<{ file_url?: string; name?: string; format_type?: string }>
}) {
  const content = data?.content
  const mType = data?.material_type?.toLowerCase() ?? ''

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-serif text-xl font-semibold">
            {data?.topic ?? 'Study Material'}
          </h3>
          <div className="flex gap-2 mt-1">
            {data?.material_type && (
              <Badge variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full capitalize">
                {data.material_type.replace('_', ' ')}
              </Badge>
            )}
            {data?.academic_level && (
              <Badge variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                {data.academic_level}
              </Badge>
            )}
          </div>
        </div>
        {artifactFiles.length > 0 && (
          <div className="flex gap-2">
            {artifactFiles.map((file, i) => (
              <a
                key={i}
                href={file?.file_url ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm hover:opacity-90 transition-opacity"
              >
                <FiDownload className="w-4 h-4" />
                {file?.name ?? 'Download'}
              </a>
            ))}
          </div>
        )}
      </div>

      {(mType === 'quiz' || mType.includes('quiz')) && content?.quiz && (
        <QuizRenderer quiz={content.quiz} />
      )}
      {(mType === 'flashcards' || mType.includes('flashcard')) && content?.flashcards && (
        <FlashcardRenderer flashcards={content.flashcards} />
      )}
      {(mType === 'summary' || mType.includes('summary')) && content?.summary && (
        <SummaryRenderer summary={content.summary} />
      )}
      {(mType === 'study_guide' || mType === 'study guide' || mType.includes('guide')) && content?.study_guide && (
        <StudyGuideRenderer guide={content.study_guide} />
      )}

      {!content?.quiz && !content?.flashcards && !content?.summary && !content?.study_guide && (
        <Card className="bg-card shadow-sm border-border/30">
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Material generated. Check the download links above for the full content.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function QuizRenderer({ quiz }: { quiz: { questions?: QuizQuestion[] } }) {
  const questions = Array.isArray(quiz?.questions) ? quiz.questions : []
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({})
  const [showAnswers, setShowAnswers] = useState(false)

  if (questions.length === 0) return null

  return (
    <div className="space-y-4">
      {questions.map((q, idx) => {
        const qNum = q?.question_number ?? idx + 1
        const options = Array.isArray(q?.options) ? q.options : []
        const isCorrect = selectedAnswers[idx] === q?.correct_answer
        return (
          <Card key={idx} className="bg-card shadow-sm border-border/30">
            <CardContent className="p-6">
              <p className="font-medium text-sm mb-3">
                <span className="text-[hsl(27,61%,26%)] mr-2">Q{qNum}.</span>
                {q?.question_text ?? ''}
              </p>
              <div className="space-y-2">
                {options.map((opt, oi) => {
                  const isSelected = selectedAnswers[idx] === opt
                  const showCorrectHighlight = showAnswers && opt === q?.correct_answer
                  const showWrongHighlight = showAnswers && isSelected && !isCorrect
                  return (
                    <button
                      key={oi}
                      onClick={() => {
                        if (!showAnswers) {
                          setSelectedAnswers((prev) => ({ ...prev, [idx]: opt }))
                        }
                      }}
                      className={`w-full text-left px-4 py-2.5 rounded-lg text-sm border transition-all ${showCorrectHighlight ? 'border-green-500 bg-green-50 text-green-800' : showWrongHighlight ? 'border-red-500 bg-red-50 text-red-800' : isSelected ? 'border-[hsl(27,61%,26%)] bg-[hsl(27,61%,26%)]/10' : 'border-border/30 hover:border-border'}`}
                    >
                      {opt}
                    </button>
                  )
                })}
              </div>
              {showAnswers && q?.explanation && (
                <div className="mt-3 p-3 bg-secondary/50 rounded-lg">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Explanation</p>
                  <p className="text-sm leading-relaxed">{q.explanation}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )
      })}
      <Button
        onClick={() => setShowAnswers(!showAnswers)}
        className="bg-primary text-primary-foreground hover:opacity-90"
      >
        <FiCheck className="w-4 h-4 mr-2" />
        {showAnswers ? 'Hide Answers' : 'Check Answers'}
      </Button>
    </div>
  )
}

function FlashcardRenderer({ flashcards }: { flashcards: { cards?: FlashCard[] } }) {
  const cards = Array.isArray(flashcards?.cards) ? flashcards.cards : []
  const [currentIndex, setCurrentIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)

  if (cards.length === 0) return null

  const currentCard = cards[currentIndex]

  const goNext = () => {
    setFlipped(false)
    setCurrentIndex((prev) => (prev + 1) % cards.length)
  }

  const goPrev = () => {
    setFlipped(false)
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length)
  }

  return (
    <div className="flex flex-col items-center space-y-6">
      <div className="text-sm text-muted-foreground">
        Card {currentIndex + 1} of {cards.length}
      </div>

      <div
        className="flashcard-perspective w-full max-w-lg cursor-pointer"
        onClick={() => setFlipped(!flipped)}
      >
        <div className={`flashcard-inner ${flipped ? 'flipped' : ''}`} style={{ minHeight: '250px' }}>
          <div className="flashcard-face inset-0">
            <Card className="h-full bg-card shadow-md border-border/30">
              <CardContent className="p-8 flex flex-col items-center justify-center h-full min-h-[250px]">
                <p className="text-xs uppercase tracking-wider text-muted-foreground mb-4">
                  Front - Click to flip
                </p>
                <p className="text-lg text-center font-medium leading-relaxed">
                  {currentCard?.front ?? ''}
                </p>
              </CardContent>
            </Card>
          </div>
          <div className="flashcard-face flashcard-back inset-0">
            <Card className="h-full bg-[hsl(27,61%,26%)] text-[hsl(35,29%,98%)] shadow-md border-none">
              <CardContent className="p-8 flex flex-col items-center justify-center h-full min-h-[250px]">
                <p className="text-xs uppercase tracking-wider text-[hsl(35,29%,90%)] mb-4">
                  Back - Click to flip
                </p>
                <p className="text-lg text-center leading-relaxed">
                  {currentCard?.back ?? ''}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={goPrev} size="sm">
          <FiChevronLeft className="w-4 h-4 mr-1" /> Previous
        </Button>
        <Button variant="outline" onClick={goNext} size="sm">
          Next <FiChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </div>
  )
}

function SummaryRenderer({
  summary,
}: {
  summary: {
    overview?: string
    key_concepts?: KeyConcept[]
    key_points?: string[]
    conclusion?: string
  }
}) {
  return (
    <Card className="bg-card shadow-sm border-border/30">
      <CardContent className="p-6 space-y-6">
        {summary?.overview && (
          <section>
            <h3 className="font-serif text-lg font-semibold mb-2">Overview</h3>
            <div className="text-sm leading-relaxed">{renderMarkdown(summary.overview)}</div>
          </section>
        )}

        {Array.isArray(summary?.key_concepts) && summary.key_concepts.length > 0 && (
          <section>
            <h3 className="font-serif text-lg font-semibold mb-3">Key Concepts</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {summary.key_concepts.map((kc, i) => (
                <div key={i} className="p-4 bg-secondary/50 rounded-lg">
                  <h4 className="font-semibold text-sm mb-1 text-[hsl(27,61%,26%)]">
                    {kc?.concept ?? ''}
                  </h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {kc?.explanation ?? ''}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {Array.isArray(summary?.key_points) && summary.key_points.length > 0 && (
          <section>
            <h3 className="font-serif text-lg font-semibold mb-2">Key Points</h3>
            <ul className="space-y-2">
              {summary.key_points.map((pt, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <FiCheck className="w-4 h-4 text-[hsl(43,75%,38%)] flex-shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {summary?.conclusion && (
          <section>
            <h3 className="font-serif text-lg font-semibold mb-2">Conclusion</h3>
            <div className="text-sm leading-relaxed">{renderMarkdown(summary.conclusion)}</div>
          </section>
        )}
      </CardContent>
    </Card>
  )
}

function StudyGuideRenderer({
  guide,
}: {
  guide: {
    learning_objectives?: string[]
    sections?: StudySection[]
    review_questions?: string[]
    study_tips?: string[]
  }
}) {
  return (
    <div className="space-y-4">
      {Array.isArray(guide?.learning_objectives) && guide.learning_objectives.length > 0 && (
        <Card className="bg-card shadow-sm border-border/30">
          <CardHeader>
            <CardTitle className="font-serif text-lg flex items-center gap-2">
              <FiTarget className="w-5 h-5 text-[hsl(27,61%,26%)]" />
              Learning Objectives
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {guide.learning_objectives.map((obj, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <FiCheck className="w-4 h-4 text-[hsl(43,75%,38%)] flex-shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{obj}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {Array.isArray(guide?.sections) &&
        guide.sections.map((sec, i) => (
          <Card key={i} className="bg-card shadow-sm border-border/30">
            <CardHeader>
              <CardTitle className="font-serif text-lg">{sec?.title ?? `Section ${i + 1}`}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {sec?.content && (
                <div className="text-sm leading-relaxed">{renderMarkdown(sec.content)}</div>
              )}
              {Array.isArray(sec?.practice_problems) && sec.practice_problems.length > 0 && (
                <div className="bg-secondary/50 rounded-lg p-4">
                  <h4 className="text-sm font-semibold mb-2">Practice Problems</h4>
                  <ol className="list-decimal list-inside space-y-1">
                    {sec.practice_problems.map((p, pi) => (
                      <li key={pi} className="text-sm text-muted-foreground leading-relaxed">
                        {p}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </CardContent>
          </Card>
        ))}

      {Array.isArray(guide?.review_questions) && guide.review_questions.length > 0 && (
        <Card className="bg-card shadow-sm border-border/30">
          <CardHeader>
            <CardTitle className="font-serif text-lg flex items-center gap-2">
              <FiAward className="w-5 h-5 text-[hsl(43,75%,38%)]" />
              Review Questions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal list-inside space-y-2">
              {guide.review_questions.map((q, i) => (
                <li key={i} className="text-sm leading-relaxed">
                  {q}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {Array.isArray(guide?.study_tips) && guide.study_tips.length > 0 && (
        <Card className="bg-[hsl(43,75%,38%)]/10 shadow-sm border-[hsl(43,75%,38%)]/20">
          <CardHeader>
            <CardTitle className="font-serif text-lg flex items-center gap-2">
              <FiZap className="w-5 h-5 text-[hsl(43,75%,38%)]" />
              Study Tips
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {guide.study_tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <span className="text-[hsl(43,75%,38%)] font-bold flex-shrink-0">{i + 1}.</span>
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// =============================================
// MY LIBRARY SCREEN
// =============================================
function LibraryScreen({
  library,
  setLibrary,
}: {
  library: LibraryItem[]
  setLibrary: (lib: LibraryItem[]) => void
}) {
  const [activeFilter, setActiveFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const filters = [
    { id: 'all', label: 'All Items' },
    { id: 'paper', label: 'Saved Papers' },
    { id: 'review', label: 'Literature Reviews' },
    { id: 'material', label: 'Study Materials' },
    { id: 'tutor_response', label: 'Bookmarked Responses' },
  ]

  const filteredItems = library.filter((item) => {
    const matchesFilter = activeFilter === 'all' || item.type === activeFilter
    const matchesSearch =
      !searchQuery.trim() ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchesFilter && matchesSearch
  })

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleBulkDelete = () => {
    let updated = library
    selectedIds.forEach((id) => {
      updated = removeFromLibrary(id)
    })
    setLibrary(updated)
    setSelectedIds(new Set())
  }

  const handleDelete = (id: string) => {
    const updated = removeFromLibrary(id)
    setLibrary(updated)
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  const typeIcon = (type: string) => {
    switch (type) {
      case 'paper':
        return <FiSearch className="w-4 h-4" />
      case 'review':
        return <FiFileText className="w-4 h-4" />
      case 'material':
        return <FiBookOpen className="w-4 h-4" />
      case 'tutor_response':
        return <FiMessageCircle className="w-4 h-4" />
      default:
        return <FiBookmark className="w-4 h-4" />
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold tracking-wide mb-2">My Library</h2>
        <p className="text-sm text-muted-foreground">
          Your saved papers, reviews, materials, and bookmarked tutor responses.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <Card className="bg-card shadow-sm border-border/30">
            <CardContent className="p-4 space-y-1">
              {filters.map((f) => {
                const count =
                  f.id === 'all'
                    ? library.length
                    : library.filter((i) => i.type === f.id).length
                return (
                  <button
                    key={f.id}
                    onClick={() => setActiveFilter(f.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all ${activeFilter === f.id ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary text-foreground'}`}
                  >
                    <span>{f.label}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${activeFilter === f.id ? 'bg-white/20' : 'bg-secondary text-muted-foreground'}`}>
                      {count}
                    </span>
                  </button>
                )
              })}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center gap-3">
            <Input
              placeholder="Search library..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-background border-input focus:ring-2 focus:ring-ring"
            />
            <div className="flex border rounded-lg overflow-hidden border-border/30">
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 transition-colors ${viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-secondary'}`}
              >
                <FiList className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 transition-colors ${viewMode === 'grid' ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-secondary'}`}
              >
                <FiGrid className="w-4 h-4" />
              </button>
            </div>
            {selectedIds.size > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleBulkDelete}
              >
                <FiTrash2 className="w-4 h-4 mr-1" />
                Delete ({selectedIds.size})
              </Button>
            )}
          </div>

          {filteredItems.length === 0 ? (
            <div className="text-center py-16">
              <FiBookmark className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
              <h3 className="font-serif text-lg font-semibold mb-2">No items yet</h3>
              <p className="text-sm text-muted-foreground">
                {activeFilter === 'all'
                  ? 'Save papers, generate reviews, or bookmark tutor responses to build your library.'
                  : `No ${filters.find((f) => f.id === activeFilter)?.label?.toLowerCase() ?? 'items'} found.`}
              </p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-2">
              {filteredItems.map((item) => (
                <Card key={item.id} className="bg-card shadow-sm hover:shadow-md transition-shadow border-border/30">
                  <CardContent className="p-4 flex items-center gap-4">
                    <Checkbox
                      checked={selectedIds.has(item.id)}
                      onCheckedChange={() => toggleSelect(item.id)}
                    />
                    <div className="p-2 rounded bg-secondary text-muted-foreground">
                      {typeIcon(item.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-muted-foreground">
                          {new Date(item.savedAt).toLocaleDateString()}
                        </span>
                        {Array.isArray(item.tags) &&
                          item.tags.slice(0, 3).map((tag, i) => (
                            <Badge key={i} variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0 rounded-full">
                              {tag}
                            </Badge>
                          ))}
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-xs capitalize bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full flex-shrink-0">
                      {item.type.replace('_', ' ')}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(item.id)}
                      className="text-muted-foreground hover:text-destructive flex-shrink-0"
                    >
                      <FiTrash2 className="w-4 h-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => (
                <Card key={item.id} className="bg-card shadow-sm hover:shadow-md transition-shadow border-border/30">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={selectedIds.has(item.id)}
                          onCheckedChange={() => toggleSelect(item.id)}
                        />
                        <div className="p-2 rounded bg-secondary text-muted-foreground">
                          {typeIcon(item.type)}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(item.id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <FiTrash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <h4 className="text-sm font-medium mb-2 line-clamp-2">{item.title}</h4>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="text-xs capitalize bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                        {item.type.replace('_', ' ')}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(item.savedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex gap-1 mt-2 flex-wrap">
                      {Array.isArray(item.tags) &&
                        item.tags.slice(0, 3).map((tag, i) => (
                          <Badge key={i} variant="secondary" className="text-xs bg-secondary text-secondary-foreground px-2 py-0 rounded-full">
                            {tag}
                          </Badge>
                        ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// =============================================
// MAIN PAGE COMPONENT
// =============================================
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)
  const [library, setLibrary] = useState<LibraryItem[]>([])
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    setLibrary(getLibrary())
  }, [])

  const handleLibraryUpdate = useCallback((newLib: LibraryItem[]) => {
    setLibrary(newLib)
  }, [])

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen bg-background text-foreground">
        <Sidebar
          activeScreen={activeScreen}
          onNavigate={setActiveScreen}
          libraryCount={library.length}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0 lg:ml-0">
          <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-4 bg-background/80 backdrop-blur-sm border-b border-border/30">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg hover:bg-secondary"
              >
                <FiMenu className="w-5 h-5" />
              </button>
              <h2 className="font-serif text-lg font-semibold capitalize lg:hidden">
                {activeScreen === 'dashboard'
                  ? 'Dashboard'
                  : activeScreen === 'research'
                    ? 'Research Discovery'
                    : activeScreen === 'tutor'
                      ? 'AI Tutor'
                      : activeScreen === 'literature'
                        ? 'Literature Review'
                        : activeScreen === 'materials'
                          ? 'Study Materials'
                          : 'My Library'}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-sm text-muted-foreground cursor-pointer">
                Sample Data
              </Label>
              <Switch
                id="sample-toggle"
                checked={sampleMode}
                onCheckedChange={setSampleMode}
              />
            </div>
          </header>

          <div className="p-6 lg:p-8 max-w-6xl mx-auto">
            {activeScreen === 'dashboard' && (
              <DashboardScreen
                onNavigate={setActiveScreen}
                library={library}
                sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'research' && (
              <ResearchScreen
                library={library}
                setLibrary={handleLibraryUpdate}
                sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'tutor' && (
              <TutorScreen
                library={library}
                setLibrary={handleLibraryUpdate}
                sampleMode={sampleMode}
              />
            )}
            {activeScreen === 'literature' && (
              <LiteratureScreen
                library={library}
                setLibrary={handleLibraryUpdate}
              />
            )}
            {activeScreen === 'materials' && (
              <StudyMaterialsScreen
                library={library}
                setLibrary={handleLibraryUpdate}
              />
            )}
            {activeScreen === 'library' && (
              <LibraryScreen
                library={library}
                setLibrary={handleLibraryUpdate}
              />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
