import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import BackLink from '../components/BackLink'
import { GitHubIcon, WhatsAppIcon } from '../components/BrandIcons'
import Heading from '../components/Heading'
import Hologram from '../components/Hologram'
import { TLink } from '../components/TransitionLink'
import { whatsappLink } from '../data/site'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useAct } from '../lib/stage'

/**
 * One template for every project and experience page (see DetailRoute for the entry's shape).
 * Picking a thumbnail writes that screenshot over the last one.
 */
const DetailPage = ({ entry }) => {
  const [shot, setShot] = useState(0)
  const { images } = entry
  const act = useAct('backdrop')
  useDocumentTitle(entry.pageTitle)

  return (
    <article ref={act} className="pt-[92px] lg:pt-[112px]">
      <div className="wrap">
        <BackLink />
        <div className="mt-3 grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7.4fr)] lg:items-center">
          <div>
            <Heading as="h1" className="text-[clamp(3rem,6vw,5.9rem)]">
              {entry.title}
            </Heading>
            <p className="mt-4 max-w-lg text-[clamp(1.15rem,1.7vw,1.4rem)] text-glow">{entry.subtitle}</p>
            <dl className="mt-6 grid max-w-lg grid-cols-2 gap-x-6 gap-y-4">
              {entry.meta.map((m) => (
                <div key={m.label}>
                  <dt className="text-[0.95rem] text-soft">{m.label}</dt>
                  <dd className="font-semibold leading-snug">{m.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {entry.live && (
                <a href={entry.live} target="_blank" rel="noopener noreferrer" className="btn btn-main">
                  {entry.liveLabel ?? 'Visit the site'}
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              {entry.repo && (
                <a href={entry.repo} target="_blank" rel="noopener noreferrer" className="btn btn-line">
                  <GitHubIcon className="h-[18px] w-[18px]" />
                  Source code
                </a>
              )}
              {entry.related && (
                <TLink to={entry.related.to} className="btn btn-line">
                  {entry.related.label}
                </TLink>
              )}
            </div>
          </div>

          <div>
            <Hologram image={images[shot]} label={`${entry.title} screenshot ${shot + 1} of ${images.length}`} />
            <div className="mt-4 flex flex-wrap items-center gap-2.5 lg:mt-6">
              {images.length > 1 &&
                images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    aria-label={`Show screenshot ${i + 1}`}
                    aria-pressed={shot === i}
                    onClick={() => setShot(i)}
                    className="cut h-12 w-[4.7rem] overflow-hidden border-2 border-line opacity-75 transition-[opacity,border-color] hover:opacity-100 aria-pressed:border-glow aria-pressed:opacity-100"
                  >
                    <img src={src} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                  </button>
                ))}
              <a href={images[shot]} target="_blank" rel="noopener noreferrer" className="link ml-1 inline-flex min-h-11 items-center">
                Open full size
              </a>
            </div>
            {entry.imageCaption && <p className="mt-3 max-w-xl text-[0.98rem] text-soft">{entry.imageCaption}</p>}
          </div>
        </div>

        {entry.stats && (
          <dl className="mt-16 grid grid-cols-2 gap-x-8 gap-y-8 lg:mt-24 lg:grid-cols-4">
            {entry.stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 text-soft">{s.label}</dt>
                <dd className="font-display text-[clamp(2.3rem,4.6vw,4.4rem)] font-medium italic leading-none tracking-[-0.035em]">{s.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <section className="mt-16 max-w-3xl lg:mt-24">
          <h2 className="text-[clamp(2.3rem,4.4vw,3.8rem)]">Overview</h2>
          {entry.about.map((para, i) => (
            <p key={i} className={`mt-5 ${i ? 'text-soft' : 'text-[clamp(1.15rem,1.6vw,1.35rem)] leading-relaxed'}`}>
              {para}
            </p>
          ))}
        </section>

        <section className="mt-16 lg:mt-24">
          <h2 className="text-[clamp(2.3rem,4.4vw,3.8rem)]">{entry.featuresTitle}</h2>
          {entry.groups.map((group, gi) => (
            <div key={group.title ?? gi} className="mt-8">
              {group.title && <h3 className="mb-6 mt-12 text-[clamp(1.7rem,2.8vw,2.3rem)] text-glow">{group.title}</h3>}
              <ul className="grid gap-x-14 gap-y-9 md:grid-cols-2 md:pr-14">
                {group.items.map(({ icon: Icon, title, desc }) => (
                  <li key={title} className="flex gap-5">
                    <Icon className="mt-1 h-6 w-6 shrink-0 text-glow" strokeWidth={1.5} aria-hidden="true" />
                    <div>
                      <h4 className="text-[1.2rem]">{title}</h4>
                      <p className="mt-1.5 text-soft">{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="mt-16 lg:mt-24">
          <h2 className="text-[clamp(2.3rem,4.4vw,3.8rem)]">Built with</h2>
          <p className="mt-6 max-w-4xl text-[clamp(1.1rem,1.6vw,1.4rem)] leading-relaxed text-soft">{entry.stack.join(', ')}.</p>
        </section>

        {entry.pitch && (
          <section className="mt-20 flex flex-col items-start gap-6 border-t border-line pt-10 lg:mt-28 lg:flex-row lg:items-center lg:justify-between lg:pr-24">
            <div>
              <h2 className="text-[clamp(2.3rem,4.4vw,3.8rem)]">Need something like this?</h2>
              <p className="mt-3 max-w-lg text-[1.1rem] text-soft">Send me a short description of what you have in mind. WhatsApp is the quickest way to reach me.</p>
            </div>
            <a href={whatsappLink(entry.pitch)} target="_blank" rel="noopener noreferrer" className="btn btn-main shrink-0">
              <WhatsAppIcon className="h-5 w-5" />
              Discuss your project
            </a>
          </section>
        )}

        <TLink to={entry.next.to} className="group mt-20 block border-t border-line pt-8 lg:mt-28">
          <span className="text-soft">Next {entry.next.kind}</span>
          <span className="mt-1 block font-display text-[clamp(3rem,9vw,8rem)] font-medium italic leading-none tracking-[-0.04em] transition-colors duration-300 group-hover:text-glow">
            {entry.next.title}
          </span>
        </TLink>
      </div>
    </article>
  )
}

export default DetailPage
