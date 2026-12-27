// Vérifie la touche micro sous Windows avec une fenêtre au premier plan qui coupe les
// raccourcis globaux, comme peut le faire un jeu. La touche F13 et un bouton latéral de souris
// sont simulés, rien d’autre. La lecture des joysticks est essayée sur la souris de Windows,
// que DirectInput ouvre de la même façon.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { micShortcut } from '../src/main/microphone.js'
import { windowsSticks } from '../src/main/sticks.js'

const script = String.raw`
Add-Type -ReferencedAssemblies System.Windows.Forms,System.Drawing -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;
public class Game : Form {
  [StructLayout(LayoutKind.Sequential)] struct Device { public ushort Page, Usage; public uint Flags; public IntPtr Target; }
  [DllImport("user32.dll", SetLastError = true)] static extern bool RegisterRawInputDevices(Device[] d, uint n, uint size);
  [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr w, int id, uint mods, uint key);
  [DllImport("user32.dll")] static extern void keybd_event(byte key, byte scan, uint flags, IntPtr extra);
  [DllImport("user32.dll")] static extern void mouse_event(uint flags, int x, int y, uint data, IntPtr extra);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  int hot, raw, step;
  protected override void WndProc(ref Message m) {
    if (m.Msg == 0x312) hot++;
    if (m.Msg == 0xFF) raw++;
    base.WndProc(ref m);
  }
  protected override void OnShown(EventArgs e) {
    base.OnShown(e);
    TopMost = true;
    Activate();
    bool hotkey = RegisterHotKey(Handle, 1, 0, 0x7C);
    // RIDEV_NOLEGACY et RIDEV_NOHOTKEYS
    var d = new[] { new Device { Page = 1, Usage = 6, Flags = 0x230, Target = Handle } };
    bool input = RegisterRawInputDevices(d, 1, (uint)Marshal.SizeOf(typeof(Device)));
    var t = new Timer { Interval = 300 };
    t.Tick += (s, a) => {
      step++;
      if (step == 3) keybd_event(0x7C, 0, 0, IntPtr.Zero);
      if (step == 4) keybd_event(0x7C, 0, 2, IntPtr.Zero);
      if (step == 5) mouse_event(0x80, 0, 0, 1, IntPtr.Zero);
      if (step == 6) mouse_event(0x100, 0, 0, 1, IntPtr.Zero);
      if (step == 8) {
        Console.WriteLine("premier plan " + (GetForegroundWindow() == Handle) + ", raccourci inscrit " + hotkey + ", saisie directe " + input + ", messages du jeu " + raw + ", raccourcis reçus " + hot);
        Close();
      }
    };
    t.Start();
  }
}
'@
[Windows.Forms.Application]::Run((New-Object Game))
`
const edges = []
const clicks = []
const mic = micShortcut('F13', true, (edge) => edges.push(edge))
const mouse = micShortcut('Mouse4', true, (edge) => clicks.push(edge))
const sticks = windowsSticks()
console.log('Joysticks branchés :', sticks.list(), '· appareils :', sticks.count())
const pointers = sticks.list(2)
console.log('Souris vues par DirectInput :', pointers)
assert(pointers.length && /^[0-9a-f]{32}$/.test(pointers[0].id) && pointers[0].name)
const pointer = sticks.open(pointers[0].id)
const seen = new Set()
let silent = 0
const reading = setInterval(() => {
  const pressed = pointer.read()
  if (!pressed) silent++
  pressed?.forEach((button) => seen.add(button))
}, 15)
const game = spawn('powershell', ['-NoProfile', '-STA', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
  stdio: ['ignore', 'inherit', 'inherit']
})
const exit = await new Promise((done) => game.on('exit', done))
mic.dispose()
mouse.dispose()
clearInterval(reading)
pointer.close()
assert.equal(exit, 0)
assert.deepEqual(edges, ['down', 'up'])
assert.deepEqual(clicks, ['down', 'up'])
console.log('DirectInput · boutons vus :', [...seen], '· lectures vides :', silent)
assert.equal(silent, 0)
assert.deepEqual([...seen], ['B4'])
console.log('Touche micro · clavier et souris, appui et relâchement vus malgré la fenêtre du jeu')
