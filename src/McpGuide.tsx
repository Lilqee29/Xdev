import { useState } from 'react';
import { Cable, Copy, BookOpen } from 'lucide-react';
const clients=['vscode','antigravity','claude','cursor'] as const;
type Client=typeof clients[number];
const toolGroups=[
 ['Projects & files','xdev_open_project, xdev_create_project, xdev_list_files, xdev_read_file, xdev_create_file, xdev_write_file'],
 ['Setup & Swift','xdev_check_setup, xdev_check_swift, xdev_format_swift'],
 ['Build & run','xdev_build, xdev_run, xdev_job_status, xdev_cancel_job'],
 ['Devices','xdev_device_status, xdev_usb_list, xdev_usb_attach, xdev_usb_detach, xdev_screenshot'],
 ['SourceKit-LSP','xdev_lsp_definition, xdev_lsp_hover, xdev_lsp_completion'],
];
export function McpGuide(){
 const [client,setClient]=useState<Client>('vscode'),[message,setMessage]=useState('');
 const commands='npm --prefix mcp ci\nnpm --prefix mcp run build\nnpm --prefix mcp test\nnpm --prefix mcp run configure -- --client '+client;
 const prompt='Help me connect the XDev MCP server to '+client+'. I already use XDev on Windows. Locate the XDev source checkout I explicitly choose; do not assume the desktop EXE includes MCP. Review the README and mcp/README.md. Tell me the steps before making changes. Build the MCP server using npm ci and npm run build in the mcp folder, run its tests, then preview the client config using npm run configure -- --client '+client+'. Ask before writing or merging any config. Keep XDEV_MCP_POLICY=require-approval. Never read credentials, pairing records or tokens. Restart the client only after I agree. Verify that xdev_check_setup and xdev_device_status are available, report results, and ask before any file write, USB change, build or deployment.';
 const copy=async(value:string,name:string)=>{try{await navigator.clipboard.writeText(value);setMessage(name+' copied.');}catch{setMessage('Clipboard unavailable; select and copy the text manually.');}};
 return <section className="mcp-guide"><div className="page-kicker"><Cable size={16}/> MODEL CONTEXT PROTOCOL</div><h1>Connect your AI tools</h1><p className="page-intro">MCP is a separate local Node.js server. It gives your chosen assistant controlled access to your XDev project and development tools; the desktop installer does not bundle it.</p>
 <div className="info-card"><h2>Quick setup</h2><p>Install Node.js 24+ and clone or download the XDev source from GitHub. Open a terminal at the repository root.</p><label>Choose your client <select value={client} onChange={e=>setClient(e.target.value as Client)}>{clients.map(c=><option key={c} value={c}>{c==='vscode'?'VS Code':c==='claude'?'Claude Desktop':c==='cursor'?'Cursor':'Antigravity'}</option>)}</select></label><pre className="mcp-code">{commands}</pre><button className="button primary" onClick={()=>void copy(commands,'Setup commands')}><Copy size={15}/> Copy commands</button><p className="page-note">The configure command previews the destination and JSON. Review and merge it into the client configuration yourself; only use --write after reviewing. Restart the client and check its MCP tools.</p></div>
 <div className="info-card"><h2>Copy a setup prompt</h2><p>Paste this into your coding assistant to guide the setup and request approvals.</p><pre className="mcp-code">{prompt}</pre><button className="button primary" onClick={()=>void copy(prompt,'Setup prompt')}><Copy size={15}/> Copy setup prompt</button></div>
 <div className="info-card"><h2><BookOpen size={19}/> MCP tool reference</h2>{toolGroups.map(([group,tools])=><div className="mcp-tool-group" key={group}><strong>{group}</strong><p><code>{tools}</code></p></div>)}<p className="page-note">Keep require-approval enabled. Only select a trusted project; inspect setup and status before changing USB ownership. Screenshot, deployment and wireless support still require hardware testing.</p><button className="button ghost" onClick={()=>void copy('https://github.com/Lilqee29/Xdev/tree/main/mcp','Documentation link')}>Copy full documentation link</button></div>
 {message&&<p role="status" className="page-note">{message}</p>}
 </section>;
}
