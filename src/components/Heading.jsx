import { useOpen } from '../lib/intro'
import { useInView } from '../hooks/useInView'

/** A heading whose words rise into place, once, when it is first seen. */
const Heading = ({ as: Tag = 'h2', children, className = '', id }) => {
  const [ref, seen] = useInView()
  const open = useOpen()
  const words = String(children).split(' ')
  return (
    <Tag ref={ref} id={id} className={`rise ${seen && open ? 'in' : ''} ${className}`}>
      {words.map((word, i) => (
        <span key={i} style={{ '--i': i }}>
          <span>
            {word}
            {i < words.length - 1 ? '\u00a0' : ''}
          </span>
        </span>
      )).reduce((all, el, i) => (i ? [...all, <wbr key={`b${i}`} />, el] : [el]), [])}
    </Tag>
  )
}

export default Heading
