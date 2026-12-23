import { useEffect, useRef } from 'react'
import { fade } from '../lib/fades'

/** A block of words that appears and dissolves with the scroll (see lib/fades). Keep blocks small. */
const Fade = ({ as: Tag = 'div', picture = true, children, ...rest }) => {
  const ref = useRef(null)
  useEffect(() => fade(ref.current, { picture }), [picture])
  return (
    <Tag ref={ref} {...rest}>
      {children}
    </Tag>
  )
}

export default Fade
