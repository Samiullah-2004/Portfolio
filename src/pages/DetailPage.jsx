import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import BackLink from '../components/BackLink'
import { GitHubIcon, WhatsAppIcon } from '../components/BrandIcons'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import WallSlot from '../components/WallSlot'
import { whatsappLink } from '../data/site'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { preloadImage, wallReady } from '../lib/wall'

/**
 * One template for every project and experience page (see DetailRoute for the entry's shape).
 * The tiles carry the screenshots: picking a thumbnail turns them over to the next one.
 */
const DetailPage = ({ entry }) => {
  const [shot, setShot] = useState(0)
  const { images } = entry
  useDocumentTitle(entry.pageTitle)

  useEffect(() => {
    wallReady.then(() => preloadImage(images[(shot + 1) % images.length]))
  }, [images, shot])

  return (
    <article className="pt-[92px] lg:pt-[110px]">
      <div className="wrap">
        <BackLink />
        <div className="mt-3 grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:items-center">
          <div>
            <Heading as="h1" className="text-[clamp(2.7rem,4.7vw,4.4rem)] font-extrabold">
              {entry.title}
            </Heading>
            <p className="mt-4 max-w-lg text-[clamp(1.15rem,1.7vw,1.4rem)] font-medium text-lapis">{entry.subtitle}</p>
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
            <WallSlot mode="panel" image={images[shot]} label={`${entry.title} screenshot ${shot + 1} of ${images.length}`} className="aspect-[16/9] w-full" />
            <div className="mt-4 flex flex-wrap items-center gap-2.5 lg:mt-6">
              {images.length > 1 &&
                images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    aria-label={`Show screenshot ${i + 1}`}
                    aria-pressed={shot === i}
                    onClick={() => setShot(i)}
                    onPointerEnter={() => preloadImage(src)}
                    className="cut h-12 w-[4.7rem] overflow-hidden border-2 border-line opacity-75 transition-[opacity,border-color] hover:opacity-100 aria-pressed:border-saffron aria-pressed:opacity-100"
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
              <div key={s.label} className="flex flex-col-reverse justify-end border-t-4 border-saffron pt-4">
                <dt className="mt-1 text-soft">{s.label}</dt>
                <dd className="font-display text-[clamp(1.6rem,3.2vw,2.8rem)] font-bold leading-tight tracking-tight">{s.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <section className="mt-16 max-w-3xl lg:mt-24">
          <h2 className="text-[clamp(1.9rem,3.6vw,3rem)]">Overview</h2>
          {entry.about.map((para, i) => (
            <p key={i} className={`mt-5 ${i ? 'text-soft' : 'text-[clamp(1.15rem,1.6vw,1.35rem)] leading-relaxed'}`}>
              {para}
            </p>
          ))}
        </section>

        <section className="mt-16 lg:mt-24">
          <h2 className="text-[clamp(1.9rem,3.6vw,3rem)]">{entry.featuresTitle}</h2>
          {entry.groups.map((group, gi) => (
            <div key={group.title ?? gi} className="mt-8">
              {group.title && <h3 className="mb-6 mt-12 text-[clamp(1.4rem,2.2vw,1.8rem)] text-lapis">{group.title}</h3>}
              <ul className="grid gap-x-14 gap-y-9 md:grid-cols-2">
                {group.items.map(({ icon: Icon, title, desc }) => (
                  <li key={title} className="flex gap-5">
                    <span className="relative grid h-14 w-14 shrink-0 place-items-center">
                      <span className="star absolute inset-0 bg-[#0f42cf]" />
                      <Icon className="relative h-[22px] w-[22px] text-white" aria-hidden="true" />
                    </span>
                    <div>
                      <h4 className="text-[1.25rem] !leading-snug">{title}</h4>
                      <p className="mt-1.5 text-soft">{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="mt-16 lg:mt-24">
          <h2 className="text-[clamp(1.9rem,3.6vw,3rem)]">Built with</h2>
          <ul className="mt-6 flex max-w-4xl flex-wrap gap-2">
            {entry.stack.map((t) => (
              <li key={t} className="cut border border-line px-3.5 py-1.5 font-medium">
                {t}
              </li>
            ))}
          </ul>
        </section>

        {entry.pitch && (
          <section className="cut mt-16 flex flex-col items-start gap-6 border border-line bg-sheet p-7 sm:p-10 lg:mt-24 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-[clamp(1.7rem,3vw,2.4rem)]">Need something like this?</h2>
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
          <span className="mt-1 block font-display text-[clamp(2.4rem,7vw,5.6rem)] font-extrabold leading-none tracking-tight transition-colors duration-300 group-hover:text-lapis">
            {entry.next.title}
          </span>
        </TLink>
      </div>
    </article>
  )
}

export default DetailPage
