export const currentUser = {
  firstname: "salah eddine",
  lastname: "bouaa",
  username: "sbouaa",
  phone: "+21275235100",
  email: "sbouaa@gmail.com",
  bio: "web dev d*ab sigv pfe 2027 zo3ama",
  location: "Sale,Rabat,MA",
  website: "sbouaa.me",
  avatarUrl: "/pucci.jpg",
  interests: ["C/C++", "Linux", "Score Hero", "Skating"],
  verified: true,
  online: true,
}

export const profileStats = { posts: 0, followers: 0, hosted: 0 }

export type Post = { id: number; alt: string; src: string | null; tone: string }
// Put real photos in public/posts/ and reference them with a URL such as "/posts/1.jpg".
export const posts: Post[] = [
  { id: 1, alt: "Post 1", src: "/posts/1.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 2, alt: "Post 2", src: "/posts/2.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 3, alt: "Post 3", src: "/posts/3.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 4, alt: "Post 4", src: "/posts/FB_IMG_16469145162357607.jpg", tone: "from-zinc-300 to-zinc-600" },
  { id: 5, alt: "Post 5", src: "/posts/IMG_0029.jpg", tone: "from-lime-200 to-emerald-600" },
  { id: 6, alt: "Post 6", src: "/posts/IMG_0046.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 7, alt: "Post 7", src: "/posts/IMG_0065.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 8, alt: "Post 8", src: "/posts/IMG_0068.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 9, alt: "Post 9", src: "/posts/IMG_0719.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 10, alt: "Post 10", src: "/posts/IMG_0860.jpg", tone: "from-amber-200 to-amber-600" },
  { id: 11, alt: "Post 11", src: "/posts/IMG_0948.jpg", tone: "from-amber-200 to-amber-600" },
]

export type BlogPost = {
  id: number
  category: string
  title: string
  body: string
  date: string
  readTime: string
}

export const blogPosts: BlogPost[] = [
  {
    id: 1,
    category: "KERNEL NOTES",
    title: "The most satisfying bug was a page fault.",
    body: "Tracing memory ownership through a small kernel module reminded me that every pointer has a story. Clear boundaries make debugging feel less like guessing.",
    date: "Nov 18",
    readTime: "3 min read",
  },
  {
    id: 2,
    category: "C / C++",
    title: "Small tools make the big systems understandable.",
    body: "A tiny C utility can reveal more than a complicated dashboard. I am building a few command-line helpers to understand processes, sockets, and memory one detail at a time.",
    date: "Nov 16",
    readTime: "2 min read",
  },
  {
    id: 3,
    category: "LINUX",
    title: "Linux gave me a better mental model.",
    body: "Everything looks a little more connected when processes are viewed as resources, pipes become contracts, and permissions turn into deliberate boundaries.",
    date: "Nov 14",
    readTime: "4 min read",
  },
  {
    id: 4,
    category: "WEB DEVELOPMENT",
    title: "React feels best when the state has fewer surprises.",
    body: "Lifting state only as far as needed, keeping derived values out of the store, and naming server events clearly has made my components much easier to reason about.",
    date: "Nov 12",
    readTime: "3 min read",
  },
  {
    id: 5,
    category: "SYSTEMS",
    title: "Concurrency is a design problem, not just a syntax problem.",
    body: "Mutexes solve a race, but good ownership rules prevent the need for most of them. I am learning to decide who creates, reads, and releases each resource.",
    date: "Nov 9",
    readTime: "5 min read",
  },
  {
    id: 6,
    category: "NEXT.JS",
    title: "A simple page is still a complete system.",
    body: "Routing, rendering, accessibility, loading states, and error boundaries all shape the final experience. The useful work is often in the details around the component.",
    date: "Nov 7",
    readTime: "3 min read",
  },
  {
    id: 7,
    category: "DEEP DIVE",
    title: "Reading kernel code changed how I write my own.",
    body: "The cost of a lock, the lifetime of a buffer, and the shape of an error path are not abstract ideas. I now try to make those concerns visible in every C function.",
    date: "Nov 4",
    readTime: "4 min read",
  },
  {
    id: 8,
    category: "BUILDING",
    title: "Consistency beats a perfect starting stack.",
    body: "A small project with clear commits and useful tests teaches more than endlessly comparing frameworks. The goal is to understand the tradeoffs by shipping.",
    date: "Nov 1",
    readTime: "2 min read",
  },
]
