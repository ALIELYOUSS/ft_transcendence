"use client"

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react"

const ToastContext = createContext<(message: string) => void>(() => {})

/** const notify = useToast(); notify("Saved") */
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const notify = useCallback((text: string) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(null), 2400)
  }, [])

  return (
    <ToastContext.Provider value={notify}>
      {children}
      {message && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#f5aa18] bg-linear-to-r from-[#f9b233] to-[#f59e0b] px-4 py-3 text-[0.8125rem] font-semibold text-brand-ink shadow-xl">
          {message}
        </div>
      )}
    </ToastContext.Provider>
  )
}
