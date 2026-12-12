"use client"

import { useState , useEffect} from "react"
import { CircleAlert } from "lucide-react"
import { getMyBlogs, getUserBlogs, type BlogPost} from "@/lib/blogs"
import { ProfileBlogViewer } from "./ProfileBlogViewer"
import { useSearchParams } from 'next/navigation';
import { useT } from "@/lib/i18n/client";

type Props = {
  userId: string
  isOwner: boolean
  author: {
    username: string
    avatarUrl?: string | null
  }
}

export function ProfileBlogs(props: Props) {
  return <BlogList key={props.userId} {...props} />
}

function BlogList({userId, isOwner, author}: Props) {
  const t = useT()
  const searchParams = useSearchParams()
  const [blogs, setBlogs] = useState<BlogPost[]>([])
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  function handleDelete(blogId: string) {
    setBlogs((current) => current.filter((blog) => blog.id !== blogId))
    setOpenIndex(null)
  }

  useEffect(() => {
    let active = true
    
    async function loadBlogs() {
      setLoading(true)
      setError("")

    try{
      const data = isOwner ? await getMyBlogs() : await getUserBlogs(userId)
      if (active)
          setBlogs(data)
    }
    catch (error){
      if (active)
          setError(error instanceof Error ? error.message : "Could not load blogs")
      } finally {
        if (active)
            setLoading(false)
      }
  }
  void loadBlogs()

  return () => { active = false}
  }, [userId, isOwner])


  useEffect(() => {
    const blogId = searchParams.get("blog")
    if (!blogId) return

    const found = blogs.findIndex((blog) => blog.id === blogId)
    if (found >= 0) setOpenIndex(found)
  }, [blogs, searchParams])

  function closeViewer() {
    setOpenIndex(null)
    const url = new URL(window.location.href)
    if (url.searchParams.has("blog")) {
      url.searchParams.delete("blog")
      window.history.replaceState(window.history.state, "", url)
    }
  }

  if (loading)
      return (<p className="text-sm text-ink-muted"> {t("profile.loadingBlogs")} </p>)
  if (error)
  {
    return (<p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
      <CircleAlert className="size-4 shrink-0" aria-hidden/> {error}
    </p>)
  }

  return (
    <>
      {blogs.length === 0 ? (
        <p className="py-10 text-center text-sm text-ink-muted">
        {t("profile.noBlogs")}</p>
      ) : (
      <ul className="grid gap-3.5 md:grid-cols-2" aria-label="Blog posts">
        {blogs.map((post, index) => (
          <li key={post.id}>
            <button
              type="button"
              onClick={() => setOpenIndex(index)}
              aria-label={t("profile.openBlog", { title: post.title })}
              className="flex h-full min-h-64 w-full flex-col rounded-2xl border border-line bg-white p-5 text-left shadow-[0_2px_8px_rgba(0,0,0,0.05)] transition hover:border-brand/50 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-6"
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <p className="text-[0.6875rem] font-bold uppercase tracking-[0.12em] text-gold">{post.category}</p>
                <time dateTime={post.createdAt} className="shrink-0 text-xs text-subtle">
                  {new Date(post.createdAt).toLocaleDateString(t("meta.locale"), {month: "short", day: "numeric"})}
                </time>
              </div>

              <h2 className="text-xl leading-snug font-semibold text-ink wrap-break-word sm:text-[1.375rem]">{post.title}</h2>
              <p className="mt-4 text-sm leading-6 text-ink-muted whitespace-pre-wrap wrap-break-word">{post.body}</p>
            </button>
          </li>
        ))}
      </ul>
      )}

      {openIndex !== null && blogs[openIndex] && (
        <ProfileBlogViewer
          key={blogs[openIndex].id}
          posts={blogs}
          index={openIndex}
          author={author}
          isOwner={isOwner}
          onClose={closeViewer}
          onNavigate={setOpenIndex}
          onDelete={handleDelete}
        />
      )}
    </>
  )
}