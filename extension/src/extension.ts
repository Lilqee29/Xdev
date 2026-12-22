import * as vscode from "vscode";
import { chooseProject } from "./project";
import { XtoolRunner, type RunStatus } from "./xtool";

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel("XDev Build Activity");
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 30);
  const setStatus = (state: RunStatus): void => {
    const active = state === "starting" || state === "active" || state === "cancelling";
    statusBar.command = active ? "xdev.stop" : "xdev.run";
    const labels: Record<RunStatus, string> = {
      idle: "$(play) XDev Run", starting: "$(sync~spin) XDev starting", active: "$(sync~spin) XDev building/deploying",
      cancelling: "$(sync~spin) XDev cancelling", completed: "$(check) XDev completed", cancelled: "$(play) XDev cancelled", failed: "$(error) XDev failed",
    };
    statusBar.text = labels[state];
    statusBar.tooltip = active ? "Cancel local xtool run (not the iPhone app)" : "Run xtool on the selected project";
  };
  const runner = new XtoolRunner({ status: setStatus, log: message => output.appendLine(message) });
  let selectingProject = false;
  setStatus("idle");
  statusBar.show();
  context.subscriptions.push(output, statusBar, runner,
    vscode.commands.registerCommand("xdev.run", async () => {
      if (!vscode.workspace.isTrusted) {
        void vscode.window.showWarningMessage("Trust this workspace only if you trust its code before running XDev.");
        return;
      }
      if (process.platform !== "linux") {
        void vscode.window.showWarningMessage("Open the project in VS Code's WSL remote on Windows, or in native Linux. xtool must be installed inside that environment.");
        return;
      }
      if (runner.running || selectingProject) {
        void vscode.window.showInformationMessage("XDev already has a run or project selection in progress.");
        return;
      }
      selectingProject = true;
      try {
        const folder = await chooseProject();
        if (!folder || !vscode.workspace.isTrusted) return;
        const dirty = vscode.workspace.textDocuments.some(doc => doc.isDirty && vscode.workspace.getWorkspaceFolder(doc.uri)?.uri.toString() === folder.uri.toString());
        if (dirty) {
          void vscode.window.showWarningMessage("Save changes in your selected project before running XDev.");
          return;
        }
        output.show(true);
        runner.start(folder.uri.fsPath);
      } finally { selectingProject = false; }
    }),
    vscode.commands.registerCommand("xdev.stop", () => {
      if (!runner.stop()) void vscode.window.showInformationMessage("No active local xtool run to cancel.");
    }),
    vscode.commands.registerCommand("xdev.showLogs", () => output.show(true)));
}
