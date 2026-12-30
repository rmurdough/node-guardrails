import { parseForESLint } from '@angular-eslint/template-parser';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as ts from 'typescript';

interface IndexedComponent {
  filePath: string;
  selectors: string[];
  rendersForm: boolean;
  elementNames: string[];
}

// The modification time of a file an index entry was read from. A missing
// file is stamped -1, so creating it later invalidates the entry too.
interface FileStamp {
  filePath: string;
  mtimeMs: number;
}

interface FileEntry {
  stamps: FileStamp[];
  components: IndexedComponent[];
}

interface ComponentMetadata {
  selector?: string;
  template?: string;
  templateUrl?: string;
}

interface TemplateSource {
  code: string;
  stamp?: FileStamp;
}

interface TemplateSummary {
  rendersForm: boolean;
  elementNames: string[];
}

const elementSelectorPattern = /^[a-zA-Z][\w-]*$/;
const skippedDirectories = new Set(['node_modules', 'dist']);
const refreshIntervalMs = 1000;

function readMtime(filePath: string): number {
  try {
    return fs.statSync(filePath).mtimeMs;
  } catch {
    return -1;
  }
}

function isScannedFile(name: string): boolean {
  return name.endsWith('.ts') && !name.endsWith('.spec.ts');
}

function listSourceFiles(directory: string, files: string[]): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith('.') && !skippedDirectories.has(entry.name)) {
        listSourceFiles(entryPath, files);
      }
    } else if (entry.isFile() && isScannedFile(entry.name)) {
      files.push(entryPath);
    }
  }
}

function readStringValue(expression: ts.Expression): string | undefined {
  if (
    ts.isStringLiteral(expression) ||
    ts.isNoSubstitutionTemplateLiteral(expression)
  ) {
    return expression.text;
  }
  return undefined;
}

function readMetadataObject(
  decorator: ts.Decorator,
): ts.ObjectLiteralExpression | undefined {
  const call = decorator.expression;
  if (
    !ts.isCallExpression(call) ||
    !ts.isIdentifier(call.expression) ||
    call.expression.text !== 'Component'
  ) {
    return undefined;
  }
  const argument = call.arguments.at(0);
  return argument !== undefined && ts.isObjectLiteralExpression(argument)
    ? argument
    : undefined;
}

function readComponentMetadata(
  metadataObject: ts.ObjectLiteralExpression,
): ComponentMetadata {
  const metadata: ComponentMetadata = {};
  for (const property of metadataObject.properties) {
    if (
      !ts.isPropertyAssignment(property) ||
      !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
    ) {
      continue;
    }
    const value = readStringValue(property.initializer);
    const key = property.name.text;
    if (
      value !== undefined &&
      (key === 'selector' || key === 'template' || key === 'templateUrl')
    ) {
      metadata[key] = value;
    }
  }
  return metadata;
}

function parseElementSelectors(selector: string): string[] {
  return selector
    .split(',')
    .map((part) => part.trim())
    .filter((part) => elementSelectorPattern.test(part));
}

function collectElementNames(
  node: unknown,
  visitorKeys: Record<string, string[] | undefined>,
  names: Set<string>,
): void {
  if (Array.isArray(node)) {
    for (const child of node) {
      collectElementNames(child, visitorKeys, names);
    }
    return;
  }
  if (typeof node !== 'object' || node === null || !('type' in node)) {
    return;
  }
  if (typeof node.type !== 'string') {
    return;
  }
  if (node.type === 'Element' && 'name' in node) {
    const name: unknown = node.name;
    if (typeof name === 'string') {
      names.add(name);
    }
  }
  for (const key of visitorKeys[node.type] ?? []) {
    const child: unknown = Reflect.get(node, key);
    collectElementNames(child, visitorKeys, names);
  }
}

function summarizeTemplate(code: string, filePath: string): TemplateSummary {
  const { ast, visitorKeys } = parseForESLint(code, {
    filePath,
    suppressParseErrors: true,
  });
  const templateNodes: unknown[] = ast.templateNodes;
  const names = new Set<string>();
  collectElementNames(templateNodes, visitorKeys, names);
  return { rendersForm: names.has('form'), elementNames: [...names] };
}

function readTemplateSource(
  metadata: ComponentMetadata,
  filePath: string,
): TemplateSource | undefined {
  if (metadata.template !== undefined) {
    return { code: metadata.template };
  }
  if (metadata.templateUrl === undefined) {
    return undefined;
  }
  const templatePath = path.resolve(
    path.dirname(filePath),
    metadata.templateUrl,
  );
  const stamp = { filePath: templatePath, mtimeMs: readMtime(templatePath) };
  try {
    return { code: fs.readFileSync(templatePath, 'utf8'), stamp };
  } catch {
    return { code: '', stamp };
  }
}

function readSourceText(filePath: string): string {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

// Files without a @Component are only stamped, so a file that gains one later
// is re-read.
function readFileEntry(filePath: string): FileEntry {
  const stamps: FileStamp[] = [{ filePath, mtimeMs: readMtime(filePath) }];
  const components: IndexedComponent[] = [];
  const text = readSourceText(filePath);
  if (!text.includes('@Component')) {
    return { stamps, components };
  }
  const source = ts.createSourceFile(
    filePath,
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  for (const statement of source.statements) {
    if (!ts.isClassDeclaration(statement)) {
      continue;
    }
    for (const decorator of ts.getDecorators(statement) ?? []) {
      const metadataObject = readMetadataObject(decorator);
      const component =
        metadataObject === undefined
          ? undefined
          : readComponent(
              readComponentMetadata(metadataObject),
              filePath,
              stamps,
            );
      if (component !== undefined) {
        components.push(component);
      }
    }
  }
  return { stamps, components };
}

function readComponent(
  metadata: ComponentMetadata,
  filePath: string,
  stamps: FileStamp[],
): IndexedComponent | undefined {
  const selectors = parseElementSelectors(metadata.selector ?? '');
  if (selectors.length === 0) {
    return undefined;
  }
  const template = readTemplateSource(metadata, filePath);
  if (template?.stamp !== undefined) {
    stamps.push(template.stamp);
  }
  const summary =
    template === undefined || template.code === ''
      ? { rendersForm: false, elementNames: [] }
      : summarizeTemplate(template.code, filePath);
  return { filePath, selectors, ...summary };
}

function isStale(entry: FileEntry): boolean {
  return entry.stamps.some(
    (stamp) => readMtime(stamp.filePath) !== stamp.mtimeMs,
  );
}

function countSharedSegments(left: string, right: string): number {
  const leftSegments = left.split(path.sep);
  const rightSegments = right.split(path.sep);
  let count = 0;
  while (
    count < leftSegments.length &&
    leftSegments[count] === rightSegments[count]
  ) {
    count += 1;
  }
  return count;
}

export class ComponentIndex {
  readonly #files: string[];
  readonly #entries = new Map<string, FileEntry>();
  readonly #componentsBySelector = new Map<string, IndexedComponent[]>();
  readonly #rendersFormCache = new Map<IndexedComponent, boolean>();
  #lastRefreshMs = -Infinity;

  constructor(roots: string[]) {
    const files: string[] = [];
    for (const root of roots) {
      listSourceFiles(root, files);
    }
    this.#files = [...new Set(files)];
  }

  // Re-reads every file whose source or template changed since it was last
  // read, at most once per second. Files created after the index was built
  // are not picked up.
  refresh(): void {
    const now = performance.now();
    if (now - this.#lastRefreshMs < refreshIntervalMs) {
      return;
    }
    this.#lastRefreshMs = now;
    let changed = false;
    for (const filePath of this.#files) {
      const entry = this.#entries.get(filePath);
      if (entry === undefined || isStale(entry)) {
        this.#entries.set(filePath, readFileEntry(filePath));
        changed = true;
      }
    }
    if (changed) {
      this.#rebuildSelectors();
    }
  }

  // Whether the component that <tagName> resolves to from fromFile renders a
  // <form>, directly or through its child components.
  rendersForm(tagName: string, fromFile: string): boolean {
    const candidate = this.#resolve(tagName, fromFile);
    if (candidate === undefined) {
      return false;
    }
    const explored = new Set<IndexedComponent>();
    const rendersForm = this.#reachesForm(candidate, explored);
    if (!rendersForm) {
      // Nothing reachable from the candidate renders a <form>, so the same
      // holds for every component explored on the way.
      for (const component of explored) {
        this.#rendersFormCache.set(component, false);
      }
    }
    return rendersForm;
  }

  #rebuildSelectors(): void {
    this.#componentsBySelector.clear();
    this.#rendersFormCache.clear();
    for (const filePath of this.#files) {
      for (const component of this.#entries.get(filePath)?.components ?? []) {
        for (const selector of component.selectors) {
          const candidates = this.#componentsBySelector.get(selector) ?? [];
          candidates.push(component);
          this.#componentsBySelector.set(selector, candidates);
        }
      }
    }
  }

  // Several components may share a selector; the one nearest the file that
  // uses it wins, ties going to the first in sorted path order.
  #resolve(tagName: string, fromFile: string): IndexedComponent | undefined {
    const fromDirectory = path.dirname(fromFile);
    let best: IndexedComponent | undefined;
    let bestScore = -1;
    for (const candidate of this.#componentsBySelector.get(tagName) ?? []) {
      const score = countSharedSegments(
        path.dirname(candidate.filePath),
        fromDirectory,
      );
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    return best;
  }

  // Depth-first reachability with a shared explored set, so cycles terminate.
  // Only positive results are cached here: a negative one may be partial
  // while a cycle is still open.
  #reachesForm(
    component: IndexedComponent,
    explored: Set<IndexedComponent>,
  ): boolean {
    const cached = this.#rendersFormCache.get(component);
    if (cached !== undefined) {
      return cached;
    }
    if (explored.has(component)) {
      return false;
    }
    explored.add(component);
    const reachesForm =
      component.rendersForm ||
      component.elementNames.some((name) => {
        const child = this.#resolve(name, component.filePath);
        return child !== undefined && this.#reachesForm(child, explored);
      });
    if (reachesForm) {
      this.#rendersFormCache.set(component, true);
    }
    return reachesForm;
  }
}

const indexes = new Map<string, ComponentIndex>();

// One index per process and set of roots. Calls re-read the files that changed
// (at most once per second), so long-running ESLint servers stay current.
export function getComponentIndex(roots: string[]): ComponentIndex {
  const resolvedRoots = roots.map((root) => path.resolve(root));
  const key = resolvedRoots.join('\0');
  let index = indexes.get(key);
  if (index === undefined) {
    index = new ComponentIndex(resolvedRoots);
    indexes.set(key, index);
  }
  index.refresh();
  return index;
}
