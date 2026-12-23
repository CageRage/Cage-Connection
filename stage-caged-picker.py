#!/usr/bin/env python3
"""Apply the simplified picker to a copy of the production layout revision."""
from pathlib import Path
import sys
root=Path(sys.argv[1]).resolve()
p=root/'public/game-mode-preview.html'
s=p.read_text()
def once(old,new):
    global s
    if s.count(old)!=1: raise SystemExit('Unexpected picker anchor: '+old[:100])
    s=s.replace(old,new,1)
old="""const invited=new URLSearchParams(location.search).get('join');
if(invited){picker.showModal();choose.hidden=true;level.hidden=true;join.hidden=false;populateSavedRooms();document.getElementById('joinCode').value=invited.toUpperCase();}
else if(new URLSearchParams(location.search).has('resume')){picker.showModal();showJoin();}
else if(new URLSearchParams(location.search).get('mode')==='gauntlet'){openSetup();}
else { /* Shared navigation is visible without a modal. */ }"""
once(old,"/* The picker component handles navigation and invite routing. */")
once('cage-picker-navigation.js?v=2','cage-picker-navigation.js?v=3')
p.write_text(s)
print('Simplified Caged In picker installed; original game and server code unchanged.')
