import { useEffect } from 'react'
import Heading from '../components/Heading'
import { TLink } from '../components/TransitionLink'
import { site } from '../data/site'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { tell, useAct } from '../lib/stage'

const NotFound = () => {
  useDocumentTitle(`Page not found, ${site.name}`)
  const act = useAct('backdrop')
  useEffect(() => {
    tell('backdrop', 'solo', true)
    return () => tell('backdrop', 'solo', false)
  }, [])
  return (
    <section ref={act} className="wrap flex min-h-svh flex-col justify-center pt-[92px]">
      <div>
        <Heading as="h1" className="h-section max-w-[9em]">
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
    </section>
  )
}

export default NotFound
