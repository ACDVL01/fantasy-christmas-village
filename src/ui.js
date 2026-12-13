export function createUI({ settings, onSetting, onReset, onZoom, onMove, onBoard, onFireworkGift }) {
  const village = document.querySelector('#village')
  const world = document.querySelector('#world')
  const settingsArea = document.querySelector('.settings-area')
  const settingsTrigger = document.querySelector('#settings-trigger')
  const settingsPanel = document.querySelector('#settings')
  const settingsClose = document.querySelector('#settings-close')
  const weatherIcon = document.querySelector('#weather-icon')
  const weatherLabel = document.querySelector('#weather-label')
  const feedback = document.querySelector('#feedback')
  const feedbackLabel = document.querySelector('#feedback-label')
  const giftMarker = document.querySelector('#firework-gift-marker')
  const rideButton = document.querySelector('#ride-button')
  const rideLabel = document.querySelector('#ride-label')
  const loading = document.querySelector('#scene-loading')
  const loadingMessage = document.querySelector('#loading-message')
  const dayButtons = document.querySelectorAll('[data-day]')
  const switches = document.querySelectorAll('[data-setting]')
  const directionButtons = document.querySelectorAll('[data-move]')

  let focusedLabel = ''
  let hintLabel = ''
  let hintTimer = 0
  let mounted = false
  let boardAvailable = false
  let giftMarkerPosition = ''
  let closeup = false
  const pressedDirections = new Map()

  function setSettingsOpen(open, focusTrigger = false) {
    settingsPanel.hidden = !open
    settingsTrigger.setAttribute('aria-expanded', String(open))
    if (focusTrigger) settingsTrigger.focus()
  }

  function sync() {
    village.classList.toggle('is-day', Boolean(settings.day))
    for (const button of dayButtons) {
      const active = (button.dataset.day === 'true') === Boolean(settings.day)
      button.setAttribute('aria-pressed', String(active))
    }
    for (const input of switches) input.checked = Boolean(settings[input.dataset.setting])

    const time = settings.day ? '晴昼' : '冬夜'
    weatherLabel.textContent = settings.snow ? `${time} · 飘雪` : time
    const icon = settings.snow ? '#i-snow' : settings.day ? '#i-sun' : '#i-moon'
    weatherIcon.setAttribute('href', icon)
  }

  function updateFeedback() {
    const label = hintLabel || focusedLabel
    if (feedbackLabel.textContent !== label) feedbackLabel.textContent = label
    feedback.hidden = !label
  }

  function updateRideButton() {
    rideButton.hidden = !onBoard || (!mounted && !boardAvailable)
    rideLabel.textContent = mounted ? '离开木马' : '乘坐木马'
  }

  function releaseDirection(button, pointerId) {
    if (pressedDirections.get(button) !== pointerId) return
    pressedDirections.delete(button)
    onMove?.(button.dataset.move, false)
  }

  settingsTrigger.addEventListener('click', () => setSettingsOpen(settingsPanel.hidden))
  settingsClose.addEventListener('click', () => setSettingsOpen(false, true))
  document.addEventListener('pointerdown', (event) => {
    if (!settingsPanel.hidden && !settingsArea.contains(event.target)) setSettingsOpen(false)
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !settingsPanel.hidden) {
      setSettingsOpen(false, true)
      event.preventDefault()
    }
  })

  for (const button of dayButtons) {
    button.addEventListener('click', () => {
      onSetting?.('day', button.dataset.day === 'true')
      sync()
    })
  }
  for (const input of switches) {
    input.addEventListener('change', () => {
      onSetting?.(input.dataset.setting, input.checked)
      sync()
    })
  }
  for (const button of document.querySelectorAll('[data-reset]')) {
    button.addEventListener('click', () => {
      onReset?.()
      if (!settingsPanel.hidden) setSettingsOpen(false, true)
    })
  }
  for (const button of document.querySelectorAll('[data-zoom]')) {
    button.addEventListener('click', () => onZoom?.(Number(button.dataset.zoom)))
  }
  for (const button of directionButtons) {
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || pressedDirections.has(button)) return
      event.preventDefault()
      pressedDirections.set(button, event.pointerId)
      button.setPointerCapture(event.pointerId)
      onMove?.(button.dataset.move, true)
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, (event) => releaseDirection(button, event.pointerId))
    }
  }
  window.addEventListener('blur', () => {
    for (const [button, pointerId] of pressedDirections) releaseDirection(button, pointerId)
  })
  rideButton.addEventListener('click', () => onBoard?.())
  giftMarker.addEventListener('click', () => onFireworkGift?.())

  sync()

  return {
    ready() {
      loading.classList.remove('is-unavailable')
      loading.hidden = true
    },
    unavailable(message = '请使用支持 WebGL2 的浏览器进入小镇。') {
      loadingMessage.textContent = message
      loading.classList.add('is-unavailable')
      loading.hidden = false
    },
    hint(message, duration = 2650) {
      window.clearTimeout(hintTimer)
      hintLabel = message || ''
      updateFeedback()
      if (!hintLabel) return
      hintTimer = window.setTimeout(() => {
        hintLabel = ''
        updateFeedback()
      }, duration)
    },
    focus(label) {
      focusedLabel = label || ''
      world.classList.toggle('is-targeting', Boolean(focusedLabel))
      updateFeedback()
    },
    setRide(isMounted) {
      const next = Boolean(isMounted)
      if (mounted === next) return
      mounted = next
      updateRideButton()
    },
    setBoardAvailable(available) {
      const next = Boolean(available)
      if (boardAvailable === next) return
      boardAvailable = next
      updateRideButton()
    },
    setGiftMarker(point) {
      if (!onFireworkGift || !Number.isFinite(point?.x) || !Number.isFinite(point?.y)) {
        if (!giftMarker.hidden) giftMarker.hidden = true
        return
      }
      const position = `translate3d(${Math.round(point.x)}px, ${Math.round(point.y)}px, 0)`
      if (giftMarkerPosition !== position) {
        giftMarkerPosition = position
        giftMarker.style.transform = position
      }
      if (giftMarker.hidden) giftMarker.hidden = false
    },
    setCloseup(active) {
      const next = Boolean(active)
      if (closeup === next) return
      closeup = next
      village.classList.toggle('is-closeup', closeup)
    },
    sync,
  }
}
