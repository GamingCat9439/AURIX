using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Linq;


partial class Bridge {
 [StructLayout(LayoutKind.Sequential)] struct Bounds {public int left,top,right,bottom;}
 [StructLayout(LayoutKind.Sequential)] struct Point {public int x,y;}
 [StructLayout(LayoutKind.Sequential)] struct Keyboard {public ushort key,scan;public uint flags,time;public UIntPtr extra;}
 [StructLayout(LayoutKind.Sequential)] struct Mouse {public int x,y;public uint data,flags,time;public UIntPtr extra;}
 [StructLayout(LayoutKind.Explicit)] struct Payload {
  [FieldOffset(0)] public Keyboard kb;
  [FieldOffset(0)] public Mouse mouse;
 }
 [StructLayout(LayoutKind.Sequential)] struct Input {public uint kind; public Payload value;}
 [DllImport(User)] static extern IntPtr GetForegroundWindow();
 [DllImport(User)] static extern uint GetWindowThreadProcessId(IntPtr w,out uint pid);
 [DllImport(User)] static extern IntPtr GetAncestor(IntPtr w,uint flag);
 [DllImport(User)] static extern IntPtr WindowFromPoint(Point p);
 [DllImport(User)] static extern bool IsIconic(IntPtr w);
 [DllImport(User)] static extern short GetAsyncKeyState(int key);
 [DllImport(User)] static extern bool GetCursorPos(out Point p);
 [DllImport(User)] static extern uint SendInput(uint count,Input[] events,int size);
 [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int attr,out Bounds rect,int size);
 [StructLayout(LayoutKind.Sequential)] struct LastInput { public uint size,time; }
 [DllImport(User)] static extern bool GetLastInputInfo(ref LastInput info);
 static uint ObservedInput(){
  var info=new LastInput{size=8};
  if(!GetLastInputInfo(ref info))throw new Exception();
  return info.time;
 }
 class StaleFrameException : Exception {}
 static uint lastObserved;
 static IntPtr controlWindow;
 static uint controlPid;
 static Bounds frame;
 static bool desktopMode;
 static Point monitorCenter;
 static IntPtr lastClicked;
 static string AppName(IntPtr w){
  uint pid;
  GetWindowThreadProcessId(w,out pid);
  if(pid==0)throw new InvalidOperationException("No app at that point.");
  using(var process=Process.GetProcessById((int)pid))return process.ProcessName.ToLowerInvariant();
 }
 static void CheckApp(IntPtr w,bool typing){
  string name=AppName(w);
  if(!typing && new[]{"explorer","shellexperiencehost","startmenuexperiencehost","applicationframehost"}.Contains(name))return;
  if(!new[]{"notepad","wordpad","mspaint","paint","calculatorapp","calculator","winword","powerpnt","msedge","chrome","firefox","soffice.bin","onenote","notepad++","photos","microsoft.photos","spotify","discord","slack","ms-teams","thunderbird","outlook","olk","vlc","acrobat","acrord32","figma","paintdotnet","krita","obsidian","notion","winamp","zoom","whatsapp","telegram","signal","audacity","blender"}.Contains(name))
   throw new InvalidOperationException("Input stopped. This app or system surface is outside the supported desktop controls.");
 }
 static void Guard(bool modifiers){
  uint pid=0;
  if(controlWindow!=None)GetWindowThreadProcessId(controlWindow,out pid);
  if(GetForegroundWindow()!=controlWindow||pid!=controlPid||(!desktopMode && (pid==0||IsIconic(controlWindow)||!IsWindowVisible(controlWindow))))throw new InvalidOperationException("Focus changed. Bring the intended app forward and try again.");
  if(modifiers)foreach(int key in new[]{1,2,16,17,18,91,92})if(GetAsyncKeyState(key)<0)throw new Exception();
 }
 static Bounds Frame(){
  if(desktopMode){
   var b=System.Windows.Forms.Screen.FromPoint(new System.Drawing.Point(monitorCenter.x,monitorCenter.y)).Bounds;
   return new Bounds{left=b.Left,top=b.Top,right=b.Right,bottom=b.Bottom};
  }
  Bounds rect;
  if(DwmGetWindowAttribute(controlWindow,9,out rect,Marshal.SizeOf(typeof(Bounds)))!=0||rect.right<=rect.left||rect.bottom<=rect.top)throw new Exception();
  return rect;
 }
 static string Control(Request r){
  if(r.op=="bind"){
   controlWindow=new IntPtr(long.Parse(r.target));
   GetWindowThreadProcessId(controlWindow,out controlPid);
   using(var process=Process.GetProcessById((int)controlPid)){
    var name=process.ProcessName.ToLowerInvariant();
    if(!new[]{"notepad","wordpad","mspaint","paint","calculatorapp","calculator","winword","powerpnt","msedge","chrome","firefox","soffice.bin","onenote","notepad++","photos","microsoft.photos","spotify"}.Contains(name))throw new Exception();
    var title=new StringBuilder(512);GetWindowText(controlWindow,title,512);
    if(!IsWindowVisible(controlWindow)||title.Length==0)throw new Exception();
    return name+"  ·  "+title;
   }
  }
  if(r.op=="activate"){
   uint pid;
   GetWindowThreadProcessId(controlWindow,out pid);
   if(pid==0||pid!=controlPid)throw new Exception();
   if(IsIconic(controlWindow))ShowWindowAsync(controlWindow,9);
   if(!SetForegroundWindow(controlWindow))throw new InvalidOperationException("Windows kept another app in focus. Try Entire desktop instead.");
   return "";
  }
  if(r.op=="observeDesktop"){
   desktopMode=true;
   monitorCenter=new Point{x=r.x,y=r.y};
   controlWindow=GetForegroundWindow();
   controlPid=0;
   if(controlWindow!=None)GetWindowThreadProcessId(controlWindow,out controlPid);
  }
  Guard(true);
  if(r.op=="observe"||r.op=="observeDesktop"){
   frame=Frame();lastObserved=ObservedInput();
   return (frame.right-frame.left)+"x"+(frame.bottom-frame.top);
  }
  if(r.op=="checkIdle"){
   var before=ObservedInput();
   System.Threading.Thread.Sleep(400);
   Guard(true);
   if(before!=ObservedInput())throw new InvalidOperationException("Control stopped because you are using the mouse or keyboard.");
   return "";
  }
  // This exception is only raised BEFORE sending any native input.
  if(lastObserved!=ObservedInput()||!Frame().Equals(frame))throw new StaleFrameException();
  if(r.op=="checkFrame")return "";
  if(r.op=="writeText"){
   if(desktopMode){
    if(lastClicked==None||lastClicked!=controlWindow)throw new InvalidOperationException("Typing stopped because the clicked app is no longer active.");
    CheckApp(controlWindow,true);
   }
   if(string.IsNullOrEmpty(r.data)||r.data.Length>1000||r.data.Any(char.IsControl))throw new Exception();
   // Send Unicode keystrokes as one batch without touching the clipboard.
   var events=new Input[r.data.Length*2];
   for(int i=0;i<events.Length;i++){
    events[i].kind=1;
    events[i].value.kb.scan=r.data[i/2];
    events[i].value.kb.flags=(uint)(4+2*(i%2));
   }
   Guard(true);
   if(SendInput((uint)events.Length,events,Marshal.SizeOf(typeof(Input)))!=events.Length)throw new Exception();
   return "";
  }
  if(r.x<0||r.x>1000||r.y<0||r.y>1000)throw new Exception();
  var p=new Point{x=frame.left+r.x*(frame.right-frame.left-1)/1000,y=frame.top+r.y*(frame.bottom-frame.top-1)/1000};
  var hit=GetAncestor(WindowFromPoint(p),2);
  if(desktopMode)CheckApp(hit,false);
  else if(hit!=controlWindow)throw new InvalidOperationException("Another window is covering the intended click.");
  if(!SetCursorPos(p.x,p.y))throw new InvalidOperationException("Windows could not move the pointer.");
  if(r.op=="aim")return "";
  System.Threading.Thread.Sleep(90);
  Guard(true);
  Point pos;
  if(!GetCursorPos(out pos)||!pos.Equals(p)||GetAncestor(WindowFromPoint(p),2)!=hit||!Frame().Equals(frame))throw new Exception();
  if(r.op=="wheel" && desktopMode && hit!=controlWindow)throw new InvalidOperationException("Click the app before scrolling it.");
  if(r.op=="wheel")mouse_event(2048,0,0,r.level>0?360:-360,UIntPtr.Zero);
  else if(r.op=="press"){
   lastClicked=hit;
   var click=new Input[2];
   click[0].value.mouse.flags=2;
   click[1].value.mouse.flags=4;
   if(SendInput(2,click,Marshal.SizeOf(typeof(Input)))!=2)throw new Exception();
  }
  else throw new Exception();
  return "";
 }
}
