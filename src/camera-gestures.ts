export function cameraGestures(
  canvas: HTMLCanvasElement,
  hit: (event: PointerEvent) => string,
  hover: (action: string, x: number, y: number) => void,
  click: (action: string) => void,
  zoom: (factor: number) => void,
  orbit: (dx: number, dy: number) => void,
  // A drag that starts on a control such as a dial turns it instead of the camera.
  grab?: (action: string) => ((dx: number, dy: number) => void) | undefined,
) {
  let turn: ((dx: number, dy: number) => void) | undefined
  const touches = new Map<number, [number, number]>()
  let dragged = false,
    dist = 0
  function pinchDistance() {
    const [a, b] = Array.from(touches.values())
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, [e.clientX, e.clientY])
    dragged = touches.size > 1
    if (dragged) dist = pinchDistance()
    turn = dragged ? undefined : grab?.(hit(e))
    hover('', 0, 0)
    canvas.style.cursor = 'grabbing'
  })
  canvas.addEventListener('pointermove', (e) => {
    const touch = touches.get(e.pointerId)
    if (!touch) {
      if (e.pointerType === 'touch') return
      const action = hit(e)
      canvas.style.cursor = action ? 'pointer' : 'grab'
      hover(action, e.clientX, e.clientY)
      return
    }
    const dx = e.clientX - touch[0],
      dy = e.clientY - touch[1]
    if (!dragged && Math.hypot(dx, dy) < 4) return
    touches.set(e.pointerId, [e.clientX, e.clientY])
    dragged = true
    if (touches.size > 1) {
      const next = pinchDistance()
      if (next && dist) zoom(dist / next)
      dist = next
    } else {
      ;(turn ?? orbit)(dx, dy)
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!dragged && touches.has(e.pointerId)) {
      const action = hit(e)
      if (action) click(action)
    }
    touches.delete(e.pointerId)
    canvas.style.cursor = 'grab'
  })
  canvas.addEventListener('pointerleave', () => hover('', 0, 0))
  canvas.addEventListener('pointercancel', (e) => touches.delete(e.pointerId))
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(Math.min(0.3, Math.max(-0.3, e.deltaY * 0.0015))))
    },
    { passive: false },
  )
}
