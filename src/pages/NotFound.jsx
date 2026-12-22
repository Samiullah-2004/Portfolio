import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import WallSlot from '../components/WallSlot'
import { site } from '../data/site'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const NotFound = () => {
  useDocumentTitle(`Page not found, ${site.name}`)
  return (
    <section className="wrap flex min-h-svh flex-col justify-center gap-8 pt-[92px] lg:grid lg:grid-cols-2 lg:items-center lg:gap-14">
      <div>
        <Heading as="h1" className="text-[clamp(2.6rem,6vw,5rem)] font-extrabold">
          This page isn't here
        </Heading>
        <p className="mt-5 max-w-md text-[1.15rem] text-soft">The address may have changed, or it has a typo in it.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <TLink to="/" className="btn btn-main">
            Go to the home page
          </TLink>
          <TLink to="/all-projects" className="btn btn-line">
            See all projects
          </TLink>
        </div>
      </div>
      <WallSlot mode="word" text="404" label="Tiles spelling 404" className="aspect-[16/9] w-full" />
    </section>
  )
}

export default NotFound
