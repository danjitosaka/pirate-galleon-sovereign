#!/usr/bin/env python3
"""
Builds the 100% self-contained single-file pirate_galleon_sovereign.html:
- Bundles Three.js, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass,
  CopyShader, LuminosityHighPassShader, OutputShader, and all src/*.js modules via
  base64 data-URL importmap so it runs 100% offline via direct file:// double-click!
- Zero external images, zero external models, zero external audio files — 100% pure code!
"""
import base64
import json
import os
import posixpath
import re

ROOT = os.path.dirname(os.path.abspath(__file__))

LIB_MODULES = [
    ("three", "lib/three.module.min.js"),
    ("three/addons/postprocessing/Pass.js", "lib/postprocessing/Pass.js"),
    ("three/addons/postprocessing/MaskPass.js", "lib/postprocessing/MaskPass.js"),
    ("three/addons/postprocessing/RenderPass.js", "lib/postprocessing/RenderPass.js"),
    ("three/addons/postprocessing/ShaderPass.js", "lib/postprocessing/ShaderPass.js"),
    ("three/addons/postprocessing/UnrealBloomPass.js", "lib/postprocessing/UnrealBloomPass.js"),
    ("three/addons/postprocessing/OutputPass.js", "lib/postprocessing/OutputPass.js"),
    ("three/addons/postprocessing/EffectComposer.js", "lib/postprocessing/EffectComposer.js"),
    ("three/addons/shaders/CopyShader.js", "lib/shaders/CopyShader.js"),
    ("three/addons/shaders/LuminosityHighPassShader.js", "lib/shaders/LuminosityHighPassShader.js"),
    ("three/addons/shaders/OutputShader.js", "lib/shaders/OutputShader.js"),
]

SRC_MODULES = [
    ("galleon/textures.js", "src/textures.js"),
    ("galleon/ocean_sky.js", "src/ocean_sky.js"),
    ("galleon/ship.js", "src/ship.js"),
    ("galleon/combat_vfx.js", "src/combat_vfx.js"),
    ("galleon/audio.js", "src/audio.js"),
]

IMPORT_RE = re.compile(r"""(\bfrom\s*|\bimport\s*)(['"])(\.\.?/[^'"]+)\2""")


def rewrite_relative_imports(code: str, virtual_spec: str) -> str:
    base_dir = posixpath.dirname(virtual_spec)

    def repl(m):
        prefix, quote, rel = m.group(1), m.group(2), m.group(3)
        resolved = posixpath.normpath(posixpath.join(base_dir, rel))
        return f"{prefix}{quote}{resolved}{quote}"

    return IMPORT_RE.sub(repl, code)


def to_data_url(js_code: str) -> str:
    b64 = base64.b64encode(js_code.encode("utf-8")).decode("ascii")
    return f"data:text/javascript;base64,{b64}"


def main():
    imports = {}
    for spec, rel_path in LIB_MODULES:
        full = os.path.join(ROOT, rel_path)
        with open(full, "r", encoding="utf-8") as f:
            code = f.read()
        if spec != "three":
            code = rewrite_relative_imports(code, spec)
        imports[spec] = to_data_url(code)

    for spec, rel_path in SRC_MODULES:
        full = os.path.join(ROOT, rel_path)
        with open(full, "r", encoding="utf-8") as f:
            code = f.read()
        code = rewrite_relative_imports(code, spec)
        imports[spec] = to_data_url(code)

    with open(os.path.join(ROOT, "src/main.js"), "r", encoding="utf-8") as f:
        main_code = rewrite_relative_imports(f.read(), "galleon/main.js")
    main_code = main_code.replace("</script>", "<\\/script>")

    with open(os.path.join(ROOT, "src/index.template.html"), "r", encoding="utf-8") as f:
        html = f.read()

    importmap_block = (
        '<script type="importmap">\n'
        + json.dumps({"imports": imports}, indent=2)
        + "\n  </script>"
    )
    html = re.sub(
        r'<script type="importmap">[\s\S]*?</script>',
        lambda _: importmap_block,
        html,
        count=1,
    )
    html = html.replace(
        '<script type="module" src="./src/main.js"></script>',
        f'<script type="module">\n{main_code}\n  </script>',
    )

    out_path = os.path.join(ROOT, "pirate_galleon_sovereign.html")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"Built standalone {out_path} ({os.path.getsize(out_path) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
