// Vérifie la touche micro sous Windows avec une fenêtre au premier plan qui coupe les
// raccourcis globaux, comme peut le faire un jeu. La touche F13 est simulée, rien d’autre.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { micShortcut } from '../src/main/microphone.js'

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
      if (step == 6) {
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
const mic = micShortcut('F13', true, (edge) => edges.push(edge))
const game = spawn('powershell', ['-NoProfile', '-STA', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
  stdio: ['ignore', 'inherit', 'inherit']
})
const exit = await new Promise((done) => game.on('exit', done))
mic.dispose()
assert.equal(exit, 0)
assert.deepEqual(edges, ['down', 'up'])
console.log('Touche micro · appui et relâchement vus malgré la fenêtre du jeu')
