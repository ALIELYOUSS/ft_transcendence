import { redirect } from "next/navigation"

// "/" has no page of its own: the feed is the home page.
export default function Home() {
  redirect("/feed")
}
