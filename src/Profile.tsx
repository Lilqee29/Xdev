import { useEffect, useState } from 'react';
import { Check, ChevronDown, CircleAlert, HardDrive, LockKeyhole, RotateCcw, Settings2, UserRound } from 'lucide-react';
import { defaultPreferences, validNickname, type EditorTheme, type Preferences } from './preferences';
import './Profile.css';

type Props = { preferences: Preferences; onChange: (next: Preferences) => void; storageError?: string | null };

export function Profile({ preferences, onChange, storageError }: Props) {
  const [alias, setAlias] = useState(preferences.nickname);
  const trimmedAlias = alias.trim();
  const aliasValid = validNickname(trimmedAlias);
  useEffect(() => setAlias(preferences.nickname), [preferences.nickname]);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    onChange({ ...preferences, [key]: value });
  }
  const reset = () => {
    if (!window.confirm('Reset your local profile, editor preferences and enabled extensions? Your project files will not change.')) return;
    setAlias('');
    onChange(defaultPreferences());
  };

  return <section className="xdev-profile">
    <div className="page-kicker"><UserRound size={16}/> PERSONAL SETTINGS</div>
    <h1>Profile &amp; preferences</h1>
    <p className="page-intro">Personalize your editor. Your profile and preferences stay on this computer.</p>

    <div role="status" className={'profile-storage ' + (storageError ? 'profile-warning' : '')}>
      {storageError ? <CircleAlert size={18}/> : <HardDrive size={18}/>}
      <span>{storageError ?? 'Settings are saved locally on this device.'}</span>
      {!storageError && <Check size={16} className="green"/>}
    </div>

    <div className="info-card profile-identity">
      <div className="profile-avatar"><UserRound size={30} strokeWidth={1.6}/></div>
      <div><h2>{preferences.nickname || 'Local developer'}</h2><p>Local profile · no sign-in required</p></div>
    </div>
    <form className="info-card profile-preferences" onSubmit={event => { event.preventDefault(); if (aliasValid) update('nickname', trimmedAlias); }}>
      <label className="profile-label" htmlFor="profile-nickname">Display name</label>
      <p id="profile-alias-help">Optional nickname up to 32 characters. Do not enter your email, password or signing identity.</p>
      <div className="profile-input-row"><input id="profile-nickname" type="text" placeholder="Local developer" autoComplete="off" maxLength={32} spellCheck={false} aria-invalid={!aliasValid} aria-describedby="profile-alias-help" value={alias} onChange={event => setAlias(event.target.value)}/><button type="submit" className="button primary" disabled={!aliasValid || trimmedAlias === preferences.nickname}>Save name</button></div>
      {!aliasValid && <p role="alert" className="profile-validation">Use letters, numbers, spaces, periods, underscores or hyphens only.</p>}
    </form>

    <h2 className="subheading profile-heading"><Settings2 size={18}/> Editor preferences</h2>
    <div className="info-card profile-preferences">
      <div className="profile-field"><div><label className="profile-label" htmlFor="profile-font">Font size</label><p>Adjust code editor text size (10–24 px).</p></div><div className="profile-select"><select id="profile-font" value={preferences.fontSize} onChange={event => update('fontSize', Number(event.currentTarget.value))}>{Array.from({ length: 15 }, (_, i) => <option key={i + 10} value={i + 10}>{i + 10} px</option>)}</select><ChevronDown size={14}/></div></div>
      <div className="profile-field"><div><label className="profile-label" htmlFor="profile-theme">Editor theme</label><p>Applies to the code editor, not the application shell.</p></div><div className="profile-select"><select id="profile-theme" value={preferences.theme} onChange={event => update('theme', event.currentTarget.value as EditorTheme)}><option value="xdev">XDev Dark</option><option value="vs">Light</option><option value="hc-black">High contrast</option></select><ChevronDown size={14}/></div></div>
      <label className="profile-field profile-toggle"><div><span className="profile-label">Word wrap</span><p>Wrap long lines to the editor width.</p></div><input aria-label="Word wrap" type="checkbox" checked={preferences.wordWrap} onChange={event => update('wordWrap', event.currentTarget.checked)}/></label>
      <label className="profile-field profile-toggle"><div><span className="profile-label">Minimap</span><p>Show an overview of the current code file.</p></div><input aria-label="Minimap" type="checkbox" checked={preferences.minimap} onChange={event => update('minimap', event.currentTarget.checked)}/></label>
    </div>

    <div className="info-card profile-privacy"><LockKeyhole size={21}/><div><h3>Signing accounts stay separate</h3><p>XDev does not store or inspect your signing credentials, authentication codes or tool tokens. Use your existing, authenticated command-line development environment. Local profile settings are not cloud-synced or encrypted storage for secrets.</p></div></div>
    <button className="button ghost profile-reset" onClick={reset}><RotateCcw size={15}/> Reset local preferences</button>
  </section>;
}
