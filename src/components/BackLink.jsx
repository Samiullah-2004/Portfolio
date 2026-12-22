import { ArrowLeft } from 'lucide-react'
import { usePageTransition } from './TransitionLink'

const BackLink = () => {
  const { go } = usePageTransition()
  return (
    <button type="button" onClick={() => go(-1)} className="group inline-flex min-h-11 items-center gap-2 text-soft transition-colors hover:text-lapis">
      <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
      Back
    </button>
  )
}

export default BackLink
