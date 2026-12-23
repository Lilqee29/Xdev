import {useRef} from 'react';
import {clampDimension,layoutBounds,type LayoutDimension} from './workspaceLayout';

type Props={dimension:LayoutDimension;value:number;onChange:(value:number)=>void;label:string;controls:string};
/** Pointer capture keeps drag active over editors; keyboard arrows and Home/End work too. */
export function ResizeHandle({dimension,value,onChange,label,controls}:Props){
  const drag=useRef<{pointer:number;start:number;size:number}|null>(null);
  const vertical=dimension!=='outputHeight',reverse=dimension!=='explorerWidth';
  const coordinate=(event:{clientX:number;clientY:number})=>vertical?event.clientX:event.clientY;
  const [min,max]=layoutBounds[dimension];
  const set=(size:number)=>onChange(clampDimension(dimension,size));
  return <div className={'resize-handle '+(vertical?'resize-vertical':'resize-horizontal')} role="separator" tabIndex={0} aria-label={label} aria-controls={controls} aria-orientation={vertical?'vertical':'horizontal'} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
    onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);const panel=dimension==='explorerWidth'?e.currentTarget.previousElementSibling:e.currentTarget.nextElementSibling;const rect=panel?.getBoundingClientRect();drag.current={pointer:e.pointerId,start:coordinate(e),size:rect?(vertical?rect.width:rect.height):value};}}
    onPointerMove={e=>{if(drag.current?.pointer===e.pointerId)set(drag.current.size+(coordinate(e)-drag.current.start)*(reverse?-1:1));}}
    onPointerUp={e=>{if(drag.current?.pointer===e.pointerId)drag.current=null;}}
    onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}
    onKeyDown={e=>{const direction=vertical?(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0):(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0);if(direction){e.preventDefault();set(value+direction*(reverse?-1:1)*(e.shiftKey?40:10));}else if(e.key==='Home'||e.key==='End'){e.preventDefault();set(e.key==='Home'?min:max);}}}
    title={label+' · drag or use arrow keys'}><span/></div>;
}
