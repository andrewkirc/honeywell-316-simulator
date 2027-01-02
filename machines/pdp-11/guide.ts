import type { Session } from '../../src/session'

// Every choice is typed into the live serial line. The guest supplies the
// prompts, echo, command interpreter, file system and all visible results.
export function unixGuide(host: HTMLElement, session: Session, send: (text: string) => void) {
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
  interrupt.onclick = () => send('\x7f')
  bar.append(hint, submit, choices, interrupt)
  host.before(bar)
  let last = '', revision = -1, line = ''
  return () => {
    const { cpu, crt, program, status } = session
    const drive = cpu.drive!
    if (crt.revision !== revision) {
      revision = crt.revision
      line = crt.text.split('\n').at(-1) ?? ''
    }
    const state = program.id !== 'unix' || !crt.connected || !cpu.power ? '' :
      !drive.mounted ? 'empty' : drive.protected ? 'locked' : !drive.system!.ready() ? 'blank' : !cpu.running ? '' :
      line === '@' ? 'boot' : line === 'login:' ? 'login' : line === '#' ? 'shell' :
      status === 'Running' && !line ? 'waiting' : 'typing'
    if (last === state) return
    last = state
    bar.hidden = !state
    choices.hidden = state !== 'shell'
    interrupt.hidden = state !== 'shell' && state !== 'typing'
    submit.hidden = state !== 'boot' && state !== 'login'
    hint.hidden = state === 'shell'
    const command = state === 'boot' ? 'rkunix' : 'root'
    submit.textContent = command + ' ↵'
    submit.onclick = () => send(command + '\r')
    hint.textContent = state === 'empty' || state === 'blank' ? 'Choose Drive to mount a UNIX disk.' :
      state === 'locked' ? 'Turn off write protection in Drive before booting UNIX.' :
      state === 'boot' ? 'Load the UNIX kernel from disk.' :
      state === 'login' ? 'Log in on this local copy.' :
      state === 'waiting' ? 'Waiting for the terminal…' :
      'Type below. Use # to erase a character or @ to erase the line.'
  }
}
