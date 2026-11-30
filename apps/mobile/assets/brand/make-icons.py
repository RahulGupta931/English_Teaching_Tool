"""Regenerates the mobile app icon, Android adaptive icon, favicon and splash, and the web favicon/app icons, from rakkoon-logo.png.
Run from the repo root: python apps/mobile/assets/brand/make-icons.py"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE.parent / "images"
CREAM = (255, 248, 236, 255)  # not Spark: the logo's yellow sparks vanish on a yellow icon

logo = Image.open(HERE / "rakkoon-logo.png").convert("RGBA")
assert logo.size == (1254, 1254), "crop boxes below are tuned for the 1254px source"
bust = logo.crop((170, 100, 1200, 770))  # raccoon above the wordmark; it bleeds off the icon's bottom edge


FACE_X = 520  # x of the face centre inside `bust`


def bust_on(size, bg, scale):
    """Bust scaled to scale*size wide, face centred horizontally, sitting on the bottom edge (sides may crop)."""
    canvas = Image.new("RGBA", (size, size), bg)
    w = int(size * scale)
    b = bust.resize((w, int(bust.height * w / bust.width)), Image.LANCZOS)
    canvas.alpha_composite(b, (int(size / 2 - FACE_X * w / bust.width), size - b.height))
    return canvas


bust_on(1024, CREAM, 1.1).save(OUT / "icon.png")
bust_on(48, CREAM, 1.1).save(OUT / "favicon.png")
# Android adaptive: launchers mask to the centre ~66%, so the foreground bust is smaller.
bust_on(512, (0, 0, 0, 0), 0.95).save(OUT / "android-icon-foreground.png")
Image.new("RGBA", (512, 512), CREAM).save(OUT / "android-icon-background.png")
fg = bust_on(432, (0, 0, 0, 0), 0.95)
Image.merge("RGBA", (*Image.new("RGB", fg.size, "white").split(), fg.getchannel("A"))).save(OUT / "android-icon-monochrome.png")
# Splash: the full logo (mascot + wordmark) on the cream splash background (its dark ears vanish on ink).
logo.crop(logo.getbbox()).resize((600, 600), Image.LANCZOS).save(OUT / "splash-icon.png")
# Web (Next.js app-folder icon conventions): favicon.ico, icon.png, apple-icon.png.
WEB = HERE.parents[2] / "web" / "src" / "app"
bust_on(256, CREAM, 1.1).save(WEB / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
bust_on(512, CREAM, 1.1).save(WEB / "icon.png")
bust_on(180, CREAM, 1.1).convert("RGB").save(WEB / "apple-icon.png")  # iOS ignores alpha
print("ok")
