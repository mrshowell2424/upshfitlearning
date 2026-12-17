'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { useStoredValue, writeStoredValue } from '@/lib/hooks/useStoredValue'
import { User, Session } from '@supabase/supabase-js'
import { supabase, getSubscription, hasAllAccess } from '@/lib/auth'
import { PAYMENTS_ENABLED } from '@/lib/constants/access'

interface Subscription {
  id: string
  user_id: string
  tier: 'free' | 'pro' | 'school'
  status: 'active' | 'cancelled' | 'expired'
  created_at: string
  current_period_end?: string
  /** Hand-granted access, independent of anything Stripe wrote. */
  comped_until?: string | null
  comp_note?: string | null
}

/** What the preview toggle is currently forcing, if anything. */
export type PreviewTier = 'free' | 'pro' | null

/**
 * The preview toggle lets you see the site as a free teacher or an All-Access
 * one without a Stripe subscription. It only changes what the UI shows, so it is
 * kept behind an env flag rather than shipped on by default — once real
 * server-side gating exists, an always-on client switch would be a hole.
 */
const PREVIEW_ENABLED = process.env.NEXT_PUBLIC_PREVIEW_TOGGLE === 'true'
const PREVIEW_STORAGE_KEY = 'upshift:preview-tier'

interface AuthContextType {
  user: User | null
  /**
   * The live session, so anything needing an access token takes it from here.
   *
   * Components used to call supabase.auth.getSession() themselves, which meant
   * two independent reads of the same session that could disagree — the header
   * showed a signed-in teacher while the match page reported an expired
   * session and refused to load the All-Access content.
   */
  session: Session | null
  subscription: Subscription | null
  isPremium: boolean
  isLoading: boolean
  signOut: () => Promise<void>
  /** True when the preview toggle is available in this environment. */
  previewEnabled: boolean
  /** null means "use the real subscription". */
  previewTier: PreviewTier
  setPreviewTier: (tier: PreviewTier) => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  /**
   * The preview choice, restored so it survives navigation and reloads.
   *
   * There is no useState behind this any more. It used to be state that an
   * effect filled in after mount from localStorage, which meant the first
   * render of every page showed the real tier and the second showed the
   * previewed one. Reading the store during render removes that flicker;
   * see lib/hooks/useStoredValue for why an effect was needed before and
   * why it is not now.
   */
  const storedTier = useStoredValue(PREVIEW_STORAGE_KEY)
  const previewTier: PreviewTier =
    PREVIEW_ENABLED && (storedTier === 'free' || storedTier === 'pro') ? storedTier : null

  const setPreviewTier = (tier: PreviewTier) => {
    writeStoredValue(PREVIEW_STORAGE_KEY, tier)
  }

  useEffect(() => {
    const loadAuth = async () => {
      try {
        // Get current user
        if (supabase?.auth?.getUser) {
          // getSession reads storage; getUser verifies with the auth server.
          // Both are taken here so the token and the user always agree.
          if (supabase.auth.getSession) {
            const {
              data: { session: current },
            } = await supabase.auth.getSession()
            if (current) setSession(current)
          }

          const {
            data: { user },
          } = await supabase.auth.getUser()
          setUser(user)

          // If user exists, fetch their subscription
          if (user) {
            const sub = await getSubscription(user.id)
            setSubscription(sub as Subscription)
          }
        }
      } catch (error) {
        console.error('Auth initialization error:', error)
      } finally {
        setIsLoading(false)
      }
    }

    loadAuth()

    // Listen for auth changes
    let subscription: { unsubscribe: () => void } | null = null
    try {
      if (supabase?.auth?.onAuthStateChange) {
        const {
          data: { subscription: sub },
        } = supabase.auth.onAuthStateChange(async (event: string, session: Session | null) => {
          setSession(session)
          setUser(session?.user || null)

          if (session?.user) {
            const sub = await getSubscription(session.user.id)
            setSubscription(sub as Subscription)
          } else {
            setSubscription(null)
          }
        })
        subscription = sub
      }
    } catch (error) {
      console.error('Auth state change listener error:', error)
    }

    return () => {
      subscription?.unsubscribe()
    }
  }, [])

  const signOut = async () => {
    // supabase is a stub when the env vars are absent
    if (supabase?.auth?.signOut) await supabase.auth.signOut()
    setUser(null)
    setSession(null)
    setSubscription(null)
  }

  // While payments are off, an account is all it takes. The subscription is
  // still read and still honoured, so turning charging back on restores the
  // real distinction without anything else changing.
  const realIsPremium = PAYMENTS_ENABLED
    ? hasAllAccess(subscription)
    : Boolean(user)
  const effectiveIsPremium =
    PREVIEW_ENABLED && previewTier ? previewTier === 'pro' : realIsPremium

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        subscription,
        isPremium: effectiveIsPremium,
        isLoading,
        signOut,
        previewEnabled: PREVIEW_ENABLED,
        previewTier,
        setPreviewTier,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
