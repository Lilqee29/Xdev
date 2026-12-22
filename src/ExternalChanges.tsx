import { DiffEditor } from '@monaco-editor/react';
import { X, CircleAlert } from 'lucide-react';
import type { DiskChange } from './workspaceSync';
import './ExternalChanges.css';

export function ExternalChanges({ change, source, theme, onClose, onResolve }: {
  change: DiskChange; source: string; theme: string; onClose: () => void;
  onResolve: (choice: 'disk' | 'editor') => void;
}) {
  return <div className="create-overlay" onKeyDown={e => { if(e.key==='Escape') onClose(); }}>
    <section className="external-dialog" role="dialog" aria-modal="true" aria-labelledby="external-title">
      <header><div><h2 id="external-title"><CircleAlert size={20}/> External file change</h2><p>{change.path}</p></div><button className="icon-btn" aria-label="Close change review" onClick={onClose}><X size={18}/></button></header>
      {change.disk===null ? <div className="external-unavailable">The file is missing or cannot be read. Your editor content is still intact. Copy it somewhere safe or restore the original file, then refresh.</div> :
        <><div className="external-labels"><span>On disk (external version)</span><span>In XDev (your editor)</span></div>
        <div className="external-diff"><DiffEditor original={change.disk} modified={source} theme={theme} options={{readOnly:true,originalEditable:false,renderSideBySide:true,automaticLayout:true,minimap:{enabled:false},scrollBeyondLastLine:false,wordWrap:'on'}}/></div></>}
      <footer><button className="button ghost" onClick={onClose}>Review later</button>{change.disk!==null&&<><button className="button" onClick={()=>onResolve('editor')}>Keep editor version</button><button className="button primary" onClick={()=>onResolve('disk')}>Use disk version</button></>}</footer>
    </section>
  </div>;
}
