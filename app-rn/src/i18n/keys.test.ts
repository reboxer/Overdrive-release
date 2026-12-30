// Every text the code names in full exists in English and gets the values it asks for.
import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import en from './locales/en';

const SRC = path.join(__dirname, '..');

const textOf = (key: string) =>
  key.split('.').reduce((at: any, part) => at?.[part], en);

function problemsIn(file: string): string[] {
  const problems: string[] = [];
  const visit = (node: ts.Node): void => {
    ts.forEachChild(node, visit);
    if (!ts.isCallExpression(node) || node.expression.getText() !== 'tr')
      return;
    const [key, values] = node.arguments;
    if (!key) return;
    // `rail.${id}`: at least one text starts like that.
    if (ts.isTemplateExpression(key) && key.head.text) {
      const [, section, start] = key.head.text.match(/^(?:(.+)\.)?([^.]*)$/)!;
      const names = Object.keys((section && textOf(section)) || {});
      if (!names.some(n => n.startsWith(start!)))
        problems.push(`${path.relative(SRC, file)}: ${key.getText()}`);
    }
    if (!ts.isStringLiteral(key)) return;
    const given =
      values && ts.isObjectLiteralExpression(values)
        ? values.properties.map(p => p.name?.getText())
        : [];
    const text =
      (given.includes('count') && textOf(`${key.text}_other`)) ||
      textOf(key.text);
    const where = `${path.relative(SRC, file)}: ${key.text}`;
    const listed =
      !values ||
      (ts.isObjectLiteralExpression(values) &&
        !values.properties.some(ts.isSpreadAssignment));
    if (typeof text === 'string' && listed)
      for (const [, name] of text.matchAll(/\{(\w+)\}/g))
        if (!given.includes(name!)) problems.push(`${where} needs {${name}}`);
  };
  visit(
    ts.createSourceFile(
      file,
      fs.readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    ),
  );
  return problems;
}

/** What native code names (core/AppText.kt): each text exists, and "a" to b gives its {a}. */
function kotlinProblemsIn(file: string): string[] {
  const code = fs.readFileSync(file, 'utf8');
  const named = /"((?:common|daemons|diagnostics|settings)\.\w+)"/g;
  const problems: string[] = [];
  for (const { 1: key = '', index } of code.matchAll(named)) {
    const text = textOf(key);
    const given = [
      ...code
        .slice(index)
        .split('AppText(')[0]!
        .matchAll(/"(\w+)" to/g),
    ].map(m => m[1]);
    const missing =
      typeof text !== 'string'
        ? ['']
        : [...text.matchAll(/\{(\w+)\}/g)]
            .map(m => m[1]!)
            .filter(name => !given.includes(name));
    for (const name of missing)
      problems.push(`${path.basename(file)}: ${key} ${name}`);
  }
  return problems;
}

test('texts native code names', () => {
  const root = path.join(SRC, '../android');
  const files = fs
    .readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(f => f.endsWith('.kt'));
  expect(files.flatMap(f => kotlinProblemsIn(path.join(root, f)))).toEqual([]);
});

test('texts', () => {
  const files = fs
    .readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter(f => /\.tsx?$/.test(f) && !/locales|generated|\.test\./.test(f));
  expect(files.flatMap(f => problemsIn(path.join(SRC, f)))).toEqual([]);
});
