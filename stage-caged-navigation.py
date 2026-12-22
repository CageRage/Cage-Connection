#!/usr/bin/env python3
"""Apply navigation updates to a COPY of the December 22 Caged In checkout.
Fails on unexpected source anchors; does not deploy or access saved games."""
from pathlib import Path
import re
import sys

root = Path(sys.argv[1]).resolve()
pub = root / "public"
if not (pub / "cage-shared-navigation.js").is_file():
    raise SystemExit("Place the pinned shared navigation component in public first")

def once(s, old, new):
    if s.count(old) != 1:
        raise SystemExit("Unexpected source anchor: " + old[:100])
    return s.replace(old, new, 1)

picker = pub / "game-mode-preview.html"
theater = pub / "caged-in-theater.js"
prototype = pub / "gauntlet-prototype.js"
index = pub / "index.html"
p,t,g,h = (f.read_text() for f in (picker,theater,prototype,index))

p = once(p, '</div>\n    <footer><button id="joinShared">',
    '<button class="choice" id="missingChoice" type="button"><strong>The Missing Cage</strong><span>Find the missing Nicolas Cage movie and two connecting actors.</span></button>\n    </div>\n    <footer><button id="joinShared">')
p = once(p, "location.href='/?gauntletPrototype=1&difficulty='+encodeURIComponent(select.value);",
    "await window.ccStartNewSolo(select.value);")
p = once(p, "else {open();}", "else { /* Shared navigation is visible without a modal. */ }")
p = once(p, '</body>', '<script src="cage-shared-navigation.js?v=1"></script>\n<script src="cage-picker-navigation.js?v=1"></script>\n</body>')

old = re.search(r"    control\.append\(difficulty,button\('New Game'.*?\);\n", t)
if not old or "Game selector" not in old.group(0) or "Verify board" not in old.group(0):
    raise SystemExit("Unexpected Caged In theater navigation")
t = once(t,old.group(0),
    """    control.append(difficulty,button('Verify board',()=>document.getElementById('ccBoardQcOpen')?.click()));
    window.CageSharedNavigation.mount({mode:'gauntlet',host:header,actions:{
      newGame:()=>location.href='/game-mode-preview.html?mode=gauntlet',
      resume:()=>{location.href='/game-mode-preview.html?resume=1';},
      saved:()=>location.href='/game-mode-preview.html?resume=1',
      rules:()=>window.open('/caged-in-rules.html','_blank','noopener')
    }});
""")
t = once(t, "button('New puzzle',()=>document.getElementById('mainStartFreshButton')?.click()),", "")
h = once(h, '<script src="caged-in-theater.js" defer></script>',
    '<script src="cage-shared-navigation.js?v=1" defer></script><script src="caged-in-theater.js?v=navigation-1" defer></script>')

old = """      if(!sharedSession?.token){location.href='/game-mode-preview.html?join='+encodeURIComponent(sharedCode);return;}"""
new = """      if(!sharedSession?.token){
        // A single saved seat can be recovered only from this origin's local storage.
        // Never select between two saved seats silently; server still validates token.
        const candidates=[];
        for(const seat of [0,1]){
          try{
            const item=JSON.parse(localStorage.getItem('cc-gauntlet-shared-session-'+sharedCode+'-'+seat)||'null');
            if(item&&Number(item.seat)===seat&&/^[a-f0-9]{48,64}$/.test(item.token))candidates.push(item);
          }catch{}
        }
        if(candidates.length===1){
          sharedSession=candidates[0];
          sessionStorage.setItem('cc-gauntlet-shared-session-'+sharedCode,JSON.stringify(sharedSession));
        }else{location.href='/game-mode-preview.html?join='+encodeURIComponent(sharedCode);return;}
      }"""
g = once(g,old,new)
h = once(h, '<script src="gauntlet-prototype.js" defer></script>',
    '<script src="gauntlet-prototype.js?v=navigation-1" defer></script>')

css = pub / "caged-in-theater.css"
style=css.read_text()
style += """
/* Compact the existing theater marquee; shared navigation uses landing-page styles. */
.ci-theater .ci-marquee{padding:8px 12px;margin-bottom:4px}
.ci-theater .ci-title{font-size:clamp(28px,4vw,42px)}
.ci-theater .ci-tagline{font-size:15px;margin:2px 0}
.ci-theater .ci-umbrella{font-size:11px}
"""
for f,s in ((picker,p),(theater,t),(prototype,g),(index,h),(css,style)):
    f.write_text(s)
print("Caged In navigation and same-device recovery anchors updated in candidate only.")
