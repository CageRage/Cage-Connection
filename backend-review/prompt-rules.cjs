'use strict';
// Emulator proposal only. Server creates unique events and snapshots their audience.
// A response records intent only. A trusted transaction must revalidate gameplay.
function promptRules(){
  const seat = "root.child('secureGamesV5').child($code).child('members').child($seat)";
  const current = seat+".child('uid').val() === auth.uid && "+seat+".child('occupied').val() === true";
  const audience = [0,1,2,3].map(i=>{
    const ref=seat.replace('$seat',"'"+i+"'");
    return "(data.child('audience/"+i+"').val() === auth.uid && "+ref+".child('uid').val() === auth.uid && "+ref+".child('occupied').val() === true)";
  }).join(' || ');
  const event="data.parent()";
  const responder=seat.replace('$seat',event+".child('responderSeat').val()");
  return {
    demoPrivateHints:{$code:{$seat:{'.read':"auth != null && "+current+" && data.child('recipient').val() === auth.uid"}}},
    demoPrompts:{$code:{$event:{
      '.read':"auth != null && ("+audience+")",
      response:{
        '.write':"auth != null && !data.exists() && newData.exists() && data.parent().child('status').val() === 'open' && data.parent().child('expiresAt').val() > now && data.parent().child('responder').val() === auth.uid && "+responder+".child('uid').val() === auth.uid && "+responder+".child('occupied').val() === true",
        '.validate':"newData.val() === 'confirm' || newData.val() === 'cancel'"
      }
    }}}
  };
}
module.exports={promptRules};
