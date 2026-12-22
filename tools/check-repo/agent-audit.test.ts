import { describe, expect, it } from 'bun:test';
import {
  extractLocalLinks,
  parseSkillFrontmatter,
  validateLessons,
  validateLocalLinks,
  validateSkill,
} from './agent-audit';

describe('skill frontmatter', () => {
  it('parses name, description and body', () => {
    const parsed = parseSkillFrontmatter(
      '---\nname: work-ticket\ndescription: Drive a GitHub issue to a PR with evidence.\n---\n# Body\n',
    );
    expect(parsed.name).toBe('work-ticket');
    expect(parsed.description).toBe('Drive a GitHub issue to a PR with evidence.');
    expect(parsed.body).toBe('# Body');
  });

  it('flags missing frontmatter, wrong name and empty body', () => {
    expect(validateSkill('work-ticket', '# just a heading')).toContain(
      'skill "work-ticket" is missing frontmatter name',
    );
    const wrongName = '---\nname: other\ndescription: Enough description text here.\n---\n# Body\n';
    expect(validateSkill('work-ticket', wrongName)).toContain(
      'skill "work-ticket" frontmatter name is "other" (must match folder)',
    );
    const noBody = '---\nname: work-ticket\ndescription: Enough description text here.\n---\n';
    expect(validateSkill('work-ticket', noBody)).toContain(
      'skill "work-ticket" has no instructions after frontmatter',
    );
  });
});

describe('lessons registry', () => {
  const validLesson = {
    id: 'L-001',
    title: 'Title',
    context: 'Context',
    lesson: 'Lesson',
    application: 'Application',
    proof: 'Proof',
    detection: { type: 'check', ref: 'tools/check-repo/agent-audit.ts' },
  };

  it('accepts a valid lesson', () => {
    expect(validateLessons([validLesson], () => true)).toEqual([]);
  });

  it('accepts a pytest test detection', () => {
    const lesson = {
      ...validLesson,
      detection: { type: 'test', ref: 'data-engine/tests/test_weights.py' },
    };
    expect(validateLessons([lesson], () => true)).toEqual([]);
  });

  it('flags duplicate ids and missing detection files', () => {
    const errors = validateLessons(
      [validLesson, validLesson],
      (ref) => ref !== 'tools/check-repo/agent-audit.ts',
    );
    expect(errors.some((error) => error.includes('duplicate lesson id'))).toBe(true);
    expect(
      errors.some((error) =>
        error.includes('detection.ref "tools/check-repo/agent-audit.ts" does not exist'),
      ),
    ).toBe(true);
  });

  it('flags test detections pointing at non-test files', () => {
    const errors = validateLessons(
      [{ ...validLesson, detection: { type: 'test', ref: 'tools/check-repo/agent-audit.ts' } }],
      () => true,
    );
    expect(errors.some((error) => error.includes('must point to a .test/.spec file'))).toBe(true);
  });
});

describe('local markdown links', () => {
  it('extracts only local links and ignores external URLs/fragments', () => {
    const markdown = [
      '[a](agents/README.md)',
      '[b](../AGENTS.md#section)',
      '[c](https://example.com)',
      '[d](mailto:me@example.com)',
      '[e](#anchor)',
    ].join('\n');
    expect(extractLocalLinks(markdown)).toEqual(['agents/README.md', '../AGENTS.md']);
  });

  it('reports links that do not resolve', () => {
    const errors = validateLocalLinks(
      'docs/README.md',
      '[ok](agents/README.md) [missing](agents/nope.md)',
      (path) => path === 'docs/agents/README.md',
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('local link "agents/nope.md" does not resolve');
  });
});
