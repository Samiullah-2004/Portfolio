// Personal details, links and navigation — edit here and every page updates.

export const site = {
  name: 'Samiullah', // what the whole site shows
  fullName: 'Samiullah Akram', // only in the hidden data for search engines (scripts/seo-pages.js)
  role: 'Full-Stack Developer',
  tagline: 'AI-SaaS & Real-Time Systems',
  location: 'Lahore, Pakistan',
  email: 'samiullah.akram.3009@gmail.com',
  // International format, digits only (what wa.me links need)
  whatsapp: '923124274128',
  phone: '+92 312 4274128',
  url: 'https://samiullah-portfolio-orpin.vercel.app',
  availability: 'Available for remote & freelance work',
  current: {
    role: 'Full-Stack Developer',
    company: 'JayTech Elite Firm',
    product: 'SmokeScreen V2',
    link: '/jaytech',
  },
}

export const socials = [
  { id: 'github', label: 'GitHub', href: 'https://github.com/Samiullah-2004' },
  { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/samiullah-akram-a28461404/' },
  { id: 'upwork', label: 'Upwork', href: 'https://www.upwork.com/freelancers/~01ffa5cf678d8eff63' },
]

/** A link that opens a WhatsApp chat with me, with the first message already typed. */
export const whatsappLink = (text = "Hi Samiullah, I saw your portfolio and I'd like to talk about a project.") =>
  `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`

// Sections on the home page, in order. `id` must match the section's DOM id.
export const navLinks = [
  { label: 'Work', id: 'projects' },
  { label: 'Stack', id: 'stack' },
  { label: 'Experience', id: 'experience' },
  { label: 'About', id: 'about-me' },
  { label: 'Contact', id: 'contact' },
]
