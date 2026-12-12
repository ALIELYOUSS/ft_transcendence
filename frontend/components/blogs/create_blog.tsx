"use client"

import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/Button"
import { inputClass } from "@/components/ui/Field"
import { CircleAlert } from "lucide-react"

export type CreateBlogInput = {
    category: string
    title: string
    body: string
}

type Props = { onCreateBlogPost: (blog: CreateBlogInput) => Promise<void> }

export function CreateBlogPost({ onCreateBlogPost }: Props) {
    const [category, setCategory] = useState("")
    const [title, setTitle] = useState("")
    const [body, setBody] = useState("")
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState("")

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (saving)
            return
        setSaving(true)
        setError("")
        try {
            await onCreateBlogPost({ category: category.trim(), title: title.trim(), body: body.trim(),})
            setCategory("")
            setTitle("")
            setBody("")
        }
        catch (error){
            setError(error instanceof Error ? error.message : "Could not create blog post")
        }
        finally {setSaving(false)}
    }

  return (
    <form onSubmit={submit} noValidate className="mb-5 grid gap-3 rounded-xl border border-line bg-white p-4">
      <input value={category} onChange={(event) => setCategory(event.target.value)}  aria-label="category" placeholder="Category" maxLength={20} required disabled={saving} className={`${inputClass} h-10`} />

      <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Title" aria-label="title" maxLength={100} required disabled={saving} className={`${inputClass} h-10`}/>

      <textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Write your blog..."  aria-label="body" maxLength={1000} required disabled={saving} rows={5} className={`${inputClass} resize-y py-2.5`}/>

      {error && (<p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
        <CircleAlert className="size-4 shrink-0" aria-hidden/>
        {error}</p>)}
    
      <div className=" flex justify-end">
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? "Publishing…" : "Post"}
        </Button>
      </div>
    </form>
  )
}