import type { editor } from 'monaco-editor';
export type ExtensionDefinition = Readonly<{
  id: string;
  name: string;
  category: 'Code snippets' | 'Editor tools';
  description: string;
  detail: string;
  icon: 'layout' | 'code' | 'space' | 'brackets' | 'ruler' | 'crosshair';
}>;
export type SwiftSnippet = Readonly<{pack: string; label: string; description: string; body: string}>;
export const extensionCatalog: readonly ExtensionDefinition[];
export const defaultExtensionIds: readonly string[];
export function sanitizeExtensionIds(value: unknown): string[];
export function setExtensionEnabled(value: unknown, id: string, enabled: boolean): string[];
export function extensionEditorOptions(value: unknown): editor.IEditorOptions;
export function swiftSnippets(value: unknown): SwiftSnippet[];
export function filterExtensions(query: unknown, enabled: unknown, activeOnly?: boolean): ExtensionDefinition[];
