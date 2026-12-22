export type SensitiveAction = 'write' | 'build' | 'deploy' | 'capture' | 'usb';
export type PermissionPolicy = 'require-approval' | 'allow';

export interface ApprovalCheckInput {
  action: SensitiveAction;
  summary: string;
  approved?: boolean;
  elicit?: (message: string) => Promise<boolean>;
}

export interface ApprovalResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Resolve the active permission policy from `XDEV_MCP_POLICY` (defaults to `require-approval`).
 */
export function getPermissionPolicy(): PermissionPolicy {
  const raw = process.env.XDEV_MCP_POLICY?.trim().toLowerCase();
  if (raw === 'allow') return 'allow';
  return 'require-approval';
}

/**
 * Enforce explicit approval for sensitive MCP operations (writes, builds, deployments, device capture).
 */
export async function requireApproval(input: ApprovalCheckInput): Promise<ApprovalResult> {
  if (input.approved === true) {
    return { allowed: true };
  }
  if (getPermissionPolicy() === 'allow') {
    return { allowed: true };
  }
  if (input.elicit) {
    try {
      const granted = await input.elicit(
        `Approve XDev ${input.action} operation: ${input.summary}`,
      );
      if (granted) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: `Operation "${input.action}" was declined by the user.`,
      };
    } catch {
      // Client does not support elicitation; fall through to explicit approval error.
    }
  }
  return {
    allowed: false,
    reason: `Approval required for "${input.action}" (${input.summary}). Re-run with approved: true after confirming with the user.`,
  };
}
