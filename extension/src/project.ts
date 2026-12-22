import * as vscode from "vscode";

/** Inspect the two known xtool project markers, never the contents. */
async function isProject(folder: vscode.WorkspaceFolder): Promise<boolean> {
  try {
    const info = await Promise.all(["Package.swift", "xtool.yml"].map(name =>
      vscode.workspace.fs.stat(vscode.Uri.joinPath(folder.uri, name))));
    return info.every(file => Boolean(file.type & vscode.FileType.File));
  } catch { return false; }
}

export async function chooseProject(): Promise<vscode.WorkspaceFolder | undefined> {
  const folders = vscode.workspace.workspaceFolders ?? [];
  const valid = (await Promise.all(folders.map(async folder => ({ folder, valid: await isProject(folder) }))))
    .filter(candidate => candidate.valid).map(candidate => candidate.folder);
  if (valid.length === 0) {
    void vscode.window.showWarningMessage("Open an xtool project containing Package.swift and xtool.yml at its root.");
    return undefined;
  }
  const active = vscode.window.activeTextEditor?.document.uri;
  const current = active && vscode.workspace.getWorkspaceFolder(active);
  const match = valid.find(folder => folder.uri.toString() === current?.uri.toString());
  if (match) return match;
  if (valid.length === 1) return valid[0];
  const choice = await vscode.window.showQuickPick(valid.map(folder => ({ label: folder.name, folder })), { placeHolder: "Choose an xtool project" });
  return choice?.folder;
}
