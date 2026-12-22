using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Speech.Recognition;
using System.Speech.AudioFormat;
using System.Speech.Synthesis;
using System.Threading;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator {}
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Devices {
 void Skip(); void GetDefaultAudioEndpoint(int flow,int role,out Device d);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Device { void Activate(ref Guid iid,int context,IntPtr args,[MarshalAs(UnmanagedType.IUnknown)]out object obj); }
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Volume {
 void A();void B();void C();void D();
 void SetMasterVolumeLevelScalar(float v,IntPtr ctx);
 void F(); void GetMasterVolumeLevelScalar(out float v);
 void H(); void I(); void J(); void K();
 void SetMute([MarshalAs(UnmanagedType.Bool)]bool mute,IntPtr ctx);
}

public class Request {
 public int seq,level,monitor,x,y;
 public string op,target,key,data,voice;
}
partial class Bridge {
 const string User="user32.dll";
 delegate bool Visitor(IntPtr w,IntPtr p);
 [DllImport(User)] static extern bool EnumWindows(Visitor cb,IntPtr p);
 [DllImport(User)] static extern bool IsWindowVisible(IntPtr w);
 [DllImport(User,CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr w,StringBuilder text,int n);
 [DllImport(User)] static extern bool ShowWindowAsync(IntPtr w,int command);
 [DllImport(User)] static extern bool SetForegroundWindow(IntPtr w);
 [DllImport(User)] static extern bool SetWindowPos(IntPtr w,IntPtr after,int x,int y,int width,int height,uint flags);
 [DllImport(User)] static extern bool PostMessage(IntPtr w,int msg,IntPtr a,IntPtr b);
 [DllImport(User)] static extern bool SetCursorPos(int x,int y);
 [DllImport(User)] static extern void mouse_event(uint flags,int x,int y,int delta,UIntPtr info);
 [DllImport(User)] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr info);
 [DllImport(User)] static extern bool SetProcessDPIAware();
 static readonly IntPtr None=IntPtr.Zero;
 static readonly object Gate=new object();
 static bool held=false;
 static long last;
 static void Release(){
  lock(Gate){if(held) mouse_event(4,0,0,0,UIntPtr.Zero);held=false;}
 }
 static void Tap(byte code,byte modifier=0){
  if(modifier!=0)keybd_event(modifier,0,0,UIntPtr.Zero);
  try{keybd_event(code,0,0,UIntPtr.Zero);keybd_event(code,0,2,UIntPtr.Zero);}
  finally{if(modifier!=0)keybd_event(modifier,0,2,UIntPtr.Zero);}
 }
 static string Media(Request r){
  if(r.key=="toggle"||r.key=="previous"||r.key=="next"){
   Tap((byte)(r.key=="toggle"?179:r.key=="previous"?177:176));return "Playback control sent.";
  }
  Device d; ((Devices)new Enumerator()).GetDefaultAudioEndpoint(0,1,out d);
  object o; Guid g=typeof(Volume).GUID; d.Activate(ref g,23,None,out o);
  Volume audio=(Volume)o;
  try{
   if(r.key=="mute"||r.key=="unmute"){audio.SetMute(r.key=="mute",None);return r.key=="mute"?"Muted.":"Unmuted.";}
   float value;audio.GetMasterVolumeLevelScalar(out value);
   value=Math.Min(1,Math.Max(0,r.key=="volume"?r.level/100f:value+(r.key=="louder"?.05f:-.05f)));
   audio.SetMasterVolumeLevelScalar(value,None);
   return "Volume set to "+Math.Round(value*100)+"%.";
  }finally{Marshal.ReleaseComObject(o);Marshal.ReleaseComObject(d);}
 }
 static string Window(Request r){
  var all=new Dictionary<IntPtr,string>();
  EnumWindows(delegate(IntPtr h,IntPtr p){
   if(IsWindowVisible(h)){
    var name=new StringBuilder(512);GetWindowText(h,name,512);
    if(name.Length>0&&name.ToString()!="Program Manager"&&name.ToString()!="AURIX")all[h]=name.ToString();
   }return true;
  },None);
  if(r.op=="windows")return all.Count==0?"No other windows found.":string.Join("\n",all.Values.Take(60));
  var hits=all.Where(i=>i.Value.IndexOf(r.target,StringComparison.OrdinalIgnoreCase)>=0).ToList();
  if(hits.Count==0)throw new Exception("No matching window. Try “list windows” and use its title.");
  if(hits.Count>1)throw new Exception("Multiple matches. Use a longer window title.");
  IntPtr w=hits[0].Key;
  if(r.op=="close"){
   if(!PostMessage(w,16,None,None))throw new Exception("Windows declined the request.");
   return "Close requested.";
  }
  if(r.op=="maximize"||r.op=="minimize"||r.op=="restore")ShowWindowAsync(w,r.op=="maximize"?3:r.op=="minimize"?6:9);
  else {
   ShowWindowAsync(w,9);
   if(r.op=="focus"){if(!SetForegroundWindow(w))throw new Exception("Windows kept focus on another app.");}
   else{
    var screens=Screen.AllScreens;
    if(r.op=="monitor"&&r.monitor>screens.Length)throw new Exception("Monitor not connected.");
    var area=(r.op=="monitor"?screens[r.monitor-1]:Screen.FromHandle(w)).WorkingArea;
    bool half=r.op=="left"||r.op=="right";int width=half?area.Width/2:area.Width*4/5,height=half?area.Height:area.Height*4/5;
    int x=area.Left+(half?(r.op=="right"?width:0):(area.Width-width)/2);
    if(!SetWindowPos(w,None,x,area.Top+(area.Height-height)/2,width,height,0x4004))throw new Exception("Window cannot be moved.");
   }
  }
  return "Requested "+r.op+" for "+r.target+".";
 }
 static SpeechRecognitionEngine recognizer;
 static string Run(Request r){
  switch(r.op){
   case "checkIdle":case "observeDesktop":case "checkFrame":case "bind":case "activate":case "observe":case "aim":case "press":case "wheel":case "writeText":return Control(r);
   case "listen":
    if(recognizer==null){
     var engine=new SpeechRecognitionEngine();engine.LoadGrammar(new DictationGrammar());recognizer=engine;
    }
    using(var audio=new MemoryStream(Convert.FromBase64String(r.data))){
     recognizer.SetInputToAudioStream(audio,new SpeechAudioFormatInfo(16000,AudioBitsPerSample.Sixteen,AudioChannel.Mono));
     try{var result=recognizer.Recognize(TimeSpan.FromSeconds(4));return result==null||result.Confidence<.30?"":result.Text;}
     finally{recognizer.SetInputToNull();}
    }
   case "voices":using(var s=new SpeechSynthesizer())return string.Join("\n",s.GetInstalledVoices().Where(x=>x.Enabled).Select(x=>x.VoiceInfo.Name));
   case "speak":
    using(var s=new SpeechSynthesizer())using(var stream=new MemoryStream()){
     if(!string.IsNullOrEmpty(r.voice))s.SelectVoice(r.voice);
     s.Rate=r.level;s.SetOutputToWaveStream(stream);s.Speak(r.data);s.SetOutputToNull();
     return Convert.ToBase64String(stream.ToArray());
    }
   case "status":
    var power=SystemInformation.PowerStatus;
    return Screen.AllScreens.Length+" display(s) · "+power.PowerLineStatus+" power"+(power.BatteryLifePercent<=1?" · "+Math.Round(power.BatteryLifePercent*100)+"% battery":"");
   case "desktop":Tap(68,91);return "Desktop toggled.";
   case "media":return Media(r);
   case "switch":Tap(9,18);return "";
   case "move":case "down":case "up":case "scroll":
    lock(Gate){
     last=DateTime.UtcNow.Ticks;
     if(r.op=="move")SetCursorPos(r.x,r.y);
     if(r.op=="down"&&!held){held=true;mouse_event(2,0,0,0,UIntPtr.Zero);}
     if(r.op=="up")Release();
     if(r.op=="scroll")mouse_event(2048,0,0,r.y,UIntPtr.Zero);
    }return "";
   default:return Window(r);
  }
 }
 static void Main(){
  Console.InputEncoding=new UTF8Encoding(false);Console.OutputEncoding=new UTF8Encoding(false);
  SetProcessDPIAware();
  var json=new JavaScriptSerializer{MaxJsonLength=32000000};
  // Keep the release watchdog independent of the renderer and its camera loop.
  using(var watch=new System.Threading.Timer(delegate{lock(Gate){if(held&&DateTime.UtcNow.Ticks-last>5000000)Release();}},null,100,100)){
   try{
    string input;while((input=Console.ReadLine())!=null){
     Request r=null;
     try{r=json.Deserialize<Request>(input);Console.WriteLine(json.Serialize(new{seq=r.seq,value=Run(r)}));}
     catch(StaleFrameException){Console.WriteLine(json.Serialize(new{seq=r.seq,code="STALE_FRAME",error="Screen changed. No input sent."}));}
     catch(InvalidOperationException ex){Console.WriteLine(json.Serialize(new{seq=r==null?0:r.seq,error=ex.Message}));}
     catch(Exception){Console.WriteLine(json.Serialize(new{seq=r==null?0:r.seq,error=r!=null&&(r.op=="listen"||r.op=="speak"||r.op=="voices")?"Check installed Windows desktop speech packs, voices and language.":r!=null&&new[]{"observe","observeDesktop","checkFrame","press","aim","wheel","writeText","activate"}.Contains(r.op)?"Could not complete "+r.op+". Check that the target app is visible and running without administrator privileges.":"Action failed. Check window name, number of matches, monitors and device access."}));}
    }
   }finally{Release();if(recognizer!=null)recognizer.Dispose();}
  }
 }
}
