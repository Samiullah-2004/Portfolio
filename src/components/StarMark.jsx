/** The site's mark: an S cut into a gold star tile. The same drawing is in public/favicon.svg and src/boot/drawing.js. */
const StarMark = ({ className = '' }) => (
  <svg viewBox="0 0 16 16" className={className} aria-hidden="true" data-mark>
    <polygon fill="#ffbe12" points="16,8 13.66,10.34 13.66,13.66 10.34,13.66 8,16 5.66,13.66 2.34,13.66 2.34,10.34 0,8 2.34,5.66 2.34,2.34 5.66,2.34 8,0 10.34,2.34 13.66,2.34 13.66,5.66" />
    <path fill="#0a1033" d="M5 3H11L12 4V6H10V5H6V7H11L12 8V12L11 13H5L4 12V10H6V11H10V9H5L4 8V4Z" />
  </svg>
)

export default StarMark
