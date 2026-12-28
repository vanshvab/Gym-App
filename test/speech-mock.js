/* A SpeechRecognition that behaves as documented, for tests: W3C Web Speech API events and errors, and the ways Safari
   is reported to differ (WebKit bugs 225298 and 321436): a constructor with no service behind it, a start with no
   event after it, a result with no end.

     page.addInitScript(SPEECH_MOCK)     before the page opens (boot's wire)
     window.__say={mode, parts, step}    what the next start() does; __sayLog what was asked of it

   mode: 'ok'     start, audiostart, one interim result per part, a final one, audioend, end
         'noend'  the results and then nothing, ever
         'mute'   start() returns and nothing follows
         any other value: that error code, then end  */
module.exports=function(){
  window.__sayLog=[];window.__say=window.__say||{mode:'ok',parts:[],step:40};
  class Mock extends EventTarget{
    constructor(){super();this.lang='';this.continuous=false;this.interimResults=false;this.maxAlternatives=1;this._on=false}
    _fire(type,more){const e=Object.assign(new Event(type),more||{});if(typeof this['on'+type]==='function')this['on'+type](e);this.dispatchEvent(e)}
    _result(text,final){const alt={transcript:text,confidence:.9}, r=Object.assign([alt],{isFinal:final});this._fire('result',{resultIndex:0,results:[r]})}
    start(){
      if(this._on)throw new DOMException('recognition has already started.','InvalidStateError');
      this._on=true;const o=window.__say, st=o.step||40;
      window.__sayLog.push({start:this.lang,interim:this.interimResults});
      const later=(ms,fn)=>setTimeout(()=>{if(this._on)fn()},ms);
      if(o.mode==='mute')return;
      if(o.mode!=='ok'&&o.mode!=='noend'){later(st,()=>{this._fire('error',{error:o.mode,message:''});this._end()});return}
      later(st,()=>{this._fire('start');this._fire('audiostart')});
      o.parts.forEach((p,i)=>later(st*(i+2),()=>this._result(p,false)));
      if(o.mode==='ok'&&!o.hold)later(st*(o.parts.length+2),()=>{this._result(o.parts[o.parts.length-1],true);this._fire('audioend');this._end()});
    }
    _end(){if(!this._on)return;this._on=false;this._fire('end')}
    stop(){window.__sayLog.push({stop:1});setTimeout(()=>this._end(),0)}
    abort(){window.__sayLog.push({abort:1});if(!this._on)return;this._on=false;setTimeout(()=>{this._fire('error',{error:'aborted',message:''});this._fire('end')},0)}
  }
  window.webkitSpeechRecognition=Mock;window.SpeechRecognition=Mock;
};
