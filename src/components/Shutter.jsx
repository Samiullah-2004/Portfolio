import Mark from './Mark'

/**
 * Page change: three plates close on the window like the reactor's own iris, and open again on
 * the next page. Only transforms move, so it stays smooth while the page behind is replaced.
 */
const Shutter = ({ shut }) => (
  <div aria-hidden="true" data-shut={shut} className="shutter">
    <div className="shutter-ring">
      {[0, 120, 240].map((a) => (
        <span key={a} style={{ '--a': `${a}deg` }}>
          <i />
        </span>
      ))}
    </div>
    <Mark className="shutter-mark" />
  </div>
)

export default Shutter
