import { spawn, type ChildProcess } from "node:child_process";
import { activityMessages, classifyOutput, type Activity } from "./activity";

export type RunStatus = "idle" | "starting" | "active" | "cancelling" | "completed" | "cancelled" | "failed";

export interface RunObserver {
  log(message: string): void;
  status(status: RunStatus): void;
}

/** The only module in the extension that starts xtool. No authentication commands. */
export class XtoolRunner {
  private child: ChildProcess | undefined;
  private cancelRequested = false;
  constructor(private readonly observer: RunObserver) {}

  get running(): boolean { return this.child !== undefined; }

  start(cwd: string): boolean {
    if (this.child) return false;
    this.cancelRequested = false;
    this.observer.status("starting");
    this.observer.log("Starting xtool dev in the selected workspace. Raw output is suppressed for privacy.");
    let child: ChildProcess;
    try {
      child = spawn("xtool", ["dev"], { cwd, shell: false, stdio: ["ignore", "pipe", "pipe"] });
    } catch {
      this.observer.status("failed");
      this.observer.log("Could not start xtool. Check your installation and workspace.");
      return false;
    }
    this.child = child;
    const shown = new Set<Activity>();
    let spawnFailed = false;
    child.once("spawn", () => { if (!this.cancelRequested) this.observer.status("active"); });
    const consume = (chunk: Buffer): void => {
      for (const activity of classifyOutput(chunk.toString("utf8"))) {
        if (shown.has(activity)) continue;
        shown.add(activity);
        this.observer.log(activityMessages[activity]);
      }
    };
    child.stdout?.on("data", consume);
    child.stderr?.on("data", consume);
    child.once("error", (err: NodeJS.ErrnoException) => {
      spawnFailed = true;
      this.observer.log(err.code === "ENOENT"
        ? "xtool or the project directory was not found. Open your project in WSL and verify xtool is on PATH."
        : "Could not execute xtool. Verify the toolchain and permissions.");
      this.observer.status("failed");
    });
    child.once("close", (code, signal) => {
      if (this.child !== child) return;
      this.child = undefined;
      if (spawnFailed) return;
      if (this.cancelRequested) {
        this.observer.status("cancelled");
        this.observer.log("Local run ended after cancellation request. The iPhone app may still be open.");
      } else if (code === 0 && !signal) {
        this.observer.status("completed");
        this.observer.log("xtool exited successfully. Check the physical iPhone to confirm the app.");
      } else {
        this.observer.status("failed");
        this.observer.log("xtool did not complete successfully. Verify the phone connection and configured toolchain; inspect detailed diagnostics in your private terminal.");
      }
    });
    return true;
  }

  stop(): boolean {
    const child = this.child;
    if (!child || this.cancelRequested) return false;
    this.cancelRequested = true;
    if (!child.kill("SIGTERM")) {
      this.cancelRequested = false;
      this.observer.log("Could not signal the local process. It may already have ended.");
      return false;
    }
    this.observer.status("cancelling");
    this.observer.log("Cancellation requested for the local xtool process; this does not terminate an iPhone app.");
    return true;
  }

  dispose(): void { this.stop(); }
}
