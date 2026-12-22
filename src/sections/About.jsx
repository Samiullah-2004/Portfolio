import { Award, GraduationCap } from 'lucide-react'
import { GitHubIcon } from '../components/BrandIcons'
import Heading from '../components/Heading'
import LocalTime from '../components/LocalTime'
import WallSlot from '../components/WallSlot'
import { certifications, education, openSource } from '../data/education'

const strengths = [
  ['AI features', 'Chatbots that answer from your own documents, plus photo, voice and video tools. I built the document search (RAG) from scratch.'],
  ['Real-time apps', 'Video calls, live chat, shared editing and order tracking that update the moment something changes.'],
  ['Payments and billing', 'Card payments with Stripe, Flutterwave and Squad, with plans, credits and prices in more than one currency.'],
  ['Design to launch', 'Screens that work on any phone or computer, tested, then released to Vercel, Railway or Hostinger.'],
]

const About = () => (
  <section id="about-me" className="section overflow-x-clip">
    <div className="wrap">
      <div className="lg:grid lg:min-h-[86vh] lg:grid-cols-2 lg:items-center lg:gap-12">
        <div>
          <Heading className="h-section">Based in Lahore, working anywhere</Heading>
          <div className="mt-6 flex max-w-xl flex-col gap-4 text-[1.1rem] text-soft">
            <p>
              I'm Samiullah. When you work with me, one person looks after the whole product: the design, the API, the database, the
              payments, the tests and the release. You explain it once, and nothing gets lost between teams.
            </p>
            <p>
              At JayTech Elite Firm I co-built SmokeScreen V2 with the Lead Developer, and I still fix production issues on it. Before that I
              finished web development internships at Qwetrum Technologies and Decode Labs. I'm studying computer science and take on freelance
              projects through Upwork.
            </p>
            <p className="font-medium text-ink">I'm open to freelance projects and remote full-stack roles.</p>
          </div>
          <LocalTime className="mt-6" />
        </div>
        <WallSlot
          mode="globe"
          label="A globe made of tiles, with one saffron tile marking Lahore"
          className="mx-auto mt-8 aspect-square w-full max-w-[34rem] lg:mt-0 lg:max-w-none"
        />
      </div>

      <h3 className="mt-16 text-[clamp(1.7rem,3vw,2.4rem)] lg:mt-10">What I can build for you</h3>
      <dl className="mt-7 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {strengths.map(([title, text]) => (
          <div key={title} className="border-t-4 border-[#0f42cf] pt-4">
            <dt className="font-display text-[1.3rem] font-bold leading-tight tracking-tight">{title}</dt>
            <dd className="mt-2 text-[1rem] text-soft">{text}</dd>
          </div>
        ))}
      </dl>

      <div id="education" className="mt-20 grid scroll-mt-24 gap-x-16 gap-y-12 lg:mt-28 lg:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-3 text-[clamp(1.7rem,3vw,2.4rem)]">
            <GraduationCap className="h-8 w-8 text-lapis" aria-hidden="true" />
            Education
          </h3>
          <p className="mt-5 text-[1.2rem] font-semibold">{education.degree}</p>
          <p className="mt-1 text-soft">
            {education.school}, {education.location}
          </p>
          <p className="mt-1 text-soft">{education.period}</p>
          <p className="mt-4">
            CGPA <strong className="font-display text-[1.4rem]">{education.cgpa}</strong>
          </p>
          <p className="mt-2 text-soft">{education.coursework.join(', ')}</p>

          <h3 className="mt-12 flex items-center gap-3 text-[clamp(1.4rem,2.2vw,1.8rem)]">
            <GitHubIcon className="h-7 w-7 text-lapis" />
            {openSource.title}
          </h3>
          <p className="mt-3 max-w-md text-soft">{openSource.text}</p>
          <a href={openSource.href} target="_blank" rel="noopener noreferrer" className="link mt-2 inline-block py-1">
            See the pull request
          </a>
        </div>
        <div>
          <h3 className="flex items-center gap-3 text-[clamp(1.7rem,3vw,2.4rem)]">
            <Award className="h-8 w-8 text-lapis" aria-hidden="true" />
            Certificates
          </h3>
          <ul className="mt-5">
            {certifications.map((c) => (
              <li key={c.title} className="border-t border-line py-4 first:border-t-0 first:pt-0">
                <p className="text-[1.1rem] font-semibold">{c.title}</p>
                <p className="text-soft">{c.issuer.replace(' · ', ', on ')}</p>
                {c.detail && <p className="mt-1 text-[1rem] text-soft">{c.detail}</p>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  </section>
)

export default About
