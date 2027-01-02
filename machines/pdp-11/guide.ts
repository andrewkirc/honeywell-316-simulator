import type { ConsoleGuide } from '../../src/workbench'
import type { Session } from '../../src/session'
import type { Eleven } from './index'

// Every choice is typed into the live serial line. The guest supplies the
// prompts, echo, command interpreter, file system and all visible results.
export function unixGuide(host: HTMLElement, session: Session, send: (text: string) => void): ConsoleGuide {
  const bar = document.createElement('div')
  bar.className = 'command-guide'
  bar.hidden = true
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'UNIX keyboard shortcuts')
  const hint = document.createElement('span')
  const submit = document.createElement('button')
  submit.className = 'outline'
  const choices = document.createElement('select')
  choices.setAttribute('aria-label', 'UNIX examples')
  const examples = [
    ['Try a command…', ''],
    ['Print a banner · banner unix', 'banner unix'],
    ['List files · ls', 'ls'],
    ['Run BASIC · print 6*7', "echo 'print 6*7' | bas"],
    ['Count commands · ls /bin | wc', 'ls /bin | wc'],
    ['Who is logged in? · who', 'who'],
    ['Show the date · date', 'date'],
    ['Moon landing · cal 7 1969', 'cal 7 1969'],
    ['Read the startup file · cat /etc/rc', 'cat /etc/rc'],
    ['Write cached data · sync', 'sync'],
  ]
  for (const [name, command] of examples) choices.add(new Option(name, command))
  choices.onchange = () => {
    const text = choices.value
    choices.selectedIndex = 0
    if (text) send(text + '\r')
  }
  const interrupt = document.createElement('button')
  interrupt.className = 'outline'
  interrupt.textContent = 'Interrupt'
  interrupt.title = 'Send DEL to interrupt a command'
  interrupt.onclick = () => { lines = []; send('\x7f') }
  const end = document.createElement('button')
  end.className = 'outline'
  end.textContent = 'End input (Ctrl-D)'
  end.title = 'Send Ctrl-D on a new line to finish typing into a command'
  end.onclick = () => send('\x04')
  bar.append(hint, submit, choices, interrupt, end)
  host.before(bar)
  // Follow the serial line itself. The prompt stays known after Clear and on paper.
  let line = '', kernel = false, shell = false, capitals = false
  let lines: string[] = [], quiet = 0, tty = -1
  // The V6 kernel counts the typed characters that no program has read yet in
  // its console record. The record is found by its contents: the console's
  // device address, then the erase and kill characters.
  function waiting() {
    const { ram } = (session.cpu as Eleven).core
    const found = (at: number) => ram[at + 10] === 0o177560 && ram[at + 12] === 0x4023
    if (tty < 0 || !found(tty)) {
      tty = -1
      for (let at = 0; at < ram.length - 12; at++) if (found(at)) { tty = at; break }
    }
    return tty < 0 ? undefined : ram[tty]
  }
  session.onOutput = code => {
    quiet = 0
    if (code === 13 || code === 10) {
      const stty = /^#.*\bstty\b.*?(-?)lcase/i.exec(line)
      if (stty) capitals = !stty[1]
      line = ''
    } else if (code > 31 && code < 127) line = (line + String.fromCharCode(code)).slice(-200)
    if (/^login: ?$/i.test(line)) { kernel = true; shell = false }
    // UNIX decides between the two alphabets from the name typed at login.
    else if (kernel && !shell && line === '# ') { shell = true; capitals = !session.crt.connected }
  }
  const mismatch = () => shell && !capitals && !session.crt.connected
  const advice = 'The Teletype types capitals only. Press Restart and log in here, or type stty lcase on the CRT first.'
  let last = ''
  function sync() {
    const { cpu, crt, program, status } = session
    const drive = cpu.drive!
    // V6 holds 256 typed characters and drops them all when the next arrives.
    // A command may be busy or asleep, so type ahead only while there is room.
    // Without that count, wait for a prompt.
    quiet = cpu.running && cpu.idle ? quiet + 1 : 0
    if (lines.length && quiet > 1) {
      const count = waiting()
      if (count === undefined ? /^[#%] $/.test(line) : !count || count + lines[0].length <= 250) {
        quiet = 0
        send(lines.shift()!)
      }
    }
    const prompt = line.trimEnd().toLowerCase()
    const state = program.id !== 'unix' || !cpu.power ? '' :
      (cpu as Eleven).overwritten ? 'lost' : !crt.connected && session.mode !== 'line' ? '' :
      !drive.mounted ? 'empty' : drive.protected ? 'locked' : !drive.system!.ready() ? 'blank' :
      !cpu.running ? (status === 'Stopped' && line ? 'paused' : '') :
      lines.length ? 'pasting' : mismatch() ? 'capitals' :
      crt.connected && kernel && !crt.text && prompt ? 'cleared' :
      prompt === 'login:' ? 'login' : prompt === '#' && shell ? 'shell' : kernel ? 'typing' :
      prompt === '@' ? 'boot' : prompt.startsWith('@') ? 'name' : 'waiting'
    if (last === state) return
    last = state
    bar.hidden = !state
    choices.hidden = state !== 'shell'
    interrupt.hidden = !['shell', 'typing', 'cleared', 'pasting'].includes(state)
    end.hidden = state !== 'typing'
    submit.hidden = state !== 'boot' && state !== 'login'
    const command = state === 'boot' ? 'rkunix' : 'root'
    submit.textContent = command + ' ↵'
    submit.onclick = () => send(command + '\r')
    // The reminder keeps one place, so the screen stays still as a command starts.
    bar.classList.toggle('with-note', state === 'shell' || state === 'typing')
    hint.textContent = state === 'empty' || state === 'blank' ? 'Choose Drive to mount a UNIX disk.' :
      state === 'locked' ? 'Turn off write protection in Drive before booting UNIX.' :
      state === 'lost' ? 'UNIX has reused the memory that held its bootstrap. Press Restart to boot again.' :
      state === 'paused' ? 'Paused. Press Resume to continue.' :
      state === 'boot' ? 'Load the UNIX kernel from disk.' :
      state === 'name' ? 'Type rkunix and press Return.' :
      state === 'login' ? 'Log in on this local copy.' :
      state === 'waiting' ? 'Waiting for the terminal…' :
      state === 'cleared' ? 'Press Return for a new prompt.' :
      state === 'pasting' ? 'Sending the pasted text line by line.' :
      state === 'capitals' ? advice :
      'Backspace sends #, the UNIX erase character. @ erases the line.'
  }
  return {
    bar, sync,
    reset() { line = ''; kernel = shell = capitals = false; lines = []; tty = -1 },
    erase: () => kernel ? '#' : '\b',
    paste(text) {
      if (!kernel) return false
      // A backslash keeps # and @ in the text from erasing it.
      lines.push(...text.replace(/[#@]/g, '\\$&').match(/[^\r]*\r|[^\r]+$/g)!)
      return true
    },
    switched: () => session.program.id === 'unix' && mismatch() ? advice : undefined,
  }
}
