import { useDocumentTitle } from '../hooks/useDocumentTitle'
import About from '../sections/About'
import Experience from '../sections/Experience'
import Hero from '../sections/Hero'
import Stack from '../sections/Stack'
import Work from '../sections/Work'

const HomePage = () => {
  useDocumentTitle()
  return (
    <>
      <Hero />
      <Work />
      <Stack />
      <Experience />
      <About />
    </>
  )
}

export default HomePage
