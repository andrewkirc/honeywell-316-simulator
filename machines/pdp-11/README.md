# DEC PDP-11/40 and Sixth Edition UNIX

[Open the computer](https://andrewkirc.github.io/honeywell-316-simulator/#pdp-11/history) · [Boot UNIX](https://andrewkirc.github.io/honeywell-316-simulator/#pdp-11/program=unix) · [Assembly listings](programs/index.ts) · [Disk controls](https://andrewkirc.github.io/honeywell-316-simulator/#pdp-11/drive)

![PDP-11/40, RK05, ADM-3A and ASR-33 running UNIX](../../docs/pdp-11.png)

## Your first session

1. Open **Try it**, leave **Sixth Edition UNIX** selected and press **Run program**. The 11/40 executes a ten-word bootstrap starting at octal 100000. It loads the first disk block into core and transfers control to it.
2. At `@`, type `rkunix` and press Return. At `login:`, enter `root`. The two shortcut buttons send the same keystrokes. This is a local copy of a historical operating system. It has no connection to your host account or files.
3. At `#`, enter a command or use **Try a command**. Try `banner unix`, `who`, `cal 7 1969` and `ls /bin | wc`. The last command counts the 63 names in the original binary directory. The results come from programs on the disk.
4. **Text** makes 80-column output easier to read on a small screen. **Enlarge** works with either view. The CRT accepts lowercase. The ASR-33 sends uppercase and UNIX adapts to an uppercase login. Restart the bootstrap if you want to see a whole session on paper.
5. Use `#` to erase a character, `@` to erase the current line and DEL (**Interrupt**) to interrupt a command. At a blank line, Ctrl-D signals end of input. The 1975 shell has its own conventions.

## Run the software on the pack

At the shell prompt, enter each line separately. The first line pipes a statement to the BASIC interpreter included with UNIX. The next three create, compile and run a C program in the guest. Use a fresh pack to avoid replacing an existing `check.c` or `a.out`.

```sh
echo 'print 6*7' | bas
echo 'main() { printf("%d\n", 6*7); }' > check.c
cc check.c
./a.out
sync
```

Both programs should print 42. Give the compiler several seconds. The shell prints a new prompt when it is ready. Use `cat check.c` to read the source back.

**Save a disk** by running `sync`, waiting for the next prompt and choosing **Drive → Save image**. **Restart** reloads the ten-word bootstrap and clears memory but keeps the cartridge. Leaving for the gallery pauses the system. Reloading the page starts afresh. Use **Open image**, turn off write protection and run the bootstrap to revisit a saved disk. **Mount fresh UNIX Sixth Edition** replaces the working pack with a clean copy. The RK05 takes raw 2,494,464-byte images. The museum validates size, not the software inside. Use trusted images.

## Explore the hardware

**Setup** shows the processor, RK05, ADM-3A and ASR-33 at the same scale. **Cables** shows a loose 40-pin DL11 connector. The black lower panel and card cage are part of the full-height processor chassis. See [model notes and photographs](../../docs/MODELS.md#dec-pdp-1140-and-rk05).

The [CPU](core.ts) implements 16-bit PDP-11 instructions, integer extensions, two processor modes, traps, interrupts, memory management, console registers and a line clock. It has 128 KiB of physical RAM. Instructions address bytes. A word occupies two bytes at an even address. **Memory** and **Debugger** use the current 16-bit virtual map. **Panel** uses 18 address switches for physical access. In **Halt**, **Cont** steps. In **Enable**, **Cont** resumes. **Start** initializes the processor at the address you loaded.

The [workbench assembler](assembler.ts) accepts octal numbers, a trailing dot for decimal, labels ending in a colon, register and deferred operands, indexing, immediate values and absolute addresses. Try `MOV #12345,R0` followed by `HALT`. See the [example programs](programs/index.ts) for the display register, keyboard interrupts and a two-player counting game. The workbench can punch and reload [DEC absolute binary paper tapes](tapes/index.ts). The editor and museum library store listings separately from guest files.

**Scope.** The processor clock advances by instruction steps, including idle waits. The switch register starts at 1 to display kernel diagnostics. The panel samples state between frames. The [RK11-D controller](cpu-rk.ts) services one drive and performs DMA in a burst. Timing, light persistence, sound and head movement are illustrative. The installation omits floating-point hardware, other mass storage, networking and additional terminal lines. The [sound notes](../../docs/AUDIO.md) identify the recording substitutes. The original UNIX distribution is a minimal installation. Some utilities expect other devices or site configuration. For example, `ps` reports that it cannot find a swap device. The compiler and shell work directly on the included pack.

## Preservation and licensing

The [archived root image](disks/v6root.gz) comes from [Dennis Ritchie’s distribution at The Unix Heritage Society](https://www.tuhs.org/Archive/Distributions/Research/Dennis_v6/). Its SHA-256 is `489bcda3a690dd445e670f4ce521520149857536ae4eb146d9d8a419401f4a66`. Both offline builds include the compressed bytes. They expand only when the computer is opened.

The first two blocks in this archive are identical. [Disk preparation](rk05.ts) copies the 446-byte payload of the image’s own `/usr/mdec/rkuboot` into block zero, skipping its 16-byte a.out header. It appends 872 empty swap blocks after the 4,000-block filesystem. The archived file and original kernel stay intact. [Tests](core.test.ts) exercise a real boot, shell pipeline and C compilation, and [session tests](machine.test.ts) verify disk persistence across a reboot.

- [Bell Labs · Setting Up UNIX, Sixth Edition](https://www.tuhs.org/Archive/Distributions/Research/Documentation/v6_setup.html) documents the bootstrap, login and layout.
- [DEC · Processor handbook](https://pdos.csail.mit.edu/6.828/2004/readings/pdp11-40.pdf) covers addressing modes, console controls, instructions and relocation.
- [UNIX Summary, Sixth Edition](https://www.tuhs.org/Archive/Documentation/TechReports/USG_Library/1043_UNIX_Summary_Sixth_Edition.pdf) lists the equipment and software supplied with the system.

This product includes software developed or owned by Caldera International, Inc. The [Caldera license](disks/Caldera-license.txt) covers the preserved UNIX software. See the [original grant](https://www.tuhs.org/Archive/Caldera-license.pdf). Keep the notice, conditions and disclaimer with copies of this software, including disk image distributions. The museum’s original emulator, model and supporting code use the [project license](../../LICENSE).
