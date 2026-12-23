#!/usr/bin/env python3
"""Patch a copy of the already-deployed navigation candidate, not a live game."""
from pathlib import Path
import sys

root=Path(sys.argv[1]).resolve()
pub=root/'public'
theater=pub/'caged-in-theater.js'
index=pub/'index.html'
picker=pub/'game-mode-preview.html'
def once(s,old,new):
    if s.count(old)!=1: raise SystemExit('Unexpected layout anchor: '+old[:110])
    return s.replace(old,new,1)
t=theater.read_text()
old="""    window.CageSharedNavigation.mount({mode:'gauntlet',host:header,actions:{
      newGame:()=>location.href='/game-mode-preview.html?mode=gauntlet',
      resume:()=>{location.href='/game-mode-preview.html?resume=1';},
      saved:()=>location.href='/game-mode-preview.html?resume=1',
      rules:()=>window.open('/caged-in-rules.html','_blank','noopener')
    }});"""
new="""    const top=element('div','ccSharedTop'),side=element('div','ccSharedSide');
    window.CageSharedNavigation.mount({mode:'gauntlet',host:side,actions:{resume:()=>{location.href='/game-mode-preview.html?resume=1';}}});
    side.append(button('New / Join Game',()=>location.href='/game-mode-preview.html?mode=gauntlet','ccSharedUtility'));
    top.append(side,header);
    header.append(difficulty);"""
t=once(t,old,new)
t=once(t,'main.append(header,control,score,','header.append(score);main.append(top,')
t=once(t,'if(tools)control.append(tools);',"""
    const menu=tools||element('details','tools-menu');
    let summary=menu.querySelector('summary');
    if(!summary){summary=element('summary','','Tools & Rules');menu.append(summary);}
    summary.classList.add('ccSharedUtility');
    let panel=menu.querySelector('.tools-menu-panel');
    if(!panel){panel=element('div','tools-menu-panel');menu.append(panel);}
    // Move the real controls (and their existing handlers), rather than duplicating them.
    const boardShuffle=control.querySelector("#ciShuffleButton");
    if(boardShuffle)assigned.insertBefore(boardShuffle,roster);
    panel.prepend(...Array.from(control.children));
    panel.prepend(button('Caged In Rules',()=>window.open('/caged-in-rules.html','_blank','noopener')));
    side.append(menu);""")
h=index.read_text()
h=once(h,'cage-shared-navigation.js?v=1','cage-shared-navigation.js?v=2')
h=once(h,'caged-in-theater.js?v=navigation-1','caged-in-theater.js?v=layout-2')
p=picker.read_text()
p=once(p,'cage-shared-navigation.js?v=1','cage-shared-navigation.js?v=2')
p=once(p,'cage-picker-navigation.js?v=1','cage-picker-navigation.js?v=2')
for f,s in [(theater,t),(index,h),(picker,p)]: f.write_text(s)
print('Left navigation and compact header installed. Game state code unchanged.')
