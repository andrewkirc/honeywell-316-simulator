import type { HardwareEffect, Mechanics } from './mechanics'

type Cue = [string, HardwareEffect, number?]
const listening: Record<string, [string, ...Cue[]]> = {
  h316: [
    'The Teletype is a recorded Model 33. The panel uses a pushbutton in a metal housing. A Sony open-reel recorder supplies the winding sound. The ADM-3A screen crackles as the glass charges. Its one-color tube needs no degaussing.',
    ['Panel key', 'switch'], ['ASR-33 key', 'tty-key'], ['Rewind', 'rewind'], ['Screen on', 'crt-on'],
  ],
  pdp8e: [
    'Listen for the paddle spring returning. The paddle uses a vintage amplifier switch. The PC04 punch is synthesized at 50 strokes a second. Reel recordings follow the TU56 motor timing. The ADM-3A screen crackles as the glass charges. Its one-color tube needs no degaussing.',
    ['Paddle', 'spring'], ['Paper punch', 'paper-punch'], ['DECtape', 'seek', 4], ['Screen on', 'crt-on'],
  ],
  'pdp-11': [
    'A pushbutton and an amplifier switch recreate the spring return of a console paddle. The RK05 uses a recorded drive fan and a simulated linear motor. Listen for one sweep as the heads cross the disk. The ADM-3A screen crackles as the glass charges. Its one-color tube needs no degaussing.',
    ['Deposit', 'spring'], ['Load pack', 'mount'], ['RK05 seek', 'seek', 180], ['Screen on', 'crt-on'],
  ],
  'altair-8800': [
    'Two metal toggles supply the snap. The disk latch comes from a Shugart 8-inch drive. The reconstructed head moves at the Altair’s rate of one track every 10 milliseconds. The ADM-3A screen crackles as the glass charges. Its one-color tube needs no degaussing.',
    ['Toggle', 'switch'], ['Insert disk', 'mount'], ['Head travel', 'seek', 25], ['Screen on', 'crt-on'],
  ],
  'imsai-8080': [
    'Plastic switches stand in for the wide paddles. Compare a switch that stays in position with one that springs back. The Teletype key is a recording of the actual model. The ADM-3A screen crackles as the glass charges. Its one-color tube needs no degaussing.',
    ['Data switch', 'switch'], ['Deposit', 'spring'], ['ASR-33 key', 'tty-key'], ['Screen on', 'crt-on'],
  ],
  'pet-2001': [
    'The short-travel chiclet keys use calculator key recordings. The cassette combines a manual button, the spinning motor and the snap of the stop mechanism. The one-color tube has no metal mask to demagnetize, so its screen starts with static and no hum.',
    ['Chiclet key', 'key', 65], ['Cassette', 'mount'], ['Rewind', 'rewind'], ['Screen on', 'crt-on'],
  ],
  'apple-ii': [
    'A later Apple keyboard and an Apple IIe disk drive stand in for the original parts. Compare the quiet spindle with the carriage moving across tracks. Switched on, a coil around the color tube hums for half a second to clear stray magnetism from its metal mask. Static follows.',
    ['Return key', 'key', 13], ['Read sector', 'read'], ['Seek', 'seek', 28], ['Screen on', 'crt-on'],
  ],
  'osborne-1': [
    'The keyboard uses a PC-1600 recording. The drives use sounds from an IBM PC and a Micropolis drive. You can hear two separate catches on the carrying case. The one-color tube has no metal mask to demagnetize, so its screen starts with static and no hum.',
    ['Space bar', 'key', 32], ['Disk drive', 'seek', 23], ['Case catches', 'case-close'], ['Screen on', 'crt-on'],
  ],
  c64: [
    'The keys come from a recording identified as a Commodore 64. The reconstructed 1541 takes two motor steps per track. The joystick uses a quieter mix of a modern lever. Switched on, a coil around the color tube hums for half a second to clear stray magnetism from its metal mask. Static follows.',
    ['Key', 'key', 65], ['Joystick', 'joystick'], ['1541 seek', 'seek', 28], ['Screen on', 'crt-on'],
  ],
}

// Preview the same signal path without moving the emulated hardware.
export function soundGuide(guide: HTMLElement, machine: string, player: Mechanics, enabled: () => boolean) {
  if (!Object.hasOwn(listening, machine)) return
  const [description, ...examples] = listening[machine]
  const group = document.createElement('details')
  group.className = 'sound-guide'
  const label = document.createElement('summary'), text = document.createElement('p')
  label.textContent = 'Listen to the hardware'
  text.textContent = description
  const buttons = document.createElement('div')
  const status = document.createElement('span')
  status.setAttribute('role', 'status')
  for (const [title, effect, value] of examples) {
    const button = document.createElement('button')
    button.className = 'outline'
    button.type = 'button'
    button.textContent = title
    button.onclick = () => {
      status.textContent = enabled() ? '' : 'Sound is muted. Turn it on in the top bar to listen.'
      if (enabled()) {
        player.unlock()
        player.effect(effect, value)
      }
    }
    buttons.append(button)
  }
  const link = document.createElement('a')
  link.href = 'https://github.com/andrewkirc/honeywell-316-simulator/blob/main/src/sounds/CREDITS.md'
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = 'Recording credits and sources'
  group.append(label, text, buttons, status, link)
  guide.querySelector('.body p')!.after(group)
}
