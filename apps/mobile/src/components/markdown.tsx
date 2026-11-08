import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SITE_URL } from '@/lib/api';
import { colors, fonts, radius, space } from '@/theme';

/**
 * A small Markdown renderer for admin-authored blog bodies, ported from the website's renderer.
 * Supports headings, paragraphs, ordered/unordered lists, blockquotes, fenced code, horizontal
 * rules, and inline bold/italic/code/links.
 */

/** In-app routes for site links; everything else on the site opens in the browser. */
function openLink(href: string) {
  let target = href.trim();
  const site = SITE_URL.replace(/\/+$/, '');
  if (target.toLowerCase().startsWith(site.toLowerCase())) target = target.slice(site.length) || '/';

  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) {
    Linking.openURL(target).catch(() => undefined);
    return;
  }
  const path = target.startsWith('/') ? target : `/${target}`;
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, '');
  const detail = /^\/(puja|blog)\/([^/]+)$/.exec(clean);
  if (detail) {
    router.push(`/${detail[1]}/${detail[2]}`);
  } else if (clean === '/blog') {
    router.push('/blog');
  } else {
    Linking.openURL(`${site}${path}`).catch(() => undefined);
  }
}

function renderInline(text: string, keyPrefix = ''): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]]+\]\([^)\s]+\))/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}i${index++}`;

    if (token.startsWith('**')) {
      nodes.push(
        <Text key={key} style={styles.bold}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <Text key={key} style={styles.inlineCode}>
          {` ${token.slice(1, -1)} `}
        </Text>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        nodes.push(
          <Text key={key} style={styles.link} onPress={() => openLink(href)} accessibilityRole="link">
            {label}
          </Text>,
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(
        <Text key={key} style={styles.italic}>
          {token.slice(1, -1)}
        </Text>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

type Block =
  | { type: 'heading'; level: 2 | 3 | 4; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'code'; text: string }
  | { type: 'rule' };

const UNORDERED = /^\s*[-*+]\s+/;
const ORDERED = /^\s*\d+[.)]\s+/;
const RULE = /^\s*(?:---+|\*\*\*+|___+)\s*$/;
const QUOTE = /^\s*>\s?/;
const HEADING = /^(#{1,4})\s+(.*)$/;

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.trimStart().startsWith('```')) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        body.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: 'code', text: body.join('\n') });
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'rule' });
      i++;
      continue;
    }

    // A single # is treated as h2: the screen already shows the title.
    const heading = HEADING.exec(line);
    if (heading) {
      const hashes = heading[1].length;
      const level = (hashes <= 2 ? 2 : hashes === 3 ? 3 : 4) as 2 | 3 | 4;
      blocks.push({ type: 'heading', level, text: heading[2].trim() });
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) {
        body.push(lines[i].replace(QUOTE, ''));
        i++;
      }
      blocks.push({ type: 'quote', text: body.join(' ').trim() });
      continue;
    }

    if (UNORDERED.test(line) || ORDERED.test(line)) {
      const isOrdered = ORDERED.test(line);
      const marker = isOrdered ? ORDERED : UNORDERED;
      const items: string[] = [];
      while (i < lines.length && marker.test(lines[i])) {
        items.push(lines[i].replace(marker, '').trim());
        i++;
      }
      blocks.push({ type: 'list', ordered: isOrdered, items });
      continue;
    }

    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !HEADING.test(lines[i]) &&
      !QUOTE.test(lines[i]) &&
      !UNORDERED.test(lines[i]) &&
      !ORDERED.test(lines[i]) &&
      !RULE.test(lines[i]) &&
      !lines[i].trimStart().startsWith('```')
    ) {
      paragraph.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
  }

  return blocks;
}

export function Markdown({ source, style }: { source: string; style?: StyleProp<ViewStyle> }) {
  const blocks = parseBlocks(source ?? '');

  return (
    <View style={style}>
      {blocks.map((block, index) => {
        const key = `b${index}`;
        const first = index === 0;
        switch (block.type) {
          case 'heading':
            return (
              <Text
                key={key}
                accessibilityRole="header"
                style={[
                  block.level === 2 ? styles.h2 : block.level === 3 ? styles.h3 : styles.h4,
                  first && { marginTop: 0 },
                ]}
              >
                {renderInline(block.text, key)}
              </Text>
            );
          case 'list':
            return (
              <View key={key} style={[styles.list, first && { marginTop: 0 }]}>
                {block.items.map((item, itemIndex) => (
                  <View key={itemIndex} style={styles.listItem}>
                    {block.ordered ? (
                      <Text style={styles.number}>{itemIndex + 1}.</Text>
                    ) : (
                      <View style={styles.bullet} />
                    )}
                    <Text style={[styles.paragraph, { flex: 1 }]}>{renderInline(item, `${key}-${itemIndex}`)}</Text>
                  </View>
                ))}
              </View>
            );
          case 'quote':
            return (
              <View key={key} style={[styles.quote, first && { marginTop: 0 }]}>
                <Text style={styles.quoteText}>{renderInline(block.text, key)}</Text>
              </View>
            );
          case 'code':
            return (
              <ScrollView
                key={key}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={[styles.code, first && { marginTop: 0 }]}
                contentContainerStyle={{ padding: space.lg }}
              >
                <Text style={styles.codeText} selectable>
                  {block.text}
                </Text>
              </ScrollView>
            );
          case 'rule':
            return <View key={key} style={styles.rule} />;
          default:
            return (
              <Text key={key} style={[styles.paragraph, styles.block, first && { marginTop: 0 }]} selectable>
                {renderInline(block.text, key)}
              </Text>
            );
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 14 },
  paragraph: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 25, color: colors.inkSoft },
  bold: { fontFamily: fonts.bold, color: colors.foreground },
  italic: { fontStyle: 'italic' },
  inlineCode: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.foreground, backgroundColor: '#F2ECE5' },
  link: {
    fontFamily: fonts.semibold,
    color: colors.accent,
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(219,91,11,0.35)',
  },
  h2: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, color: colors.foreground, marginTop: 28 },
  h3: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, color: colors.foreground, marginTop: 22 },
  h4: { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 22, color: colors.foreground, marginTop: 18 },
  list: { marginTop: 14, gap: 8 },
  listItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingLeft: 4 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 10 },
  number: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 25, color: colors.accent, minWidth: 18 },
  quote: {
    marginTop: 18,
    borderLeftWidth: 4,
    borderLeftColor: 'rgba(219,91,11,0.4)',
    backgroundColor: colors.accentSoft,
    borderTopRightRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
  },
  quoteText: { fontFamily: fonts.medium, fontStyle: 'italic', fontSize: 15, lineHeight: 24, color: colors.inkSoft },
  code: { marginTop: 18, backgroundColor: '#1F1712', borderRadius: radius.md },
  codeText: { fontFamily: 'monospace', fontSize: 12.5, lineHeight: 20, color: '#F3ECE4' },
  rule: { height: 1, backgroundColor: colors.border, marginTop: 24, marginBottom: 4 },
});
