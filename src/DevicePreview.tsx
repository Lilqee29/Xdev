import {useEffect,useRef,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import {Camera,Smartphone,LoaderCircle,X} from 'lucide-react';

type Props={demo:boolean;connected:boolean;running:boolean};
export function DevicePreview({demo,connected,running}:Props){
 const [capturedAt,setCapturedAt]=useState('');
 const [fit,setFit]=useState(true);
 const [image,setImage]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const current=useRef<string|null>(null),generation=useRef(0),working=useRef(false);
 const clear=()=>{generation.current++;if(current.current)URL.revokeObjectURL(current.current);current.current=null;setImage(null);setCapturedAt('');setError('');};
 useEffect(()=>{if(!connected)clear();},[connected]);
 useEffect(()=>()=>{generation.current++;if(current.current)URL.revokeObjectURL(current.current);current.current=null;},[]);
 const take=async()=>{
  if(working.current||demo||running||!connected||!window.confirm('Capture the current iPhone screen? Close any private content first. The image is displayed locally and not saved to your project.'))return;
  clear();const token=generation.current;working.current=true;setBusy(true);
  try{
   const data=await invoke<ArrayBuffer>('capture_device_screen',{confirmed:true});
   if(token!==generation.current)return;
   if(!(data instanceof ArrayBuffer)||data.byteLength<45||data.byteLength>16*1024*1024)throw Error('Screenshot response is invalid.');
   const url=URL.createObjectURL(new Blob([data],{type:'image/png'}));current.current=url;setImage(url);setCapturedAt(new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'}));
  }catch(e){if(token===generation.current)setError(typeof e==='string'?e:e instanceof Error?e.message:'Screenshot unavailable.');}
  finally{working.current=false;setBusy(false);}
 };
 return <>
  <div className="device-status"><span className={'badge '+(image?'green':'grey')}><span className="dot"/>{image?'Screenshot':'Not captured'}</span><span className="small muted">{capturedAt||'Physical iPhone'}</span></div>
  <div className={'device-center '+(fit?'snapshot-fit':'snapshot-actual')}>{image?<img className="device-screenshot" src={image} alt="Captured iPhone screen" onError={()=>{clear();setError('The screenshot could not be decoded. Capture again.');}}/>:<div className="phone"><div className="phone-speaker"/><div className="phone-screen"><div className="phone-icon"><Smartphone size={31} strokeWidth={1.5}/></div><strong>Device screenshot</strong><p>{connected?'Capture the current screen.':'Connect over Wi-Fi to capture.'}</p><div className="phone-home"/></div></div>}</div>
  <div className="device-preview-actions"><button className="button ghost" disabled={demo||!connected||running||busy} onClick={()=>void take()}>{busy?<LoaderCircle className="spin" size={15}/>:<Camera size={15}/>} {busy?'Capturing…':'Capture screen'}</button>{image&&<button className="button ghost snapshot-size" onClick={()=>setFit(!fit)} aria-label={fit?'Show full-size screenshot':'Fit screenshot'}>{fit?'100%':'Fit'}</button>}{image&&<button className="icon-btn" aria-label="Clear screenshot" title="Clear screenshot" onClick={clear}><X size={15}/></button>}</div>
  {error&&<p className="page-note device-preview-error" role="alert">{error}</p>}
  <p className="page-note device-preview-error">Snapshot only · No live control.</p>
 </>;
}
