import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import { experiences } from '../data/experience'

const Experience = () => (
  <section id="experience" className="section">
    <div className="wrap">
      <Heading className="h-section">Experience</Heading>
      <ol className="mt-10 lg:mt-14">
        {experiences.map((e) => (
          <li key={e.slug} className="group border-t border-line last:border-b">
            <TLink to={`/${e.slug}`} className="grid gap-x-10 gap-y-3 py-8 lg:grid-cols-[13rem_minmax(0,1fr)_minmax(0,1.1fr)] lg:py-11">
              <p className="flex items-center gap-3 text-[1.05rem] text-soft lg:self-start lg:pt-2">
                <span className={`star h-4 w-4 transition-transform duration-700 ease-tile group-hover:rotate-180 ${e.current ? 'bg-saffron' : 'bg-[#0f42cf]'}`} />
                {e.period}
              </p>
              <div>
                <h3 className="text-[clamp(1.8rem,3.6vw,3rem)] transition-colors duration-300 group-hover:text-lapis">{e.company}</h3>
                <p className="mt-2 text-[1.1rem] font-medium">{e.role}</p>
              </div>
              <div className="max-w-xl lg:pt-2">
                <p className="text-soft">{e.summary}</p>
                <p className="link mt-3 w-fit">What I did there</p>
              </div>
            </TLink>
          </li>
        ))}
      </ol>
    </div>
  </section>
)

export default Experience
