"""Empacota a versão para hospedagem e o HTML autônomo. Execute com make."""
from pathlib import Path
import base64
import shutil

def b64(path):
    return base64.b64encode(path.read_bytes()).decode("ascii")

out = Path("build")
site = out / "site"
site.mkdir(exist_ok=True)
text = Path("web/index.in").read_text()
for key,name in [("css","web/style.css"),("controls","web/ui.js"),("compat","web/compat.js"),("stars","web/sky.js"),("license","assets/OFL.txt")]:
    text=text.replace("@@"+key, Path(name).read_text())
for key,name in [("reg","SpaceGrotesk_400Regular.ttf"),("bold","SpaceGrotesk_700Bold.ttf"),("sound","drop.wav")]:
    text=text.replace("@@"+key,b64(Path("assets")/name))
wasm=out/"engine.wasm"
js=out/"engine.js"
assert wasm.read_bytes()[:4]==b"\0asm"
for f in (wasm,js):
    shutil.copyfile(f,site/f.name)
web=text.replace("@@runtime",'<script src="engine.js"></script>').replace("@@options","{}")
assert "@@" not in web
(site/"index.html").write_text(web)
# O módulo binário é passado diretamente ao Emscripten para carregar também em file://.
opts="""{wasmBinary:Uint8Array.from(atob('%s'),c=>c.charCodeAt(0))}""" % b64(wasm)
offline=text.replace("@@runtime","<script>\n"+js.read_text()+"\n</script>").replace("@@options",opts)
offline=offline.replace('Vértice 3D • Blocos em órbita','Vértice 3D • Edição offline')
offline=offline.replace('<meta name="theme-color"',"""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; font-src data:; img-src data:; media-src data:">
<meta name="theme-color" """)
offline=offline.replace("C++ · WebAssembly · WebGL 2.0</p>","C++ · WebAssembly · WebGL 2.0 · Edição offline</p>")
assert "@@" not in offline
(out/"Vertice-3D.html").write_text(offline)
